import {
    type TRoomDecision,
    type TRoomRequest,
    type TRoomSnapshot,
    type TCreateRoom,
} from '@/entities/rooms';
import { RoomChannel, Allowance } from '../model/room-channel';
import { RoomError } from '../model/room-error';
import { RoomStore, seatKey } from './room-store';

export class RoomService {
    private readonly channels = new Map<string, RoomChannel>();
    private readonly creates = new Allowance(12, 3000);
    private readonly moves = new Allowance(14, 150);
    private readonly joins = new Allowance(120, 50);
    private activePolls = 0;

    constructor(
        private readonly store: RoomStore,
        private readonly time = Date.now,
    ) {}

    sweep() {
        const now = this.time();
        for (const [id, room] of this.channels) {
            if (now - room.lastUsed > 90_000) this.channels.delete(id);
        }
        this.store.sweep(now);
    }

    create(input: TCreateRoom) {
        const now = this.time();
        this.creates.take(now);
        return this.store.create(input, now);
    }

    preview(id: string) {
        const {
            game: {
                setup: { mode, world },
            },
        } = this.store.read(id, undefined, this.time());
        return { mode, world };
    }

    async handle(
        id: string,
        key: string | undefined,
        request: TRoomRequest,
        decide: TRoomDecision,
        signal: AbortSignal,
    ): Promise<TRoomSnapshot | null | { grant: string }> {
        const now = this.time();
        let member = this.store.read(id, key, now);
        const channel = this.channels.get(id) ?? new RoomChannel();
        this.channels.set(id, channel);
        channel.lastUsed = now;
        const snapshot = (row: typeof member, at: number): TRoomSnapshot => {
            const { change, ...transient } = channel.snapshot(at);
            const cursor = [
                row.game.no,
                row.game.moves.length,
                row.joined ? 1 : 0,
                row.seat ?? 'v',
                change,
            ].join(':');
            return { ...row, ...transient, cursor };
        };
        if (request.type === 'join') {
            this.joins.take(now);
            if (!member.joined && member.seat === null) {
                // Сначала убедимся, что браузер сохранил cookie. Потеря первого
                // ответа не может навсегда занять место гостя.
                if (!key || !channel.offered(key, now)) {
                    const grant = seatKey();
                    channel.offer(grant, now);
                    return { grant };
                }
                member = this.store.join(id, key, now);
                channel.wake();
            }
            return snapshot(member, now);
        }
        const { seat } = member;
        if (request.type === 'watch') {
            channel.poll[seat ?? 2].take(now);
            if (seat !== null) channel.touch(seat, request.tab, request.presence, now);
            if (request.presence === 'away') return null;
            if (snapshot(member, now).cursor === request.cursor) {
                if (this.activePolls >= (seat === null ? 160 : 256)) throw new RoomError(429);
                this.activePolls++;
                try {
                    await channel.wait(signal, seat);
                } finally {
                    this.activePolls--;
                }
            }
            if (signal.aborted) return null;
            const at = this.time();
            const next = snapshot(this.store.read(id, key, at, request.game), at);
            return next.cursor === request.cursor ? null : next;
        }
        if (seat === null || !key) throw new RoomError(403);
        if (request.type === 'react') {
            if (request.game !== member.game.no || !member.joined) throw new RoomError(409);
            channel.react(seat, request.kind, now);
        } else {
            channel.turns[seat].take(now);
            this.moves.take(now);
            const changed = this.store.apply(id, key, request, decide, now);
            if (changed) channel.wake(request.type === 'rematch');
        }
        return snapshot(this.store.read(id, key, this.time(), request.game), this.time());
    }
}

const shared = globalThis as typeof globalThis & { pixelTankRooms?: RoomService };
export function roomService() {
    if (!shared.pixelTankRooms) {
        const db = new RoomStore(process.env.DATABASE_URI || 'file:./payload.db');
        const service = new RoomService(db);
        service.sweep();
        const timer = setInterval(() => {
            try {
                service.sweep();
            } catch {
                /* При занятости файла повторим в следующую минуту. */
            }
        }, 60_000);
        timer.unref();
        shared.pixelTankRooms = service;
    }
    return shared.pixelTankRooms;
}
