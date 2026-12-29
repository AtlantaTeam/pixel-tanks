import { createSeededRandom, type TSeededRandom } from '@/shared/lib/random';
import { another, Playroom, Toy, TOY_SOUNDS, type TPlayCue } from './playroom';

export const MINUTES = [5, 10, 15] as const;
export type TMinutes = (typeof MINUTES)[number];
export type TPlayers = 1 | 2;
export type TKidsWorld = 'tanks' | 'rockets';
export type TLauncher = { anchor: number; slot: number; angle: number };
export const SLEEP_MS = 5400;
export const PLAYER_X = 0.185;
export const FRIEND_X = 1 - PLAYER_X;
export const HEAL_MS = 4800;
export const MAX_FLIGHT_MS = 680;
export const SURPRISES = ['flower', 'balloon', 'fish', 'stars', 'bee', 'jelly', 'chick'] as const;
export type TSurprise = (typeof SURPRISES)[number];
export type TReaction = 'hop' | 'peek' | 'wave';
export type TKidShot = {
    start: number;
    duration: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    lift: number;
    surprise: TSurprise;
    color: number;
    hit: boolean;
    landed: boolean;
    toy: Toy;
};

export const clamp = (n: number) => Math.min(1, Math.max(0, n));

// Плавные дюны и горизонтальные площадки под гусеницами. Координаты
// нормализованы, чтобы уже летящие шарики не терялись при повороте экрана.
export function dune(x: number) {
    const near = Math.min(Math.abs(x - PLAYER_X), Math.abs(x - FRIEND_X));
    const slope = clamp((near - 0.055) / 0.27);
    return 0.605 + 0.109 * slope * slope * (3 - 2 * slope) + Math.sin(x * Math.PI * 4) * 0.009;
}

export function tankSize(width: number, height: number) {
    return Math.min(width * 0.218, height * 0.18, 152);
}

export function pairSize(width: number, height: number) {
    return Math.min(width * 0.225, height * 0.245, 164);
}

export function shotHeight(shot: TKidShot, t: number) {
    return shot.fromY + t * (shot.toY - shot.fromY) - 4 * shot.lift * t * (1 - t);
}

export function craterScale(age: number) {
    return clamp(age / 230) * (1 - clamp((age - 2500) / (HEAL_MS - 2500)));
}

// У детской игры нет ходов, HP, счёта или ленты действий. Кольцевой пул
// ограничивает нагрузку даже при одновременной игре всеми пальцами.
export class KidsGame {
    readonly shots: TKidShot[] = Array.from({ length: 32 }, () => ({
        start: -Infinity,
        duration: 0,
        fromX: 0,
        fromY: 0,
        toX: 0,
        toY: 0,
        lift: 0,
        surprise: 'flower',
        color: 0,
        hit: false,
        landed: true,
        toy: new Toy(),
    }));
    private next = 0;
    private previous = -1;
    private previousColor = -1;
    readonly random: TSeededRandom;
    readonly room: Playroom;
    rockets = false;
    deadline = Infinity;
    started = false;
    angle = -0.27;
    lastShot = -Infinity;
    lastImpact = -Infinity;
    reaction: TReaction = 'wave';

    constructor(seed = 0, cue: TPlayCue = () => {}) {
        this.random = createSeededRandom(seed);
        this.room = new Playroom(this.random, cue);
    }

    start(minutes: TMinutes, now: number) {
        if (this.started) return;
        this.started = true;
        this.deadline = now + minutes * 60_000;
    }

    friendMotion(now: number, reaction: TReaction) {
        if (this.reaction !== reaction) return 0;
        const t = clamp((now - this.lastImpact) / (reaction === 'hop' ? 870 : 1260));
        return t === 1 ? 0 : Math.sin(Math.PI * t);
    }

    fire(
        x: number,
        y: number,
        width: number,
        height: number,
        now: number,
        reduced = false,
        launcher?: TLauncher,
    ) {
        if (
            !this.started ||
            now >= this.deadline ||
            width <= 0 ||
            height <= 0 ||
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            !Number.isFinite(width) ||
            !Number.isFinite(height)
        )
            return;
        // Вдвоём у каждого свои 16 мест. Ладонь на одной половине не
        // вытесняет ещё летящие шарики партнёра на другой.
        const s = this.shots[launcher?.slot ?? this.next];
        if (launcher) launcher.slot = (launcher.slot + 2) % this.shots.length;
        else this.next = (this.next + 1) % this.shots.length;
        const size = launcher ? pairSize(width, height) : tankSize(width, height);
        const anchor = launcher?.anchor ?? PLAYER_X;
        const px = anchor * width;
        const py = dune(anchor) * height - size * (this.rockets ? 0.58 : 0.34);
        s.toX = clamp(x / width);
        s.toY = clamp(y / height);
        const dx = s.toX * width - px;
        const dy = s.toY * height - py;
        const distance = Math.hypot(dx, dy);
        // Чем ближе к верхнему краю, тем положе дуга. Конечная точка —
        // само касание, в том числе в небе и в глубине песка.
        const lift = Math.min(32 + distance * 0.21, (s.toY * height + py) * 0.21, distance * 0.53);
        const angle = Math.atan2(dy - 4 * lift, dx);
        const reach = Math.min(size * (this.rockets ? 0.56 : 0.68), distance * 0.5);
        s.fromX = (px + Math.cos(angle) * reach) / width;
        s.fromY = (py + Math.sin(angle) * reach) / height;
        s.lift = lift / height;
        s.duration = Math.min(MAX_FLIGHT_MS, 245 + distance * 0.5);
        s.start = this.lastShot = now;
        s.landed = false;
        const side = x < width / 2 ? 0 : 1;
        const item = this.room.touch(x, y, now, side);
        if (this.rockets && item && this.room.pilots.includes(item))
            this.room.cue('rocketWiggle', side);
        const next = item?.surprise();
        const friend = next ? SURPRISES.indexOf(next) : -1;
        this.previous =
            friend >= 0 && friend !== this.previous
                ? friend
                : another(this.random, SURPRISES.length, this.previous);
        s.toy.clear();
        s.surprise = s.toy.friend = SURPRISES[this.previous];
        if (!launcher) {
            this.previousColor = another(this.random, 5, this.previousColor);
            s.color = this.previousColor;
        }
        if (launcher) {
            // Правый рисунок отражён целиком, угол задаём в его осях.
            launcher.angle = anchor === FRIEND_X ? Math.atan2(dy - 4 * lift, -dx) : angle;
            s.hit = false;
            return s;
        }
        this.angle = angle;
        const offset = reduced
            ? 0
            : this.friendMotion(now, 'peek') * 0.322 - this.friendMotion(now, 'hop') * 0.66;
        s.hit =
            Math.abs(s.toX - FRIEND_X) * width <= size * 0.6 &&
            Math.abs(
                (s.toY - dune(FRIEND_X)) * height + size * ((this.rockets ? 0.58 : 0.24) - offset),
            ) <
                size * (this.rockets ? 0.59 : 0.36);
        return s;
    }

    update(now: number) {
        if (now < this.deadline) this.room.update(now);
        for (const s of this.shots) {
            if (s.start === -Infinity) continue;
            const impact = s.start + s.duration;
            // После заживления или перехода ко сну даже в пуле
            // не остаются координаты касания.
            if (now >= impact + HEAL_MS || now >= this.deadline + SLEEP_MS) {
                s.start = -Infinity;
                s.toy.clear();
                s.toX = s.toY = s.fromX = s.fromY = s.lift = 0;
                continue;
            }
            if (now >= this.deadline) continue;
            if (!s.landed && now >= impact) {
                s.landed = true;
                if (now - impact < 350) {
                    const side = s.toX < 0.5 ? 0 : 1;
                    this.room.cue(this.rockets ? 'starBurst' : 'sandPuff', side);
                    this.room.cue(TOY_SOUNDS[s.surprise], side);
                }
                // Промах другого пальца не должен обрывать прыжок от попадания.
                if (this.reaction === 'hop' && !s.hit && impact - this.lastImpact < 870) continue;
                if (impact >= this.lastImpact) {
                    this.lastImpact = impact;
                    this.reaction = s.hit ? 'hop' : s.color % 2 ? 'peek' : 'wave';
                }
            }
        }
    }
}
