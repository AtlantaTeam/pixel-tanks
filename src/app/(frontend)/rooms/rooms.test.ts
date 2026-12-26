// @vitest-environment node
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RoomStore, RoomService, ROOM_TTL, createRoom, roomAction } from '@/features/battle-rooms';
import { adjudicateRoomMove, verifyBattle } from '@/features/game-engine';
import type { TRoomSnapshot } from '@/entities/rooms';

const origin = 'https://dev.pixeltanks.ru';
const mode = { mode: 'duel', assist: [false, true], world: 'desert' };
let now = 100000;
let db: RoomStore;
let service: RoomService;
let dir: string;
let file: string;
function restart() {
    db = new RoomStore('file:' + file);
    service = new RoomService(db, () => now);
}
beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'two-tanks-'));
    file = join(dir, 'tanks.db');
    now = 100000;
    restart();
});
afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true });
});

const cookie = (r: Response) => r.headers.get('set-cookie')!.split(';')[0];
function request(
    body: unknown,
    key = '',
    extra: Record<string, string> = {},
    signal?: AbortSignal,
) {
    return new Request(origin + '/rooms/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin, cookie: key, ...extra },
        body: JSON.stringify(body),
        signal,
    });
}
const create = (input: unknown = mode) => createRoom(request(input), service);
const command = (id: string, key: string, body: unknown, signal?: AbortSignal) =>
    roomAction(request(body, key, {}, signal), id, adjudicateRoomMove, service);
const open = (id: string, key: string) => command(id, key, { type: 'join' });
async function seats(team = false) {
    const start = await create(team ? { ...mode, mode: 'team' } : mode);
    expect(start.status).toBe(201);
    const { id } = await start.json();
    const host = cookie(start);
    const prepared = await open(id, '');
    expect(prepared.status).toBe(202);
    const guest = cookie(prepared);
    const lobby = await (await open(id, host)).json();
    expect(lobby).toMatchObject({ seat: 0, joined: false });
    const result = await open(id, guest);
    expect(await result.json()).toMatchObject({ seat: 1, joined: true });
    return { id, host, guest };
}
const move = {
    type: 'move',
    game: 1,
    seq: 0,
    id: '1'.repeat(32),
    move: { kind: 'fire', angle: -0.8, power: 7, slot: 0 },
};
describe('два места на настоящем SQLite', () => {
    it('повторная миграция оставляет старые очки и восстанавливает занятую комнату', async () => {
        const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as {
            DatabaseSync: new (path: string) => {
                exec: (sql: string) => void;
                close: () => void;
                prepare: (sql: string) => { get: () => unknown };
            };
        };
        const legacyFile = join(dir, 'legacy.db');
        const legacy = new DatabaseSync(legacyFile);
        legacy.exec(
            'CREATE TABLE scores (id INTEGER PRIMARY KEY, points INTEGER); INSERT INTO scores VALUES (1, 287)',
        );
        legacy.close();
        const first = new RoomStore('file:' + legacyFile);
        const { id, key } = first.create(
            { mode: 'team', world: 'city', assist: [false, true] },
            now,
        );
        first.close();
        const second = new RoomStore('file:' + legacyFile);
        expect(second.read(id, key, now)).toMatchObject({
            seat: 0,
            game: { no: 1, setup: { world: 'city' } },
        });
        second.close();
        const result = new DatabaseSync(legacyFile);
        expect(result.prepare('SELECT * FROM scores').get()).toEqual({ id: 1, points: 287 });
        result.close();
    });

    it('закрытие одной вкладки не гасит вторую, старое присутствие пропадает без выхода', async () => {
        const { id, host, guest } = await seats();
        const watch = { type: 'watch', tab: '1'.repeat(32), game: 1, cursor: '', presence: 'here' };
        await command(id, host, watch);
        await command(id, host, { ...watch, tab: '2'.repeat(32), presence: 'aim' });
        await command(id, host, { ...watch, presence: 'away' });
        const status = async () => (await (await command(id, guest, watch)).json()).presence[0];
        expect(await status()).toBe('aim');
        now += 6000;
        expect(await status()).toBe('here');
        now += 12000;
        expect(await status()).toBe('away');
    });

    it('отклоняет старый идентификатор команды даже с новым номером, манёвр остаётся у пилота', async () => {
        const { id, host } = await seats();
        const step = { ...move, move: { kind: 'move', delta: 150 } };
        const response = await command(id, host, step);
        expect(await response.json()).toMatchObject({
            game: { turn: 0, moves: [{ kind: 'move', delta: 150 }] },
        });
        expect((await command(id, host, { ...move, seq: 1 })).status).toBe(409);
        expect(db.read(id, host, now).game.moves).toHaveLength(1);
    });
    it('вторая комната не принимает ключ первой и не сохраняет его как место гостя', async () => {
        const first = await create();
        const second = await create();
        const { id } = await second.json();
        const challenge = await open(id, cookie(first));
        expect(challenge.status).toBe(202);
        expect(cookie(challenge)).not.toBe(cookie(first));
        expect((await (await open(id, cookie(second))).json()).joined).toBe(false);
    });
    it('ссылка и просмотр карточки не дают власти над местом. Третий только смотрит', async () => {
        const { id, host, guest } = await seats();
        expect(service.preview(id)).toEqual({ mode: 'duel', world: 'desert' });
        expect(await (await open(id, '')).json()).toMatchObject({ seat: null, joined: true });
        expect((await command(id, '', move)).status).toBe(403);
        expect((await command(id, guest, move)).status).toBe(409);
        expect((await command(id, host, move)).status).toBe(200);
        const response = await open(id, '');
        const text = await response.text();
        expect(text).not.toContain('hash');
        expect(text).not.toContain('receipts');
        for (const secret of [host, guest]) {
            expect(text).not.toContain(secret.split('=')[1]);
            expect(readFileSync(file).includes(secret.split('=')[1])).toBe(false);
        }
    });
    it('две вкладки и потеря ответа после коммита оставляют один ход, в том числе после перезапуска', async () => {
        const { id, host, guest } = await seats();
        const results = await Promise.all([
            command(id, host, move),
            command(id, host, { ...move, id: 'f'.repeat(32) }),
        ]);
        expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
        db.close();
        restart();
        const retry = await command(id, host, move);
        expect(retry.status).toBe(200);
        expect(await retry.json()).toMatchObject({
            game: { turn: 1, moves: [{ side: 'player', pilot: 0, slot: 0 }] },
        });
        const forged = { ...move, move: { ...move.move, power: 8 } };
        expect((await command(id, host, forged)).status).toBe(409);
        expect((await command(id, guest, { ...move, seq: 1 })).status).toBe(200);
        expect((await command(id, host, { ...move, id: 'e'.repeat(32), seq: 2 })).status).toBe(422);
    });

    it.each([false, true])(
        'обе роли доигрывают, сервер меняет первого при реванше, team=%s',
        async (team) => {
            const { id, host, guest } = await seats(team);
            let snap: TRoomSnapshot = await (await open(id, host)).json();
            for (let i = 0; i < 14 && !snap.game.replay; i++) {
                now += 1200;
                const key = snap.game.turn === 0 ? host : guest;
                const shot = await command(id, key, {
                    ...move,
                    id: i.toString(16).padStart(32, '0'),
                    seq: i,
                    move: {
                        ...move.move,
                        angle: !team && i % 2 ? -2.4 : -0.8,
                        slot: Math.floor(i / 2),
                    },
                });
                expect(shot.status).toBe(200);
                snap = await shot.json();
            }
            expect(snap.game.replay).toBeTruthy();
            expect(verifyBattle(snap.game.replay!)).toBeNull();
            expect(snap.game.turn).toBeNull();
            const rematch = {
                type: 'rematch',
                game: 1,
                seq: snap.game.moves.length,
                id: 'c'.repeat(32),
            };
            const next = await command(id, guest, rematch);
            expect(await next.json()).toMatchObject({
                game: {
                    no: 2,
                    turn: 1,
                    moves: [],
                    hp: { player: 100, enemy: 100 },
                    setup: { ...snap.game.setup, first: 1 },
                },
            });
            expect((await command(id, guest, rematch)).status).toBe(200);
            expect((await command(id, host, { ...rematch, id: 'e'.repeat(32) })).status).toBe(409);
            expect((await command(id, host, { ...move, game: 2 })).status).toBe(409);
            expect(db.read(id, host, now, 1).previous?.replay).toBe(snap.game.replay);
        },
    );

    it('оповещение будит ожидающую вкладку, «дай пять» требует разных мест и не двигает ход', async () => {
        const { id, host, guest } = await seats(true);
        const watch = { type: 'watch', tab: '1'.repeat(32), cursor: '', game: 1, presence: 'here' };
        const { cursor } = await (await command(id, host, watch)).json();
        const waiting = command(id, host, { ...watch, cursor });
        const five = { type: 'react', kind: 'five', game: 1 };
        await command(id, guest, five);
        expect(await (await waiting).json()).toMatchObject({
            highFive: false,
            reaction: { kind: 'five' },
        });
        expect(await (await command(id, guest, five)).json()).toMatchObject({ highFive: false });
        now += 1000;
        const result = await command(id, host, five);
        expect(await result.json()).toMatchObject({
            highFive: true,
            reaction: { kind: 'together' },
            game: { moves: [] },
        });
        expect((await command(id, '', five)).status).toBe(403);
        now += ROOM_TTL + 1;
        expect((await open(id, guest)).status).toBe(410);
        expect(db.sweep(now)).toBe(1);
        expect(db.sweep(now)).toBe(0);
    });
    it('не принимает дополнительный текст, сторону, результат, некорректный угол и чужой источник', async () => {
        const { id, host } = await seats();
        for (const payload of [
            { ...move, hp: [0, 100] },
            { ...move, move: { ...move.move, side: 'enemy' } },
            { ...move, move: { ...move.move, power: 0 } },
            { ...move, move: { ...move.move, angle: 100 } },
            { ...move, move: { ...move.move, slot: 9 } },
            { type: 'react', kind: 'hello', game: 1 },
        ])
            expect((await command(id, host, payload)).status).toBe(400);
        expect((await command(id, host, { body: 'x'.repeat(1200) })).status).toBe(413);
        expect(
            (await createRoom(request(mode, host, { origin: 'https://example.org' }), service))
                .status,
        ).toBe(403);
        expect(
            (await createRoom(request(mode, host, { 'content-type': 'text/plain' }), service))
                .status,
        ).toBe(415);
        expect((await create({ ...mode, world: 'mars' })).status).toBe(400);
        expect((await createRoom(request(mode), service)).headers.get('set-cookie')).toMatch(
            /HttpOnly; SameSite=Strict; .*Secure/,
        );
        expect(db.read(id, host, now).game.moves).toHaveLength(0);
    });
    it('ограничивает создание и поток команд, восстанавливает бюджет после паузы', async () => {
        const { host, id } = await seats();
        for (let i = 0; i < 5; i++) await command(id, host, move);
        expect((await command(id, host, move)).status).toBe(429);
        for (let i = 0; i < 11; i++) expect((await create()).status).toBe(201);
        expect((await create()).status).toBe(429);
        now += 3000;
        expect((await create()).status).toBe(201);
        expect((await command(id, host, move)).status).toBe(200);
    });
});
