import { createHash, randomBytes } from 'node:crypto';
import type { TRoomPresence, TRoomReaction, TRoomSignal } from '@/entities/rooms';
import type { TPilot } from '@/shared/model';
import { RoomError } from './room-error';
import { Allowance, PollQueue } from './room-limits';

type TTab = { at: number; state: TRoomPresence };
const POLL_MS = 7000;
const PRESENT_MS = 17_000;
const FIVE_MS = 4000;
const VISIBLE_MS = 4500;

/** В памяти только временные сигналы. Обрыв запроса и таймер освобождают
 * одно и то же место ожидания. После рестарта первый курсор всегда новый. */
export class RoomChannel {
    readonly joins = [new Allowance(10, 500), new Allowance(10, 500), new Allowance(24, 200)];
    readonly poll = [new Allowance(20, 220), new Allowance(20, 220), new Allowance(36, 100)];
    readonly turns = [new Allowance(5, 550), new Allowance(5, 550)];
    readonly reactions = [new Allowance(3, 1200), new Allowance(3, 1200)];
    private readonly tabs = [new Map<string, TTab>(), new Map<string, TTab>()];
    private readonly waiting = [new PollQueue(6), new PollQueue(6), new PollQueue(12)];
    private readonly offers = new Map<string, { until: number; source: string }>();
    private readonly epoch = randomBytes(8).toString('hex');
    private revision = 0;
    private gesture?: { pilot: TPilot; at: number };
    private reaction?: { at: number; value: TRoomSignal };
    private five = false;
    lastUsed = 0;

    /** Случайная строка клиента или cookie другой комнаты не превращаются
     * в право места. До подтверждения храним только временный отпечаток. */
    offer(key: string, now: number, source: string) {
        let issued = 0;
        for (const [hash, offer] of this.offers) {
            if (offer.until <= now) this.offers.delete(hash);
            else if (offer.source === source) issued++;
        }
        // Новый запрос не отбирает билет у гостя, чей ответ ещё в пути.
        if (issued >= 4 || this.offers.size >= 16) throw new RoomError(429);
        this.offers.set(createHash('sha256').update(key).digest('hex'), {
            until: now + 60_000,
            source,
        });
    }

    offered(key: string, now: number) {
        const offer = this.offers.get(createHash('sha256').update(key).digest('hex'));
        return !!offer && offer.until > now;
    }

    private status(index: TPilot, now: number) {
        let status: TRoomPresence = 'away';
        for (const [id, tab] of this.tabs[index]) {
            if (now - tab.at > PRESENT_MS) this.tabs[index].delete(id);
            else if (tab.state === 'aim' && now - tab.at < 5000) status = 'aim';
            else if (status === 'away') status = 'here';
        }
        return status;
    }

    touch(seat: TPilot, tab: string, state: TRoomPresence, now: number) {
        const tabs = this.tabs[seat];
        const before = this.status(seat, now);
        if (state === 'away') tabs.delete(tab);
        else {
            if (!tabs.has(tab) && tabs.size >= 6) tabs.delete(tabs.keys().next().value!);
            tabs.set(tab, { at: now, state });
        }
        if (before !== this.status(seat, now)) this.wake();
    }

    react(pilot: TPilot, kind: TRoomReaction, now: number) {
        this.reactions[pilot].take(now);
        const together =
            kind === 'five' &&
            this.gesture &&
            this.gesture.pilot !== pilot &&
            now - this.gesture.at <= FIVE_MS;
        if (kind === 'five') this.gesture = together ? undefined : { pilot, at: now };
        if (together) this.five = true;
        this.reaction = {
            at: now,
            value: {
                pilot,
                kind: together ? 'together' : kind,
                id: this.epoch + '-' + (this.revision + 1),
            },
        };
        this.wake();
    }

    snapshot(now: number) {
        const presence = [this.status(0, now), this.status(1, now)] as const;
        const reaction =
            this.reaction && now - this.reaction.at < VISIBLE_MS ? this.reaction.value : null;
        const change = [this.epoch, this.revision, ...presence, reaction ? 1 : 0].join(':');
        return { presence, reaction, highFive: this.five, change };
    }

    wake(rematch = false) {
        if (rematch) {
            this.gesture = undefined;
            this.reaction = undefined;
            this.five = false;
        }
        this.revision++;
        for (const group of this.waiting) group.wake();
    }

    wait(signal: AbortSignal, seat: TPilot | null, network: PollQueue, total: PollQueue) {
        if (signal.aborted) return Promise.resolve();
        const group = this.waiting[seat ?? 2];
        return new Promise<void>((resolve) => {
            const done = () => {
                clearTimeout(timer);
                signal.removeEventListener('abort', done);
                group.remove(done);
                network.remove(done);
                total.remove(done);
                resolve();
            };
            const timer = setTimeout(done, POLL_MS);
            group.add(done);
            network.add(done);
            total.add(done);
            signal.addEventListener('abort', done, { once: true });
        });
    }
}
