// @vitest-environment node
import { readFileSync } from 'node:fs';
import { drizzle } from '@payloadcms/db-sqlite/drizzle/libsql';
import { pushSQLiteSchema } from 'drizzle-kit/api';
import { expect, it } from 'vitest';
import { ROOM_TABLES } from './room-tables';

it('синхронизация Drizzle оставляет схему действующих комнат без изменений', async () => {
    const db = drizzle('file::memory:');
    try {
        await db.$client.executeMultiple(
            readFileSync('src/features/battle-rooms/api/001-rooms.sql', 'utf8'),
        );
        const plan = await pushSQLiteSchema(ROOM_TABLES, db);
        expect(plan.statementsToExecute).toEqual([]);
        expect(plan.hasDataLoss).toBe(false);
    } finally {
        db.$client.close();
    }
});
