import {
    type TRoomDecision,
    type TRoomRequest,
    type TRoomSnapshot,
    type TCreateRoom,
} from '@/entities/rooms';
import { RoomChannel } from '../model/room-channel';
import { reportRoomFailure, RoomError } from '../model/room-error';
import { RoomLimits } from '../model/room-limits';
import { RoomStore, seatKey } from './room-store';

export class RoomService {
    private readonly channels = new Map<string, RoomChannel>();
    private readonly limits = new RoomLimits();

    constructor(
        private readonly store: RoomStore,
        private readonly time = Date.now,
    ) {}

    sweep() {
        const now = this.time();
        for (const [id, room] of this.channels) {
            if (now - room.lastUsed > 90_000) this.channels.delete(id);
        }
        this.limits.sweep(now);
        this.store.sweep(now);
    }

    create(input: TCreateRoom, source = '') {
        const now = this.time();
        this.limits.source(source, now).creates.take(now);
        this.limits.creates.take(now);
        return this.store.create(input, now, source);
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
        source = '',
    ): Promise<TRoomSnapshot | null | { grant: string }> {
        const now = this.time();
        const network = this.limits.source(source, now);
        if (request.type === 'join') network.joins.check(now);
        if (request.type === 'watch') network.polls.take(now);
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
            if (member.joined || member.seat !== null) channel.joins[member.seat ?? 2].take(now);
            this.limits.joins.check(now);
            let grant: string | undefined;
            if (!member.joined && member.seat === null) {
                // Сначала убедимся, что браузер сохранил cookie. Потеря первого
                // ответа не может навсегда занять место гостя.
                if (!key || !channel.offered(key, now)) {
                    grant = seatKey();
                    channel.offer(grant, now, source);
                } else {
                    member = this.store.join(id, key, now);
                    channel.wake();
                }
            }
            network.joins.take(now);
            this.limits.joins.take(now);
            return grant ? { grant } : snapshot(member, now);
        }
        const { seat } = member;
        if (request.type === 'watch') {
            channel.poll[seat ?? 2].take(now);
            if (seat !== null) channel.touch(seat, request.tab, request.presence, now);
            if (request.presence === 'away') return null;
            if (snapshot(member, now).cursor === request.cursor) {
                const pool = seat === null ? 'viewers' : 'pilots';
                await channel.wait(signal, seat, network[pool], this.limits[pool]);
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
            network.attempts.take(now);
            // Синхронный apply. До расчёта проверяем запас, только после коммита
            // списываем ход. Отказы и повтор принятой команды остаются локальными.
            const changed = this.store.apply(id, key, request, decide, now, () => {
                network.moves.check(now);
                this.limits.moves.check(now);
            });
            if (changed) {
                network.moves.take(now);
                this.limits.moves.take(now);
                channel.wake(request.type === 'rematch');
            }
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
            } catch (error) {
                reportRoomFailure('sweep', error);
            }
        }, 60_000);
        timer.unref();
        shared.pixelTankRooms = service;
    }
    return shared.pixelTankRooms;
}
