import { createHmac, randomBytes } from 'node:crypto';
import { isIP, isIPv4, SocketAddress } from 'node:net';
import { RoomError } from './room-error';

const salt = randomBytes(32);

function network(value: string) {
    if (value.includes('%')) return '';
    const family = isIP(value);
    if (family === 4) return value;
    if (family !== 6) return '';
    const address = new SocketAddress({ family: 'ipv6', address: value }).address;
    if (address.startsWith('::ffff:') && isIPv4(address.slice(7))) return address.slice(7);
    // Временные IPv6 одного устройства в одной /64 не дают новых квот.
    const [left, right] = address.split('::');
    const start = left ? left.split(':') : [];
    const end = right ? right.split(':') : [];
    return [...start, ...Array(8 - start.length - end.length).fill('0'), ...end]
        .slice(0, 4)
        .join(':');
}

/** Next доступен только на loopback за одним Caddy. Остальной цепочке не доверяем.
 * В памяти остаётся только отпечаток с одноразовой для процесса солью. */
export function roomSource(headers: Headers) {
    const chain = headers.get('x-forwarded-for') ?? '';
    const last = chain.slice(chain.lastIndexOf(',') + 1).trim();
    return createHmac('sha256', salt).update(network(last)).digest('base64url');
}

export class Allowance {
    private creditMs: number;
    private time = 0;
    constructor(
        private readonly capacity: number,
        private readonly refillMs: number,
    ) {
        this.creditMs = capacity * refillMs;
    }

    check(now: number) {
        // Целые миллисекунды, чтобы частые проверки не округляли запас вниз.
        this.creditMs = Math.min(
            this.capacity * this.refillMs,
            this.creditMs + Math.max(0, now - this.time),
        );
        this.time = Math.max(this.time, now);
        if (this.creditMs < this.refillMs) throw new RoomError(429);
    }
    take(now: number) {
        this.check(now);
        this.creditMs -= this.refillMs;
    }
}

/** Самое старое ожидание получает обычное завершение, как по таймеру.
 * Одна функция синхронно снимает запрос со всех трёх очередей. */
export class PollQueue {
    private readonly waiting = new Set<() => void>();
    constructor(private readonly capacity: number) {}
    add(done: () => void) {
        if (this.waiting.size >= this.capacity) this.waiting.values().next().value?.();
        this.waiting.add(done);
    }
    remove(done: () => void) {
        this.waiting.delete(done);
    }
    wake() {
        for (const done of this.waiting) done();
    }
}

class NetworkLimits {
    lastUsed = 0;
    readonly creates = new Allowance(12, 3000);
    readonly joins = new Allowance(48, 100);
    readonly polls = new Allowance(384, 10);
    readonly attempts = new Allowance(48, 40);
    readonly moves = new Allowance(12, 100);
    readonly pilots = new PollQueue(128);
    readonly viewers = new PollQueue(64);
}

export class RoomLimits {
    private readonly sources = new Map<string, NetworkLimits>();
    private readonly overflow = new NetworkLimits();
    readonly creates = new Allowance(60, 400);
    readonly joins = new Allowance(192, 20);
    readonly moves = new Allowance(48, 40);
    readonly pilots = new PollQueue(256);
    readonly viewers = new PollQueue(160);

    source(id: string, now: number) {
        let limits = this.sources.get(id);
        if (!limits) {
            // При переполнении сохраняем действующие лимиты и ограничиваем память.
            if (this.sources.size >= 8192) return this.overflow;
            limits = new NetworkLimits();
            this.sources.set(id, limits);
        }
        limits.lastUsed = now;
        return limits;
    }

    sweep(now: number) {
        for (const [id, limits] of this.sources) {
            if (now - limits.lastUsed > 90_000) this.sources.delete(id);
        }
    }
}
