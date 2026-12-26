import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
    TCreateRoom,
    TRoomCommand,
    TRoomDecision,
    TRoomGame,
    TRoomSetup,
} from '@/entities/rooms';
import { MAX_HP } from '@/shared/config';
import { otherPilot, type TPilot } from '@/shared/model';
import { RoomError } from '../model/room-error';

// Проект запускается на Node 24, а общие типы ещё для Node 20. Описываем
// только используемое подмножество встроенного node:sqlite.
type TValue = string | number;
type TDb = {
    exec: (sql: string) => void;
    close: () => void;
    prepare: (sql: string) => {
        get: (...values: TValue[]) => unknown;
        all: (...values: TValue[]) => unknown[];
        run: (...values: TValue[]) => { changes: number };
    };
};
type TRow = {
    host_hash: string;
    guest_hash: string | null;
    game_no: number;
    created_ms: number;
    expires_ms: number;
};
type TLog = { snapshot: string; receipts: string; seq: number };
type TMember = { seat: TPilot | null; joined: boolean; game: TRoomGame; previous?: TRoomGame };
const DAY = 86_400_000;
const INVITE_TTL = 3_600_000;
export const ROOM_TTL = 7 * DAY;
export const ROOM_MAX_AGE = 30 * DAY;
const MAX_ROOMS = 5000;
const MAX_PER_SOURCE = MAX_ROOMS / 4;
const SAVED_GAMES = 8;
const SCHEMA = readFileSync(
    join(process.cwd(), 'src/features/battle-rooms/api/001-rooms.sql'),
    'utf8',
);
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
export const seatKey = () => randomBytes(32).toString('base64url');

function owner(row: TRow, id: string, key?: string): TPilot | null {
    if (!key) return null;
    const hash = Buffer.from(digest(id + key));
    if (timingSafeEqual(hash, Buffer.from(row.host_hash))) return 0;
    return row.guest_hash && timingSafeEqual(hash, Buffer.from(row.guest_hash)) ? 1 : null;
}
function newGame(setup: TRoomSetup, no: number, now: number): TRoomGame {
    return {
        no,
        setup,
        moves: [],
        turn: setup.first,
        hp: { player: MAX_HP, enemy: MAX_HP },
        replay: null,
        lastAt: now,
    };
}
function databasePath(uri: string) {
    if (uri === ':memory:') return uri;
    if (uri.startsWith('file://')) return fileURLToPath(uri);
    if (!uri.startsWith('file:')) throw new RoomError(503);
    return uri.slice(5);
}

export class RoomStore {
    private readonly db: TDb;
    // Учитываем и пары, чтобы автор не заполнил базу, заходя к себе гостем.
    // Связь со случайным отпечатком сети живёт только до удаления или рестарта.
    private readonly creators = new Map<string, string>();

    constructor(uri: string) {
        const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as {
            DatabaseSync: new (path: string) => TDb;
        };
        this.db = new DatabaseSync(databasePath(uri));
        this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=1000;');
        this.db.exec(SCHEMA);
        // При первом открытии старой базы ограничиваем и прежние приглашения.
        this.db
            .prepare(
                'UPDATE pt_rooms SET expires_ms=created_ms+? WHERE guest_hash IS NULL AND expires_ms>created_ms+?',
            )
            .run(INVITE_TTL, INVITE_TTL);
    }

    close() {
        this.db.close();
    }
    sweep(now: number) {
        const expired = this.db
            .prepare('DELETE FROM pt_rooms WHERE expires_ms<=? RETURNING id')
            .all(now) as { id: string }[];
        for (const { id } of expired) this.creators.delete(id);
        return expired.length;
    }
    private write<T>(fn: () => T): T {
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const result = fn();
            this.db.exec('COMMIT');
            return result;
        } catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }

    private insert(id: string, game: TRoomGame) {
        this.db
            .prepare(
                'INSERT INTO pt_room_games (room_id,game_no,seq,snapshot,receipts) VALUES (?,?,0,?,?)',
            )
            .run(id, game.no, JSON.stringify(game), '[]');
    }

    create(input: TCreateRoom, now: number, source?: string) {
        this.sweep(now);
        if (source !== undefined) {
            let count = 0;
            for (const creator of this.creators.values()) {
                if (creator !== source) continue;
                count++;
                if (count >= MAX_PER_SOURCE) throw new RoomError(429);
            }
        }
        const id = randomBytes(16).toString('base64url');
        const key = seatKey();
        const game = newGame(
            {
                ...input,
                first: 0,
                rulesVersion: 2,
                seed: randomBytes(12).toString('hex'),
                field: { width: 760, height: 740, insets: { top: 130, bottom: 186 } },
            },
            1,
            now,
        );
        const evicted = this.write(() => {
            const { count } = this.db.prepare('SELECT count(*) AS count FROM pt_rooms').get() as {
                count: number;
            };
            let oldest: { id: string } | undefined;
            if (count >= MAX_ROOMS) {
                oldest = this.db
                    .prepare(
                        'DELETE FROM pt_rooms WHERE id=(SELECT id FROM pt_rooms WHERE guest_hash IS NULL ORDER BY created_ms, rowid LIMIT 1) RETURNING id',
                    )
                    .get() as { id: string } | undefined;
                if (!oldest) throw new RoomError(429);
            }
            this.db
                .prepare(
                    'INSERT INTO pt_rooms(id,host_hash,game_no,created_ms,expires_ms) VALUES(?,?,1,?,?)',
                )
                .run(id, digest(id + key), now, now + INVITE_TTL);
            this.insert(id, game);
            return oldest?.id;
        });
        if (evicted) this.creators.delete(evicted);
        if (source !== undefined) this.creators.set(id, source);
        return { id, key };
    }

    private room(id: string, now: number) {
        const row = this.db
            .prepare('SELECT * FROM pt_rooms WHERE id=? AND expires_ms>?')
            .get(id, now) as TRow | undefined;
        if (!row) throw new RoomError(410);
        return row;
    }
    private log(id: string, no: number) {
        const row = this.db
            .prepare(
                'SELECT seq,snapshot,receipts FROM pt_room_games WHERE room_id=? AND game_no=?',
            )
            .get(id, no) as TLog | undefined;
        if (!row) throw new RoomError(409);
        return row;
    }
    private game(id: string, no: number): TRoomGame {
        return JSON.parse(this.log(id, no).snapshot);
    }

    read(id: string, key: string | undefined, now: number, from?: number): TMember {
        const row = this.room(id, now);
        const previous =
            from && from < row.game_no && row.game_no - from < SAVED_GAMES
                ? this.game(id, from)
                : undefined;
        return {
            seat: owner(row, id, key),
            joined: !!row.guest_hash,
            game: this.game(id, row.game_no),
            previous,
        };
    }

    join(id: string, key: string, now: number) {
        return this.write(() => {
            const row = this.room(id, now);
            if (!row.guest_hash && owner(row, id, key) === null) {
                this.db
                    .prepare(
                        'UPDATE pt_rooms SET guest_hash=?,expires_ms=? WHERE id=? AND guest_hash IS NULL',
                    )
                    .run(
                        digest(id + key),
                        Math.min(row.created_ms + ROOM_MAX_AGE, now + ROOM_TTL),
                        id,
                    );
            }
            return this.read(id, key, now);
        });
    }

    apply(
        id: string,
        key: string,
        cmd: TRoomCommand,
        decide: TRoomDecision,
        now: number,
        checkBudget?: () => void,
    ) {
        return this.write(() => {
            const row = this.room(id, now);
            const seat = owner(row, id, key);
            if (seat === null) throw new RoomError(403);
            if (!row.guest_hash) throw new RoomError(409);
            const log = this.log(id, cmd.game);
            const receipts: { id: string; receipt: string }[] = JSON.parse(log.receipts);
            const commandId = digest(seat + cmd.id);
            const receipt = digest(JSON.stringify([seat, cmd]));
            if (receipts[cmd.seq]?.receipt === receipt) return false;
            if (receipts.some((item) => item.id === commandId)) throw new RoomError(409);
            if (cmd.game !== row.game_no || log.seq !== cmd.seq) throw new RoomError(409);
            const game: TRoomGame = JSON.parse(log.snapshot);
            const isRematch = cmd.type === 'rematch';
            if (isRematch ? !game.replay : game.turn !== seat) throw new RoomError(409);
            checkBudget?.();
            const next = isRematch
                ? newGame({ ...game.setup, first: otherPilot(game.setup.first) }, game.no + 1, now)
                : decide(game, seat, cmd.move, now);
            if (!next) throw new RoomError(422);
            const saved = isRematch ? game : next;
            receipts.push({ id: commandId, receipt });
            const update = this.db
                .prepare(
                    'UPDATE pt_room_games SET seq=?, snapshot=?, receipts=? WHERE room_id=? AND game_no=? AND seq=?',
                )
                .run(
                    saved.moves.length,
                    JSON.stringify(saved),
                    JSON.stringify(receipts),
                    id,
                    cmd.game,
                    cmd.seq,
                );
            if (update.changes !== 1) throw new RoomError(409);
            if (isRematch) {
                this.insert(id, next);
                // История комнаты ограничена. Выданные ссылки v6 самодостаточны.
                this.db
                    .prepare('DELETE FROM pt_room_games WHERE room_id=? AND game_no<=?')
                    .run(id, next.no - SAVED_GAMES);
            }
            this.db
                .prepare('UPDATE pt_rooms SET game_no=?,expires_ms=? WHERE id=?')
                .run(next.no, Math.min(row.created_ms + ROOM_MAX_AGE, now + ROOM_TTL), id);
            return true;
        });
    }
}
