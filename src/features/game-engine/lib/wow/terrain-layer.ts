import { computeWorldScale } from '../world-scale';
import type { Ground } from '../ground';
import type { TSkyPresetId } from '../sky-preset';
import { HERO_ATLAS } from './hero-atlas';
import { surface } from './pixel-art';

const PAD = 16;
const STRIP_WIDTH = HERO_ATLAS.turf[2];
const ROCKS_TOP = HERO_ATLAS.stones[1] - HERO_ATLAS.turf[1];
const ROOTS_DEPTH = HERO_ATLAS.turf[3];

type TRelief = Readonly<Pick<Ground, 'heights' | 'fallingFrom' | 'fallingTo'>>;

/** При ресайзе старая выемка остаётся выемкой, даже если движок пересчитал
 * абсолютную высоту всех колонок. Новых следов от самого ресайза не возникает. */
export function resizeScars(old: Uint16Array, width: number) {
    const next = new Uint16Array(width);
    if (old.length) {
        const step = (old.length - 1) / Math.max(1, width - 1);
        for (let i = 0; i < width; i++) next[i] = old[Math.round(i * step)];
    }
    return next;
}

/** Альфа дернины уже содержит разную длину корней. Второй, бесшовный
 * образец породы остаётся на месте, когда по нему осыпается верхний слой. */
export class TerrainLayer {
    private readonly pixels: Uint8ClampedArray;
    private readonly red: number;
    private readonly green: number;
    private readonly blue: number;
    private readonly phase: number;
    private layer?: CanvasRenderingContext2D;
    private image?: ImageData;
    private last = new Int32Array(0);
    private scars = new Uint16Array(0);
    private zoom = 1;

    constructor(sheet: HTMLImageElement, preset: TSkyPresetId, phase: number) {
        const source = surface(STRIP_WIDTH, 128);
        source.drawImage(sheet, 0, HERO_ATLAS.turf[1], STRIP_WIDTH, 128, 0, 0, STRIP_WIDTH, 128);
        this.pixels = source.getImageData(0, 0, STRIP_WIDTH, 128).data;
        this.red = preset === 'night' ? 0.69 : preset === 'sunset' ? 1.16 : 1;
        this.green = preset === 'night' ? 0.76 : preset === 'sunset' ? 0.84 : 1;
        this.blue = preset === 'night' ? 1.52 : 1;
        this.phase = phase;
    }

    draw(ctx: CanvasRenderingContext2D, width: number, height: number, ground: TRelief) {
        const { heights, fallingFrom, fallingTo } = ground;
        let from = fallingFrom,
            to = fallingTo;
        if (
            !this.layer ||
            this.last.length !== width ||
            this.layer.canvas.height !== height + PAD
        ) {
            this.zoom = Math.max(0.36, computeWorldScale(width) * 0.432);
            this.layer = surface(width + 2 * PAD, height + PAD);
            this.image = this.layer.createImageData(width + 2 * PAD, height + PAD);
            this.last = Int32Array.from(heights);
            this.scars = resizeScars(this.scars, width);
            from = 0;
            to = width - 1;
        } else if (from >= 0) {
            // Осадка может ещё числиться активной, хотя нижняя граница
            // уже достигнута. Переносим только реально опустившуюся полосу.
            from = -1;
            to = -1;
            for (let x = fallingFrom; x <= fallingTo; x++) {
                if (this.last[x] === heights[x]) continue;
                if (from < 0) from = x;
                to = x;
                this.scars[x] += Math.max(0, this.last[x] - heights[x]);
                this.last[x] = heights[x];
            }
        }
        if (from >= 0 && this.image) {
            const start = from <= 5 ? -PAD : from - 5;
            const end = to >= width - 6 ? width + PAD - 1 : to + 5;
            for (let x = start; x <= end; x++) this.column(this.image, x, width, height);
            this.layer.putImageData(
                this.image,
                0,
                0,
                start + PAD,
                0,
                end - start + 1,
                height + PAD,
            );
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.layer.canvas, -PAD, 0);
    }

    private column(image: ImageData, x: number, width: number, height: number) {
        const col = Math.max(0, Math.min(width - 1, x));
        const z = this.zoom;
        const unit = Math.max(1, Math.round(3 * z));
        const depth = this.scars[col];
        const surfaceY = height - this.last[col];
        const top = Math.max(0, Math.round(surfaceY / unit) * unit - 1);
        const u = Math.floor((x + PAD) / z) + this.phase;
        const strip = u % STRIP_WIDTH;
        const slope =
            (this.last[Math.min(width - 1, col + 4)] - this.last[Math.max(0, col - 4)]) / 8;
        const light = 1 - 0.18 * Math.min(1, Math.abs(slope)) + 0.065 * Math.min(1, slope);
        const strength = Math.min(1, depth / (6 * z));
        const data = image.data;
        const src = this.pixels;
        const stride = image.width * 4;
        let j = (x + PAD) * 4;
        for (let y = 0; y < top; y++, j += stride) data[j + 3] = 0;
        for (let y = top; y < image.height; y++, j += stride) {
            const d = (y - top) / z;
            const v = Math.floor(y / z);
            const rock = u & 255;
            const k = ((ROCKS_TOP + (v & 63)) * STRIP_WIDTH + rock) * 4;
            const m = (Math.floor(d) * STRIP_WIDTH + strip) * 4;
            const grass = d < ROOTS_DEPTH ? ((1 - strength) * src[m + 3]) / 255 : 0;
            const fade = Math.max(0.042, 1 - d / 251);
            const shade = 1 - strength * Math.max(0, 0.82 - d / 112);
            const earth = light * fade * fade * shade * (1 - grass) * 0.91;
            const rim = strength * Math.max(0, 1 - d / 17) * (0.35 + src[k] / 149);
            const red = src[k] * earth + (grass ? src[m] * grass * light * 0.82 : 0) + rim * 189;
            const green =
                src[k + 1] * earth + (grass ? src[m + 1] * grass * light * 0.83 : 0) + rim * 69;
            const blue = src[k + 2] * earth + (grass ? src[m + 2] * grass : 0) + rim * 10;
            data[j] = 5 + red * this.red;
            data[j + 1] = 3 + green * this.green;
            data[j + 2] = 6 + blue * this.blue;
            data[j + 3] = 255;
        }
    }
}
