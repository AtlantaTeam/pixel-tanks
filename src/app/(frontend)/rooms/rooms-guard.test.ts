// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomService, RoomStore, createRoom, roomAction } from '@/features/battle-rooms';
import { adjudicateRoomMove } from '@/features/game-engine';
import type { TCreateRoom, TRoomSnapshot } from '@/entities/rooms';

const setup: TCreateRoom = { mode: 'duel', world: 'city', assist: [false, true] };
const origin = 'https://tanks.invalid';
const family = '192.0.2.1';
const other = '198.51.100.8';
const join = { type: 'join' };
const watch = { type: 'watch', tab: 'e'.repeat(32), game: 1, cursor: '', presence: 'here' };
const step = (seq = 0) => ({
    type: 'move',
    game: 1,
    seq,
    id: seq.toString(16).padStart(32, '0'),
    move: { kind: 'move', delta: seq % 2 ? -150 : 150 },
});
let db: RoomStore;
let service: RoomService;
let now: number;

beforeEach(() => {
    now = 100_000;
    db = new RoomStore(':memory:');
    service = new RoomService(db, () => now);
});
afterEach(() => {
    db.close();
    vi.restoreAllMocks();
});

// Запросы не выходят в сеть. Заголовок справа выставляет единственный прокси.
function request(address: string, body: unknown, key = '', signal?: AbortSignal) {
    return new Request(origin + '/rooms/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            origin,
            cookie: '__Secure-pt-seat=' + key,
            'X-Forwarded-For': address,
        },
        body: JSON.stringify(body),
        signal,
    });
}
const create = (address: string) => createRoom(request(address, setup), service);
const send = (address: string, id: string, key: string, body: unknown, signal?: AbortSignal) =>
    roomAction(request(address, body, key, signal), id, adjudicateRoomMove, service);
const ticket = (r: Response) => r.headers.get('set-cookie')!.split(';')[0].split('=')[1];
function pair() {
    const { id, key } = db.create(setup, now);
    db.join(id, 'g'.repeat(43), now);
    return { id, key };
}
async function play({ id, key }: ReturnType<typeof pair>) {
    const response = await send(family, id, key, step());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ seat: 0, game: { moves: [step().move] } });
}

describe('соседний бой не зависит от одной шумной сети', () => {
    it.each([
        [other, '::ffff:c633:6408'],
        ['2001:db8:0:1::a', '2001:0DB8:0:1:abcd::1'],
        ['', 'unknown'],
    ])('подставной префикс перед %s не даёт нового лимита', async (first, last) => {
        const battle = pair();
        for (let i = 0; i < 12; i++)
            expect((await create('203.0.113.' + i + ', ' + first)).status).toBe(201);
        const excess = await create(last);
        const neighbor = await create(family);
        expect([excess.status, neighbor.status]).toEqual([429, 201]);
        await play(battle);
    });

    it('старые пустые приглашения освобождают базу в течение часа, пары остаются', async () => {
        const battle = pair();
        const first = service.create(setup);
        for (let i = 0; i < 5000; i++) {
            now += 3000;
            service.create(setup);
        }
        expect((await create(family)).status).toBe(201);
        expect((await send(family, first.id, first.key, join)).status).toBe(410);
        await play(battle);
    });

    it('вход на последней секунде продлевает только подтверждённое приглашение', async () => {
        const late = db.create(setup, now);
        const empty = db.create(setup, now);
        now += 3_599_000;
        const guest = ticket(await send(other, late.id, '', join));
        expect((await send(other, late.id, guest, join)).status).toBe(200);
        expect((await send(family, empty.id, empty.key, join)).status).toBe(200);
        now += 1000;
        expect((await send(family, empty.id, empty.key, join)).status).toBe(410);
        await play(late);
    });

    it('автор не занимает всю базу, даже подтверждая каждое своё приглашение', async () => {
        const battle = pair();
        let accepted = 0;
        for (let i = 0; i < 5000; i++) {
            now += 3000;
            const response = await create(other);
            if (response.status === 429) break;
            expect(response.status).toBe(201);
            db.join((await response.json()).id, 'g'.repeat(43), now);
            accepted++;
        }
        expect((await create(family)).status).toBe(201);
        expect(accepted).toBeGreaterThanOrEqual(300);
        await play(battle);
        now += 8 * 86_400_000;
        service.sweep();
        expect((await create(other)).status).toBe(201);
    });

    it('при заполнении освобождает старейшее пустое место и сохраняет старший бой', async () => {
        const battle = pair();
        const oldest = db.create(setup, ++now);
        now++;
        for (let i = 0; i < 4998; i++) db.create(setup, now);
        expect((await create(family)).status).toBe(201);
        expect((await send(other, oldest.id, oldest.key, join)).status).toBe(410);
        await play(battle);
    });

    it('повторный вход в свою комнату не блокирует чужое приглашение', async () => {
        const noisy = pair();
        const { id, key } = db.create(setup, now);
        for (let i = 0; i < 140; i++) await send(other, noisy.id, noisy.key, join);
        const invite = await send(family, id, '', join);
        expect(invite.status).toBe(202);
        const guest = await send(family, id, ticket(invite), join);
        expect(await guest.json()).toMatchObject({ joined: true, seat: 1 });
        await play({ id, key });
    });

    it('подтверждение уже выданного билета переживает поток новых гостей', async () => {
        const { id, key } = db.create(setup, now);
        const guest = ticket(await send(family, id, '', join));
        for (let i = 0; i < 60; i++) await send(other, id, '', join);
        // Телефон успел сменить сеть между двумя запросами.
        const confirmed = await send(other, id, guest, join);
        expect(confirmed.status).toBe(200);
        expect(await confirmed.json()).toMatchObject({ seat: 1 });
        await play({ id, key });
    });

    it('повтор после обрыва получает квитанцию даже на границе лимита принятых ходов', async () => {
        const first = pair();
        const neighbor = pair();
        for (const { id, key } of [first, pair(), pair()])
            for (let seq = 0; seq < 4; seq++)
                expect((await send(other, id, key, step(seq))).status).toBe(200);
        expect((await send(other, neighbor.id, neighbor.key, step())).status).toBe(429);
        const receipt = await send(other, first.id, first.key, step());
        expect(receipt.status).toBe(200);
        expect((await receipt.json()).game.moves).toHaveLength(4);
        await play(neighbor);
    });

    it('сотня телефонов за одним адресом входит, ждёт и получает ход своей пары', async () => {
        const pairs = [];
        for (let i = 0; i < 50; i++) {
            now += 3000;
            const start = await create(family);
            expect(start.status).toBe(201);
            const { id } = await start.json();
            const guest = ticket(await send(family, id, '', join));
            const host = ticket(start);
            for (const key of [host, guest])
                expect((await send(family, id, key, join)).status).toBe(200);
            pairs.push({ id, host, guest });
        }
        const waiting = [];
        for (const { id, host, guest } of pairs) {
            for (const key of [host, guest]) await send(family, id, key, watch);
            for (const key of [host, guest]) {
                const { cursor } = await (await send(family, id, key, watch)).json();
                waiting.push(send(family, id, key, { ...watch, cursor }));
            }
        }
        for (const { id, host } of pairs) {
            now += 100;
            await play({ id, key: host });
        }
        for (const response of await Promise.all(waiting)) {
            expect(response.status).toBe(200);
            expect((await response.json()).game.moves).toHaveLength(1);
        }
    });

    it('седьмая вкладка отпускает старейшую и получает ход вместе с остальными', async () => {
        const { id, key } = pair();
        const { cursor } = await (await send(family, id, key, watch)).json();
        const waiting = Array.from({ length: 7 }, () =>
            send(family, id, key, { ...watch, cursor }),
        );
        const first = await waiting[0];
        expect(first.status).toBe(204);
        await play({ id, key });
        const results = await Promise.all(waiting.slice(1));
        expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    });

    it.each([false, true])(
        'четыре комнаты не выбирают все ходы, неверный номер=%s',
        async (invalid) => {
            const battle = pair();
            const statuses = [];
            for (let room = 0; room < 4; room++) {
                const { id, key } = pair();
                for (let i = 0; i < 4; i++)
                    statuses.push((await send(other, id, key, step(invalid ? 21 : i))).status);
            }
            await play(battle);
            if (invalid) expect(new Set(statuses)).toEqual(new Set([409]));
            else expect(statuses).toContain(429);
        },
    );

    it.each([true, false])('сотни ожиданий не мешают получить ход, пилот=%s', async (pilot) => {
        const battle = pair();
        const { id } = battle;
        const seat = pilot ? 'g'.repeat(43) : '';
        const { cursor } = await (await send(family, id, seat, watch)).json();
        const early = send(family, id, seat, { ...watch, cursor });
        const abort = new AbortController();
        const pending: Promise<Response>[] = [];
        const limit = pilot ? 256 : 160;
        const tabs = pilot ? 6 : 12;
        try {
            for (let i = 0; i < limit; i += tabs) {
                const { id, key } = pair();
                const seat = pilot ? key : '';
                const { cursor } = await (await send(other, id, seat, watch)).json();
                for (let j = 0; j < tabs; j++)
                    pending.push(send(other, id, seat, { ...watch, cursor }, abort.signal));
            }
            const late = send(family, id, seat, { ...watch, cursor });
            await play(battle);
            for (const response of await Promise.all([early, late])) {
                expect(response.status).toBe(200);
                const snapshot: TRoomSnapshot = await response.json();
                expect(snapshot.game.moves).toHaveLength(1);
            }
        } finally {
            abort.abort();
            await Promise.all(pending);
        }
    });

    it('у 503 остаётся диагностическое сообщение без запроса, ключа и адреса', async () => {
        const { id, key } = pair();
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const result = await roomAction(
            request(other, step(), key),
            id,
            () => {
                throw new Error([other, key, id].join(' '));
            },
            service,
        );
        expect(result.status).toBe(503);
        expect(await result.text()).toBe('');
        const logged = JSON.stringify(log.mock.calls);
        expect(logged).toContain('503');
        for (const data of [other, key, id]) expect(logged).not.toContain(data);
        await play({ id, key });
    });
});
