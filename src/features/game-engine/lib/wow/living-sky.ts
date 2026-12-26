import { createSeededRandom } from '@/shared/lib/random';
import type { TArenaZone } from '../arena-insets';
import { buildStarField } from '../sky-celestial';
import type { TSceneLight } from '../scene-light';
import { halo, surface } from './pixel-art';
import { SKY, pineSprite } from './sky-layer';
import type { WindLayer } from './wind-layer';

function birdSprites(color: string) {
    return [-4, -2, 0, 2, 3].map((up) => {
        const ctx = surface(21, 12);
        ctx.fillStyle = color;
        ctx.fillRect(8, 5, 6, 2);
        ctx.fillRect(13, 4, 2, 2);
        ctx.fillRect(6, 6, 4, 1);
        for (let i = 0; i < 9; i++) {
            const y = 5 + Math.round((i * up) / 8 - Math.sin((Math.PI * i) / 8) * 2);
            const h = i < 5 ? 2 : 1;
            ctx.fillRect(10 - i, y, 1, h);
            ctx.fillRect(10 + i, y - 1, 1, h);
        }
        return ctx.canvas;
    });
}

const FLAP = [0, 1, 2, 3, 4, 3, 2, 1, 1, 1, 1, 1, 1, 1];

/** Дальние детали работают на часах оформления независимо от тиков хода. */
export class LivingSky {
    private readonly glimmer;
    private readonly pines;
    private readonly birds;
    private readonly period;
    private readonly phase;
    private readonly glow;
    private readonly mist;
    private readonly night;
    private readonly lightX;
    private readonly firefly = halo('#e9ff57');

    constructor(seed: number | string, light: TSceneLight) {
        const random = createSeededRandom(seed + '::living-sky');
        const palette = SKY[light.preset.id];
        this.phase = random() * 6.28;
        this.period = 12 + random() * 10;
        this.night = light.preset.id === 'night';
        this.lightX = light.celestial.xFrac;
        this.glow = halo(palette.glow);
        this.mist = halo(palette.cloud);
        this.glimmer = buildStarField(seed, 1260);
        this.birds = birdSprites(palette.pine);
        const pine = pineSprite(seed, palette.pine);
        const far = pineSprite(seed + '::far', palette.forest);
        this.pines = Array.from({ length: 30 }, (_, i) => {
            const edge = random() * 0.27;
            const x = i % 2 ? edge : 1 - edge;
            return {
                x,
                y: 0.84 + Math.sin(x * 12) * 0.06 - 0.29 * (1 - 2 * edge) ** 4,
                height: (0.14 + 0.26 * random()) * (1 - 2.35 * edge),
                sprite: i < 17 ? far : pine,
            };
        });
    }

    atmosphere(ctx: CanvasRenderingContext2D, width: number, zone: TArenaZone, wind: WindLayer) {
        const t = wind.seconds;
        const size = zone.height * 0.75;
        const x = width * this.lightX;
        const y = zone.top + zone.height * 0.42;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.045 + 0.023 * Math.sin(t * 0.32 + this.phase) + wind.pulse * 0.16;
        ctx.drawImage(this.glow, x - size, y - size * 0.65, 2 * size, size * 1.3);
        ctx.globalAlpha = 0.07 + 0.04 * Math.sin(t * 0.17);
        ctx.drawImage(this.mist, -width * 0.25, y - 0.23 * size, width * 1.5, 0.49 * size);
        if (this.night) {
            for (let i = 0; i < this.glimmer.length; i += wind.sparse ? 3 : 1) {
                const star = this.glimmer[i];
                const sx = Math.round(width * star.xFrac);
                const sy = Math.round(zone.top + zone.height * star.yFrac * 0.62);
                const flicker = 0.5 + 0.5 * Math.sin(2.1 * t * (0.8 + star.alpha) + i * 31);
                ctx.globalAlpha = star.alpha * flicker;
                ctx.fillStyle = '#d6ebff';
                ctx.fillRect(sx, sy, star.size, star.size);
                if (flicker > 0.76 && i % 6 === 0) {
                    ctx.globalAlpha = (flicker - 0.76) * 3;
                    ctx.fillRect(sx - 3, sy, 7, 1);
                    ctx.fillRect(sx, sy - 3, 1, 7);
                }
            }
        }
        ctx.restore();
    }

    horizon(
        ctx: CanvasRenderingContext2D,
        width: number,
        zone: TArenaZone,
        wind: WindLayer,
        shift: number,
    ) {
        const t = wind.seconds;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < this.pines.length; i += wind.sparse ? 2 : 1) {
            const p = this.pines[i];
            const x = p.x * width + shift;
            const y = zone.top + zone.height * p.y;
            const h = Math.round(p.height * Math.min(zone.height, width * 1.35));
            ctx.save();
            ctx.transform(1, 0, -0.07 * wind.sway(x), 1, x, y);
            ctx.drawImage(p.sprite, -h * 0.276, -h, h * 0.553, h);
            ctx.restore();
        }
        if (!this.night && t > 0) {
            const elapsed = t % this.period;
            const flight = elapsed / 8;
            if (flight < 1) {
                const x = (flight * 1.12 - 0.06) * width;
                const y =
                    zone.top +
                    zone.height * (0.22 + 0.035 * Math.sin(t + this.phase) + flight * 0.04);
                for (let i = 0; i < (wind.sparse ? 1 : 3); i++) {
                    const flap = FLAP[Math.floor((t * 12 + i * 4.2) % FLAP.length)];
                    const size = Math.min(27, width * 0.045) * (1 - 0.14 * i);
                    ctx.drawImage(
                        this.birds[flap],
                        Math.round(x - i * size * 1.45),
                        Math.round(y + (i % 2 ? 11 : -5) * i),
                        size,
                        size * 0.56,
                    );
                }
            }
        }
        ctx.restore();
    }

    fireflies(
        ctx: CanvasRenderingContext2D,
        height: number,
        heights: readonly number[],
        wind: WindLayer,
    ) {
        if (!this.night || !wind.seconds) return;
        const t = wind.seconds;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#deff66';
        for (let i = 0; i < (wind.sparse ? 5 : 17); i++) {
            const p = this.glimmer[i];
            const x = Math.round(p.xFrac * heights.length + 8 * Math.sin(1.3 * t + i));
            if (x < 0 || x >= heights.length) continue;
            const y = height - heights[x] - 14 - 78 * p.yFrac + Math.round(7 * Math.sin(t + i * 9));
            ctx.globalAlpha = 0.08 + 0.62 * (0.5 + Math.sin(t * 1.6 + i * 9) * 0.5);
            ctx.drawImage(this.firefly, x - 6, y - 6, 12, 12);
            ctx.fillRect(x, y, 2, 2);
        }
        ctx.restore();
    }
}
