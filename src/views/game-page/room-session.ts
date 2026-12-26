import {
    roomPost,
    type TIntent,
    type TRoomRequest,
    type TRoomSnapshot,
    type TRoomCommand,
    type TRoomReaction,
    type TRoomPresence,
} from '@/entities/rooms';

type TProblem = 'cookies' | 'expired' | 'retry' | 'busy' | 'invalid' | 'rejected' | 'stale';
export type TConnection = {
    room?: TRoomSnapshot;
    problem?: TProblem;
    sending: boolean;
    connected: boolean;
};
const EMPTY: TConnection = { connected: false, sending: false };
function nonce() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Только одна незавершённая команда на вкладку. В sessionStorage нет
 * ни cookie места, ни данных о человеке, только конверт для повтора. */
export class RoomSession {
    private current: TConnection = EMPTY;
    private listeners = new Set<() => void>();
    private tab = '';
    private generation = 0;
    private watch?: AbortController;
    private request?: AbortController;
    private wake?: () => void;
    private pending?: TRoomCommand;
    private reaction?: TRoomReaction;
    private cursor = '';
    private aimTimer?: ReturnType<typeof setTimeout>;
    private aiming = false;
    private suspended = false;
    private finished = 0;
    private upcoming?: TRoomSnapshot;
    private nextTimer?: ReturnType<typeof setTimeout>;
    private storageKey: string;

    constructor(readonly id: string) {
        this.storageKey = 'pt-move.' + id;
    }
    get = () => this.current;
    subscribe = (fn: () => void) => {
        this.listeners.add(fn);
        return () => {
            this.listeners.delete(fn);
        };
    };
    private emit(patch: Partial<TConnection>) {
        this.current = { ...this.current, ...patch };
        for (const fn of this.listeners) fn();
    }
    private interrupt() {
        this.watch?.abort();
        this.wake?.();
    }
    private delay(ms: number) {
        return new Promise<void>((resolve) => {
            const done = () => {
                clearTimeout(timer);
                this.wake = undefined;
                resolve();
            };
            const timer = setTimeout(done, ms);
            this.wake = done;
        });
    }

    private save(command?: TRoomCommand) {
        this.pending = command;
        try {
            if (command) sessionStorage.setItem(this.storageKey, JSON.stringify(command));
            else sessionStorage.removeItem(this.storageKey);
        } catch {
            /* Без хранилища повтор возможен до перезагрузки. */
        }
    }
    private load() {
        try {
            const raw = sessionStorage.getItem(this.storageKey);
            if (!raw) return;
            const candidate = JSON.parse(raw);
            if (
                candidate &&
                (candidate.type === 'move' || candidate.type === 'rematch') &&
                Number.isInteger(candidate.seq) &&
                Number.isInteger(candidate.game) &&
                /^[0-9a-f]{32}$/.test(candidate.id)
            )
                this.pending = candidate;
            else this.save();
        } catch {
            this.save();
        }
    }

    canPlay = (no: number, seq: number) => {
        const { room, connected } = this.current;
        return (
            !!room &&
            connected &&
            !this.suspended &&
            !this.pending &&
            !this.upcoming &&
            room.joined &&
            room.game.no === no &&
            room.seat !== null &&
            room.game.turn === room.seat &&
            room.game.moves.length === seq
        );
    };
    submit = (no: number, seq: number, move: TIntent) => {
        if (!this.canPlay(no, seq)) return false;
        this.queue({ type: 'move', move, game: no, seq, id: nonce() });
        return true;
    };
    rematch = () => {
        const { room, connected } = this.current;
        if (
            !room ||
            !connected ||
            this.pending ||
            this.upcoming ||
            !room.game.replay ||
            room.seat === null
        )
            return;
        this.queue({
            type: 'rematch',
            game: room.game.no,
            seq: room.game.moves.length,
            id: nonce(),
        });
    };
    private queue(cmd: TRoomCommand) {
        this.aiming = false;
        this.save(cmd);
        this.emit({ sending: true, problem: undefined });
        this.interrupt();
    }
    react = (kind: TRoomReaction) => {
        const { room, connected } = this.current;
        if (room && room.joined && room.seat !== null && connected && !this.upcoming) {
            this.reaction = kind;
            this.interrupt();
        }
    };
    aim = (active: boolean) => {
        clearTimeout(this.aimTimer);
        if (active) this.aimTimer = setTimeout(() => this.aim(false), 2100);
        if (this.aiming !== active) {
            this.aiming = active;
            this.interrupt();
        }
    };
    end = (game: number) => {
        this.finished = game;
        if (this.upcoming) this.showNext();
    };

    private showNext() {
        if (this.nextTimer) return;
        this.nextTimer = setTimeout(() => {
            this.nextTimer = undefined;
            const next = this.upcoming;
            this.upcoming = undefined;
            if (next) this.accept(next);
        }, 1600);
    }
    private accept(room: TRoomSnapshot) {
        const previous = this.current.room;
        const cmd = this.pending;
        if (
            cmd &&
            (cmd.game !== room.game.no ||
                room.game.moves.length !== cmd.seq ||
                room.seat === null ||
                (cmd.type === 'move' && room.game.turn !== room.seat))
        )
            this.save();
        this.cursor = room.cursor;
        // Быстрый реванш на другом экране не прерывает чужой последний полёт.
        if (
            previous &&
            room.game.no > previous.game.no &&
            (this.finished < previous.game.no || this.upcoming) &&
            room.previous?.no === previous.game.no
        ) {
            this.upcoming = room;
            this.emit({
                room: { ...previous, game: room.previous },
                connected: true,
                sending: false,
            });
            if (this.finished === previous.game.no) this.showNext();
            return;
        }
        this.emit({ room, connected: true, sending: !!this.pending, problem: undefined });
    }

    private presence(): TRoomPresence {
        return this.suspended ? 'away' : this.aiming ? 'aim' : 'here';
    }
    private poll(): TRoomRequest {
        return {
            type: 'watch',
            tab: this.tab,
            cursor: this.cursor,
            game: this.current.room?.game.no ?? 1,
            presence: this.presence(),
        };
    }

    private async send(cmd: TRoomRequest) {
        const controller = new AbortController();
        const isWatch = cmd.type === 'watch';
        const timeout = setTimeout(() => controller.abort(), isWatch ? 13_000 : 9000);
        if (isWatch) this.watch = controller;
        this.request = controller;
        try {
            const response = await roomPost(this.id, cmd, controller.signal);
            const data: TRoomSnapshot | undefined =
                response.status === 200 ? await response.json() : undefined;
            return { status: response.status, data };
        } finally {
            clearTimeout(timeout);
            if (this.request === controller) this.request = undefined;
            if (this.watch === controller) this.watch = undefined;
        }
    }

    private join() {
        const open = async () => {
            const first = await this.send({ type: 'join' });
            return first.status === 202 ? this.send({ type: 'join' }) : first;
        };
        // Две вкладки могут впервые открыть одну ссылку в один момент.
        return navigator.locks ? navigator.locks.request('pt-room-' + this.id, open) : open();
    }

    private async listen(generation: number) {
        let backoff = 450;
        let needSeat = true;
        while (this.generation === generation) {
            if (this.suspended) {
                await this.delay(6000);
                continue;
            }
            const room = this.current.room;
            const cmd: TRoomRequest =
                needSeat || !room
                    ? { type: 'join' }
                    : (this.pending ??
                      (this.reaction
                          ? { type: 'react', kind: this.reaction, game: room.game.no }
                          : this.poll()));
            if (cmd.type === 'react') this.reaction = undefined;
            try {
                const { status, data } =
                    cmd.type === 'join' ? await this.join() : await this.send(cmd);
                if (this.generation !== generation) return;
                if (status === 410 || status === 202) {
                    this.save();
                    this.emit({
                        connected: false,
                        problem: status === 410 ? 'expired' : 'cookies',
                        sending: false,
                    });
                    return;
                }
                if (status === 429) {
                    this.emit({ connected: false, problem: 'busy' });
                    await this.delay(1700);
                    continue;
                }
                if (status === 403 || status === 409 || status === 422 || status === 400) {
                    if (cmd === this.pending) this.save();
                    this.cursor = '';
                    if (status === 403) needSeat = true;
                    this.emit({
                        sending: false,
                        connected: false,
                        problem: status === 409 ? 'stale' : 'rejected',
                    });
                    if (cmd.type === 'join' || cmd.type === 'watch') await this.delay(2000);
                    continue;
                }
                if (status !== 204 && !data) throw new Error('Нет ответа комнаты');
                if (data) {
                    needSeat = false;
                    this.accept(data);
                } else if (!this.current.connected)
                    this.emit({ connected: true, problem: undefined });
                backoff = 450;
                if (cmd.type === 'watch' && cmd.presence !== this.presence()) this.cursor = '';
            } catch (error) {
                if (this.generation !== generation) return;
                if (
                    cmd.type === 'watch' &&
                    error instanceof DOMException &&
                    error.name === 'AbortError' &&
                    (this.pending ||
                        this.reaction ||
                        this.suspended ||
                        cmd.presence !== this.presence() ||
                        !this.cursor)
                )
                    continue;
                this.cursor = '';
                this.emit({ connected: false, problem: 'retry' });
                await this.delay(backoff);
                backoff = Math.min(backoff * 2, 6000);
            }
        }
    }

    retry = () => {
        this.cursor = '';
        this.interrupt();
    };
    fail = () => {
        this.generation++;
        this.request?.abort();
        this.interrupt();
        this.emit({ connected: false, problem: 'invalid' });
    };
    private leave = () => {
        if (this.suspended) return;
        this.suspended = true;
        this.aiming = false;
        if (this.current.room?.seat != null)
            void roomPost(this.id, this.poll(), undefined, true).catch(() => {});
        this.interrupt();
    };
    private resume = () => {
        if (document.hidden) return;
        if (this.suspended && this.current.room) this.emit({ connected: false, problem: 'retry' });
        this.suspended = false;
        this.retry();
    };
    private visibility = () => (document.hidden ? this.leave() : this.resume());
    private offline = () => {
        this.emit({ connected: false, problem: 'retry' });
        this.request?.abort();
        this.interrupt();
    };
    start = () => {
        this.tab = nonce();
        this.load();
        this.suspended = document.hidden;
        const generation = ++this.generation;
        window.addEventListener('pageshow', this.resume);
        window.addEventListener('pagehide', this.leave);
        window.addEventListener('online', this.resume);
        window.addEventListener('offline', this.offline);
        document.addEventListener('visibilitychange', this.visibility);
        void this.listen(generation);
        return () => {
            this.generation++;
            this.leave();
            this.request?.abort();
            this.interrupt();
            clearTimeout(this.aimTimer);
            clearTimeout(this.nextTimer);
            window.removeEventListener('pageshow', this.resume);
            window.removeEventListener('pagehide', this.leave);
            window.removeEventListener('online', this.resume);
            window.removeEventListener('offline', this.offline);
            document.removeEventListener('visibilitychange', this.visibility);
        };
    };
}
