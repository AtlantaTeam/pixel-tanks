import {
    index,
    integer,
    primaryKey,
    sqliteTable,
    text,
} from '@payloadcms/db-sqlite/drizzle/sqlite-core';

// Та же схема, что в 001-rooms.sql. Без неё dev push сочтёт таблицы лишними.
// Комнаты не становятся коллекциями и не получают публичный API Payload.
const rooms = sqliteTable(
    'pt_rooms',
    {
        id: text('id').primaryKey(),
        host_hash: text('host_hash').notNull(),
        guest_hash: text('guest_hash'),
        game_no: integer('game_no').notNull(),
        created_ms: integer('created_ms').notNull(),
        expires_ms: integer('expires_ms').notNull(),
    },
    (table) => [index('pt_rooms_expiry').on(table.expires_ms)],
);

const games = sqliteTable(
    'pt_room_games',
    {
        room_id: text('room_id')
            .notNull()
            .references(() => rooms.id, { onDelete: 'cascade' }),
        game_no: integer('game_no').notNull(),
        seq: integer('seq').notNull(),
        snapshot: text('snapshot').notNull(),
        receipts: text('receipts').notNull(),
    },
    (table) => [primaryKey({ columns: [table.room_id, table.game_no] })],
);

export const ROOM_TABLES = { pt_rooms: rooms, pt_room_games: games };
