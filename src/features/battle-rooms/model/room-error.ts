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
