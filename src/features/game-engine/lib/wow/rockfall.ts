import { DAMAGE_PARTICLE_COLORS, type TParticle } from '../particle-pool';
import { ROCKS } from './hero-atlas';
import type { WindLayer } from './wind-layer';
import type { TOrdnance } from './worlds/t-world-art';

const LIMIT = 150;
const stones = () =>
    Array.from({ length: LIMIT }, () => ({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        phase: 0,
        size: 0,
        born: 0,
        active: false,
        still: false,
        placed: 0,
    }));

/** Берём начальные условия одного залпа из общего пула. Дальше камни
 * отскакивают и оседают независимо от боевых частиц и передачи хода.
 * Самые старые места на земле переиспользуются следующими залпами. */
export class Rockfall {
    constructor(private readonly material?: TOrdnance) {}
    private readonly rocks = stones();
    private cursor = 0;
    private previous = 0;

    launch(particles: readonly TParticle[], now: number, scale: number) {
        const velocity = Math.max(0.75, scale * 1.64);
        for (const p of particles) {
            if (!p.active || p.life !== p.maxLife || DAMAGE_PARTICLE_COLORS.includes(p.color))
                continue;
            const rock = this.rocks[this.cursor];
            this.cursor = (this.cursor + 1) % LIMIT;
            rock.active = true;
            rock.still = false;
            rock.phase = 0;
            rock.born = now;
            rock.x = p.x;
            rock.y = p.y;
            rock.size = Math.max(3, p.size * Math.max(0.7, scale) * 2.45);
            rock.vx = 60 * velocity * p.vx;
            rock.vy = 60 * velocity * p.vy;
            rock.gravity = 3600 * p.gravity * velocity * (this.material?.gravity ?? 1);
        }
    }

    resize(sx: number, sy: number) {
        for (const rock of this.rocks) {
            rock.x *= sx;
            rock.y *= sy;
            rock.size *= Math.min(sx, sy);
            rock.placed = -1;
        }
    }

    advance(now: number, height: number, heights: readonly number[], wind: WindLayer) {
        const dt = Math.min(0.052, Math.max(0, (now - this.previous) / 1000));
        this.previous = now;
        for (const p of this.rocks) {
            if (!p.active) continue;
            const column = Math.floor(p.x);
            if (p.still && p.placed === heights[column]) continue;
            if (p.born === now) continue;
            const age = now - p.born;
            p.still = false;
            p.vy += p.gravity * dt;
            p.vx += wind.sway(p.x) * dt * 23;
            p.y += p.vy * dt;
            p.x += p.vx * dt;
            p.phase += p.vx * dt * 0.045;
            const i = Math.floor(p.x);
            if (i < 0 || i >= heights.length) {
                p.active = false;
                continue;
            }
            const edge = height - heights[i] - p.size * 0.24;
            if (p.y < edge || p.vy < 0) continue;
            p.y = edge;
            const tilt = Math.min(
                1,
                Math.max(
                    -1,
                    (heights[Math.max(0, i - 3)] - heights[Math.min(heights.length - 1, i + 3)]) /
                        6,
                ),
            );
            p.vx = p.vx * 0.74 + tilt * 14;
            p.vy = p.vy > 52 ? p.vy * -0.36 : 0;
            if (age > 2700 || (Math.abs(p.vx) < 14 && !p.vy)) {
                p.placed = heights[i];
                p.still = true;
                p.vx = p.vy = 0;
            }
        }
    }

    draw(ctx: CanvasRenderingContext2D, parts: HTMLImageElement, now: number, front: boolean) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        for (let i = 0; i < LIMIT; i++) {
            const p = this.rocks[i];
            if (!p.active || (i % 4 === 0 && !p.still) !== front) continue;
            const age = now - p.born;
            const w = p.size * (p.still ? 0.65 : 1);
            const [sx, sy, sw, sh] = ROCKS[i % ROCKS.length];
            ctx.save();
            ctx.globalAlpha = Math.min(1, age / 90) * (p.still ? 0.82 : 1);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.phase);
            if (this.material) {
                const shards = this.material.shards;
                ctx.drawImage(shards[i % shards.length], -w / 2, -w / 2, w, w);
            } else ctx.drawImage(parts, sx, sy, sw, sh, -w / 2, -w / 2, w, w);
            ctx.restore();
        }
        ctx.restore();
    }
}
