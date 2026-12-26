import { createSeededRandom } from '@/shared/lib/random';
import type { TSceneLight } from '../scene-light';
import type { WindLayer } from './wind-layer';
import type { ShotEffects } from './shot-effects';
import type { TerrainLayer } from './terrain-layer';
import { surface } from './pixel-art';

const HERBS = {
    day: ['#244408', '#527616', '#a8cf23', '#d2f759'],
    sunset: ['#44250e', '#725222', '#b69b38', '#ffe187'],
    night: ['#142329', '#1d5451', '#52a37f', '#95d5bb'],
};
const HOT = ['#7e230b', '#e44805', '#ff9223', '#ffeb63'];

// Девять положений каждой кочки на пиксельной сетке. Различаются
// длина, фаза и отклонение отдельных травинок, не геометрия рельефа.
function tussock(seed: number, bend: number, colors: readonly string[], direction: number) {
    const random = createSeededRandom(seed);
    const ctx = surface(29, 15);
    for (let i = 0; i < 10; i++) {
        const base = 8 + Math.floor(random() * 12);
        const length = Math.floor(4 + random() * 10);
        const side = random() - 0.5;
        for (let y = 0; y < length; y++) {
            const rate = y / length;
            const x = base + Math.round(y * (side * 0.62 + bend * rate * 0.44));
            ctx.fillStyle = colors[y === length - 1 ? 3 : y < 3 ? 0 : y < length * 0.72 ? 1 : 2];
            ctx.fillRect(x, 14 - y, 1, 1);
            if (rate < 0.4) {
                ctx.fillStyle = colors[1];
                ctx.fillRect(x - direction, 14 - y, 1, 1);
            }
        }
    }
    return ctx.canvas;
}

function banks(light: TSceneLight, hot: boolean) {
    const colors = hot ? HOT : HERBS[light.preset.id];
    const side = Math.sign(light.direction.dx);
    return Array.from({ length: 36 }, (_, i) =>
        tussock(Math.floor(i / 9) + 72, ((i % 9) - 4) * 0.25, colors, side),
    );
}

export class Grass {
    private readonly blades;
    private readonly lit;
    private readonly patches;
    private layer?: CanvasRenderingContext2D;
    private stampAt = -Infinity;
    private revision = -1;
    private flash = -Infinity;
    private top = 0;
    private bottom = 0;

    constructor(seed: number | string, light: TSceneLight) {
        this.blades = banks(light, false);
        this.lit = banks(light, true);
        const random = createSeededRandom(seed + '::grass');
        this.patches = Array.from({ length: 264 }, (_, i) => ({
            x: (i + random()) / 264,
            size: 0.45 + random() * 0.7,
            style: Math.floor(random() * 4),
            lean: random() * 0.35 - 0.175,
        }));
    }

    draw(
        ctx: CanvasRenderingContext2D,
        heights: readonly number[],
        height: number,
        scale: number,
        terrain: TerrainLayer,
        wind: WindLayer,
        shots: ShotEffects,
        now: number,
    ) {
        const width = heights.length + 32;
        if (
            !this.layer ||
            this.layer.canvas.width !== width ||
            this.layer.canvas.height !== height
        ) {
            this.layer = surface(width, height);
            this.layer.translate(16, 0);
            this.revision = -1;
        }
        // Травинки привязаны к реальным столбцам. Движение грунта
        // и новый очаг сразу сбрасывают кеш, покачивание — по часам ветра.
        if (
            this.revision !== terrain.revision ||
            this.flash !== shots.lastFlash ||
            now - this.stampAt >= (wind.sparse ? 108 : 56)
        ) {
            this.revision = terrain.revision;
            this.flash = shots.lastFlash;
            this.stampAt = now;
            this.layer.clearRect(-16, this.top, width, this.bottom - this.top);
            this.top = height;
            this.bottom = 0;
            this.paint(this.layer, heights, height, scale, terrain, wind, shots, now);
        }
        const h = this.bottom - this.top;
        if (h > 0) ctx.drawImage(this.layer.canvas, 0, this.top, width, h, -16, this.top, width, h);
    }

    private paint(
        ctx: CanvasRenderingContext2D,
        heights: readonly number[],
        height: number,
        scale: number,
        terrain: TerrainLayer,
        wind: WindLayer,
        shots: ShotEffects,
        now: number,
    ) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const skip = (heights.length < 640 ? 3 : 1) * (wind.sparse ? 2 : 1);
        for (let j = 0; j < this.patches.length; j += skip) {
            const p = this.patches[j];
            const x = Math.floor(p.x * heights.length);
            if (terrain.scorched(x)) continue;
            const y = height - heights[x];
            const angle = Math.max(-1, Math.min(1, wind.sway(x) + p.lean));
            const index = p.style * 9 + Math.round((1 + angle) * 4);
            const size = Math.round(p.size * Math.max(6, scale * 8) * (1 + 0.13 * wind.pulse));
            const left = x - size;
            const top = y - size + 2;
            this.top = Math.min(this.top, top);
            this.bottom = Math.max(this.bottom, top + size);
            ctx.drawImage(this.blades[index], left, top, size * 2, size);
            const glare = shots.lightAt(x, y, now);
            if (glare <= 0) continue;
            ctx.globalAlpha = glare;
            ctx.drawImage(this.lit[index], left, top, size * 2, size);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }
}
