import { isRoomId, type TRoomDecision } from '@/entities/rooms';
import { reportRoomFailure, RoomError } from '../model/room-error';
import { roomSource } from '../model/room-limits';
import { CREATE_ROOM, ROOM_REQUEST } from '../model/room-schema';
import { roomService, type RoomService } from './room-service';
import { ROOM_MAX_AGE } from './room-store';

const MAX_BYTES = 1024;
const HEADERS = {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
};
function response(status: number, data?: unknown) {
    return data === undefined
        ? new Response(null, { status, headers: HEADERS })
        : Response.json(data, { status, headers: HEADERS });
}
function secureOrigin(request: Request) {
    const host = request.headers.get('host') ?? new URL(request.url).host;
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(host);
    const secure = origin === 'https://' + host;
    if ((!secure && (!local || origin !== 'http://' + host)) || (site && site !== 'same-origin'))
        throw new RoomError(403);
    return secure;
}

async function body(request: Request): Promise<unknown> {
    if (
        request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !==
            'application/json' ||
        request.headers.has('content-encoding')
    )
        throw new RoomError(415);
    if (Number(request.headers.get('content-length')) > MAX_BYTES) throw new RoomError(413);
    if (!request.body) throw new RoomError(400);
    const reader = request.body.getReader();
    const bytes = new Uint8Array(MAX_BYTES);
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        void reader.cancel().catch(() => {});
    }, 5000);
    let count = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (count + value.length > MAX_BYTES) {
                void reader.cancel().catch(() => {});
                throw new RoomError(413);
            }
            bytes.set(value, count);
            count += value.length;
        }
        if (timedOut || request.signal.aborted) throw new RoomError(408);
        return JSON.parse(
            new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, count)),
        );
    } catch (e) {
        if (e instanceof RoomError) throw e;
        throw new RoomError(400);
    } finally {
        clearTimeout(timer);
        reader.releaseLock();
    }
}

function tokenName(secure: boolean) {
    return secure ? '__Secure-pt-seat' : 'pt-seat';
}
function grant(result: Response, id: string, key: string, secure: boolean) {
    result.headers.set(
        'Set-Cookie',
        tokenName(secure) +
            '=' +
            key +
            '; Path=/rooms/' +
            id +
            '; HttpOnly; SameSite=Strict; Max-Age=' +
            ROOM_MAX_AGE / 1000 +
            (secure ? '; Secure' : ''),
    );
    return result;
}
function readKey(request: Request, secure: boolean) {
    const prefix = tokenName(secure) + '=';
    for (const raw of request.headers.get('cookie')?.split(';') ?? []) {
        const part = raw.trim();
        if (part.startsWith(prefix)) {
            const value = part.slice(prefix.length);
            if (/^[A-Za-z0-9_-]{43}$/.test(value)) return value;
        }
    }
}

export async function createRoom(request: Request, service?: RoomService) {
    try {
        const secure = secureOrigin(request);
        const input = CREATE_ROOM.safeParse(await body(request));
        if (!input.success) throw new RoomError(400);
        const { id, key } = (service ?? roomService()).create(
            input.data,
            roomSource(request.headers),
        );
        return grant(response(201, { id }), id, key, secure);
    } catch (error) {
        return response(reportRoomFailure('create', error));
    }
}

export async function roomAction(
    request: Request,
    id: string,
    decide: TRoomDecision,
    service?: RoomService,
) {
    try {
        const secure = secureOrigin(request);
        if (!isRoomId(id)) throw new RoomError(410);
        const parsed = ROOM_REQUEST.safeParse(await body(request));
        if (!parsed.success) throw new RoomError(400);
        const snapshot = await (service ?? roomService()).handle(
            id,
            readKey(request, secure),
            parsed.data,
            decide,
            request.signal,
            roomSource(request.headers),
        );
        if (snapshot && 'grant' in snapshot)
            return grant(response(202), id, snapshot.grant, secure);
        return snapshot ? response(200, snapshot) : response(204);
    } catch (error) {
        return response(reportRoomFailure('live', error));
    }
}

/** Только сведения для социальной карточки. GET и роботы не занимают место. */
export function roomPreview(id: string) {
    if (!isRoomId(id)) return null;
    try {
        return roomService().preview(id);
    } catch (error) {
        reportRoomFailure('preview', error);
        return null;
    }
}
