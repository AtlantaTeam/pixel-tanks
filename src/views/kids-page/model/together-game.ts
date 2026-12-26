import {
    clamp,
    dune,
    SURPRISES,
    FRIEND_X,
    PLAYER_X,
    pairSize,
    type KidsGame,
    type TLauncher,
} from './kids-game';

export const WATER_MS = 480;
export const TOSS_MS = 1540;
export const CATCH_MS = 470;
export const MAGIC_MS = 5300;
export const BLOOM_MS = 8500;
export const GUIDE_MS = 340;

type TSide = 0 | 1;

export type TPlaymate = TLauncher & {
    side: TSide;
    firedAt: number;
    caughtAt: number;
    gloveAt: number;
    starAt: number;
    firstWater: number;
    secondWater: number;
    lastWater: number;
    finger?: number;
    paired: boolean;
    lightX: number;
    lightY: number;
    lightAt: number;
};

function playmate(side: TSide): TPlaymate {
    return {
        side,
        slot: side,
        anchor: side === 0 ? PLAYER_X : FRIEND_X,
        angle: -0.3,
        firedAt: -Infinity,
        caughtAt: -Infinity,
        gloveAt: -Infinity,
        starAt: -Infinity,
        firstWater: Infinity,
        secondWater: Infinity,
        lastWater: -Infinity,
        paired: false,
        lightX: 0,
        lightY: 0,
        lightAt: Infinity,
    };
}

function forget(player: TPlaymate) {
    player.finger = undefined;
    player.lightAt = Infinity;
    player.lightX = player.lightY = 0;
    player.paired = false;
}

export function guiding(player: TPlaymate, now: number) {
    return player.finger !== undefined && now >= player.lightAt;
}

export function growth(player: TPlaymate, now: number) {
    return (clamp((now - player.firstWater) / 610) + clamp((now - player.secondWater) / 670)) / 2;
}

export function ballX(player: TPlaymate, width: number, size: number) {
    return player.anchor * width + (player.side === 0 ? 1 : -1) * size * 0.23;
}

export function ballY(player: TPlaymate, height: number, size: number) {
    return dune(player.anchor) * height - size * 1.03;
}

/** Отдельные руки, общий цветок и один пляжный мяч. Часы и предел сеанса
 * принадлежат детской игре. Нет раундов, промахов и обязательного хода. */
export class TogetherGame {
    readonly players = [playmate(0), playmate(1)] as const;
    readonly ball = { x: 0, y: 0, progress: 0 };
    magicAt = -Infinity;
    pairedAt = -Infinity;
    bloomAt = Infinity;
    // Всего три фиксированные пары клумб. Храним момент прорастания,
    // координаты детей для сада не нужны.
    readonly seeds = [Infinity, Infinity, Infinity];
    petals = 0;
    company = 0;
    sender?: TSide;
    sentAt = -Infinity;
    returning = false;

    constructor(private readonly game: KidsGame) {}

    press(id: number, x: number, y: number, w: number, h: number, now: number) {
        const side = x < w * 0.5 ? 0 : 1;
        const player = this.players[side];
        const partner = this.players[1 - side];
        const shot = this.game.fire(x, y, w, h, now, false, player);
        if (!shot) return;
        this.update(now);
        player.firedAt = now;
        player.finger = id;
        player.lightAt = now + GUIDE_MS;
        player.paired = false;
        this.move(id, x, y, w, h);
        shot.color = side === 0 ? 1 : 0;
        shot.surprise = SURPRISES[Math.floor(player.slot / 2) % SURPRISES.length];
        const arrives = now + shot.duration + WATER_MS;
        if (player.firstWater === Infinity) player.firstWater = arrives;
        else if (player.secondWater === Infinity) {
            player.secondWater = Math.max(player.firstWater + 260, arrives);
            this.bloomAt = Math.max(player.secondWater, partner.secondWater);
            if (this.seeds[this.petals] === Infinity) this.seeds[this.petals] = this.bloomAt + 1640;
        }
        player.lastWater = arrives;

        if (partner.finger !== undefined && partner.finger !== id) {
            if (
                guiding(partner, now) &&
                Math.hypot(partner.lightX * w - x, partner.lightY * h - y) <
                    Math.max(56, pairSize(w, h))
            ) {
                player.starAt = now;
                partner.lightAt = now + 920;
            }
            // Один может заранее положить палец и дождаться второго.
            // Один и тот же удерживаемый палец повторно радугу не запускает.
            if (!partner.paired) {
                if (now - this.magicAt >= MAGIC_MS) {
                    this.company = this.magicAt === -Infinity ? 0 : (this.company + 1) % 3;
                    this.magicAt = now;
                }
                if (now - this.pairedAt >= 950) this.pairedAt = now;
                player.lightAt = partner.lightAt = now + 920;
                player.paired = partner.paired = true;
            }
        }

        if (this.sender === undefined || (this.sender !== side && now >= this.sentAt + TOSS_MS)) {
            this.send(side, now);
        } else if (this.sender !== side) {
            // Ранняя ловля тоже удаётся. Сначала мяч долетит до ладошки,
            // затем полетит обратно, не меняя направления посреди дуги.
            if (!this.returning) player.gloveAt = now;
            this.returning = true;
        }
        return shot;
    }

    private send(side: TSide, now: number) {
        this.sender = side;
        this.sentAt = now;
        this.returning = false;
    }

    move(id: number, x: number, y: number, w: number, h: number) {
        if (w <= 0 || h <= 0 || !Number.isFinite(x + y)) return;
        for (const p of this.players) {
            if (p.finger !== id) continue;
            // Свет от пальца указывает напарнику зеркальную точку.
            // Пересечение середины при ведении не передаёт управление.
            const inset = Math.min(0.13, Math.max(30, pairSize(w, h) * 0.319) / w);
            const left = p.side === 0 ? 0.5 + inset : inset;
            const right = p.side === 0 ? 1 - inset : 0.5 - inset;
            p.lightX = Math.min(right, Math.max(left, 1 - x / w));
            p.lightY = Math.max(0.09, Math.min(0.91, y / h));
        }
    }

    release(id: number) {
        for (const p of this.players) if (p.finger === id) forget(p);
    }

    cancel() {
        for (const p of this.players) forget(p);
    }

    update(now: number) {
        if (now >= this.game.deadline) {
            this.cancel();
            return;
        }
        if (now >= this.bloomAt + BLOOM_MS) {
            for (const p of this.players) p.firstWater = p.secondWater = Infinity;
            this.petals = (this.petals + 1) % 3;
            this.bloomAt = Infinity;
        }
        if (this.sender === undefined) return;
        const receiver = this.players[1 - this.sender];
        const arrival = this.sentAt + TOSS_MS;
        if (now < arrival) return;
        receiver.caughtAt = receiver.gloveAt = arrival;
        if (this.returning && now >= arrival + CATCH_MS)
            this.send(receiver.side, arrival + CATCH_MS);
    }

    position(now: number, w: number, h: number, reduced: boolean) {
        if (this.sender === undefined) return;
        const size = pairSize(w, h);
        const from = this.players[this.sender],
            to = this.players[1 - this.sender];
        const t = clamp((now - this.sentAt) / TOSS_MS);
        const x = ballX(from, w, size),
            y = ballY(from, h, size);
        const lift = reduced ? 0 : Math.min(y - h * 0.23, h * 0.25);
        this.ball.x = x + (ballX(to, w, size) - x) * t;
        this.ball.y = y + (ballY(to, h, size) - y) * t - 4 * lift * t * (1 - t);
        this.ball.progress = t;
        return this.ball;
    }
}
