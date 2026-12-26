/** Модуль страницы и Route Handler могут собираться Next по отдельности.
 * Метка остаётся общей у ошибок единственного сервиса процесса. */
const ROOM_ERROR = Symbol.for('pixel-tanks.room-error');

export class RoomError extends Error {
    readonly [ROOM_ERROR] = true;
    constructor(readonly status: number) {
        super('Комната недоступна');
    }
}

export function roomErrorStatus(error: unknown): number {
    return error instanceof Error &&
        ROOM_ERROR in error &&
        'status' in error &&
        typeof error.status === 'number'
        ? error.status
        : 503;
}

/** Никаких текстов ошибок, параметров запроса, путей SQLite и идентификаторов. */
export function reportRoomFailure(where: 'create' | 'live' | 'preview' | 'sweep', error: unknown) {
    const status = roomErrorStatus(error);
    if (status === 503) {
        const code = error instanceof Error && 'code' in error ? error.code : undefined;
        const reason = code === 'ERR_SQLITE_ERROR' ? 'SQLite' : 'внутренний сбой';
        console.error('[rooms]', status, where, reason);
    }
    return status;
}
