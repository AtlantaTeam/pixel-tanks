import { isRoomId, type TCreateRoom, type TRoomRequest } from '../model/t-room';

export const roomPath = (id: string) => '/rooms/' + id;

export function roomPost(id: string, data: TRoomRequest, signal?: AbortSignal, keepalive = false) {
    return fetch(roomPath(id) + '/live', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        signal,
        keepalive,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
}

export async function createInvitation(input: TCreateRoom) {
    const response = await fetch('/rooms/create', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return response.status;
    const { id } = await response.json();
    if (typeof id !== 'string' || !isRoomId(id)) throw new Error('Нет номера комнаты');
    return roomPath(id);
}
