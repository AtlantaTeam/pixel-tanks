-- Отдельные таблицы боёв по ссылке. Можно применять повторно.
CREATE TABLE IF NOT EXISTS pt_rooms (
    id TEXT PRIMARY KEY NOT NULL,
    host_hash TEXT NOT NULL,
    guest_hash TEXT,
    game_no INTEGER NOT NULL,
    created_ms INTEGER NOT NULL,
    expires_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pt_rooms_expiry ON pt_rooms(expires_ms);

CREATE TABLE IF NOT EXISTS pt_room_games (
    room_id TEXT NOT NULL REFERENCES pt_rooms(id) ON DELETE CASCADE,
    game_no INTEGER NOT NULL,
    seq INTEGER NOT NULL,
    snapshot TEXT NOT NULL,
    receipts TEXT NOT NULL,
    PRIMARY KEY (room_id, game_no)
);
