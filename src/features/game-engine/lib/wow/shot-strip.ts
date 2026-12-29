import type { ArenaView } from './arena-view';
import type { TShotResult } from '../battle-round';
import type { Bullet } from '../bullet';
import type { Tank } from '../tank';
import { surface } from './pixel-art';
import type { TWorld } from '@/shared/model';

const W = 432;
const H = 360;
const frames = () => [surface(W, H), surface(W, H), surface(W, H)];

export type TShotStrip = {
    world?: TWorld;
    panels: readonly HTMLCanvasElement[];
    result: TShotResult;
    angle: number;
    power: number;
};

/** Один черновик и по одному лучшему выстрелу на сторону человека.
 * Без чтения пикселей и кодирования PNG в кадровом цикле. */
export class ShotStrip {
    constructor(
        private readonly view: ArenaView,
        duel = false,
        private readonly world?: TWorld,
    ) {
        if (duel) this.right = frames();
    }
    private draft = frames();
    private winner = frames();
    private right?: ReturnType<typeof frames>;
    private left = true;
    private shooter?: Tank;
    private launched = 0;
    private middle = 0;
    private time = 0;
    private frame = 0;
    private score = -Infinity;
    private rightScore = -Infinity;
    private result?: TShotResult;
    best?: TShotStrip;

    start(tank: Tank, now: number, ticks: number, left = true) {
        this.shooter = tank;
        this.left = left;
        this.middle = Math.max(2, Math.floor(ticks * 0.56));
        this.frame = 0;
        this.launched = now;
        this.result = undefined;
    }

    impact(result: TShotResult, now: number) {
        if (result.side !== 'player' && !this.right) return;
        this.result = result;
        this.time = now;
    }

    private expose(src: HTMLCanvasElement, tank: Tank, x: number, y: number, span: number) {
        const ctx = this.draft[this.frame++];
        const dpr = src.width / tank.innerWidth;
        const width = Math.min(
            src.width,
            (src.height * W) / H,
            dpr * span * this.view.scale * Math.max(0.82, tank.scale),
        );
        const height = (width * H) / W;
        const left = Math.max(
            0,
            Math.min(src.width - width, this.view.projectX(x) * dpr - width / 2),
        );
        const top = Math.max(
            0,
            Math.min(src.height - height, this.view.projectY(y) * dpr - height / 2),
        );
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(src, left, top, width, height, 0, 0, W, H);
    }

    capture(canvas: HTMLCanvasElement, now: number, bullet?: Bullet) {
        const tank = this.shooter;
        if (!tank) return;
        if (this.frame === 0 && (now - this.launched > 23 || this.result)) {
            this.expose(
                canvas,
                tank,
                tank.gunpointX + (this.left ? 17 : -17) * tank.scale,
                tank.gunpointY - 5,
                151,
            );
        }
        if (this.frame === 1 && bullet && (bullet.flightTicks >= this.middle || this.result)) {
            this.expose(
                canvas,
                tank,
                bullet.x + (this.left ? -19 : 19) * tank.scale,
                bullet.y,
                147,
            );
        }
        const result = this.result;
        if (!result || this.frame !== 2) return;
        // На добивании огонь набирает размер в замедлении. В комикс
        // попадают и пик пламени, и оторвавшаяся от корпуса башня.
        const knockout = this.left ? !result.hp.enemy : !result.hp.player;
        const peak = knockout && this.view.finale ? 445 : 128;
        if (now - this.time < peak && bullet) return;
        this.shooter = undefined;
        const grade =
            result.dealt -
            result.self +
            (result.dealt && result.bounces ? 14 : 0) +
            (knockout ? 50 : 0);
        if (grade < (this.left ? this.score : this.rightScore)) return;
        this.expose(
            canvas,
            tank,
            result.x + (result.targetX - result.x) * (result.dealt ? 0.2 : 0),
            result.y - 22 * tank.scale,
            214,
        );
        const panels = this.draft;
        if (!this.left && this.right) {
            this.rightScore = grade;
            this.draft = this.right;
            this.right = panels;
        } else {
            this.score = grade;
            this.draft = this.winner;
            this.winner = panels;
        }
        this.best = {
            world: this.world,
            panels: panels.map((ctx) => ctx.canvas),
            result,
            angle: tank.gunpointAngle,
            power: tank.power,
        };
    }
}
