import { computeWorldScale } from '../world-scale';
import type { Ground } from '../ground';
import { hexToRgb, type TRgb, type TSceneLight } from '../scene-light';
import { precipGroundTint, type TPrecipPreset } from '../precipitation';
import { weatherModifierFor } from '../weather-modifiers';
import { HERO_ATLAS } from './hero-atlas';
import { surface } from './pixel-art';
import type { TBackdrop } from './worlds/t-world-art';

const PAD = 16;
const STRIP_WIDTH = HERO_ATLAS.turf[2];
const ROCKS_TOP = HERO_ATLAS.stones[1] - HERO_ATLAS.turf[1];
const ROOTS_DEPTH = HERO_ATLAS.turf[3];

type TRelief = Readonly<Pick<Ground, 'heights' | 'fallingFrom' | 'fallingTo' | 'darkenCraters'>>;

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
    private material?: TBackdrop;

    setMaterial(stage: TBackdrop) {
        this.material = stage;
        this.layer = undefined;
    }

    revision = 0;
    private high = 0;
    private readonly pixels: Uint8ClampedArray;
    private readonly edge: TRgb;
    private readonly tint: TRgb;
    private readonly opacity: number;
    private readonly wet: boolean;
    private readonly phase: number;
    private layer?: CanvasRenderingContext2D;
    private image?: ImageData;
    private last = new Int32Array(0);
    private scars = new Uint16Array(0);
    private zoom = 1;
    private nightEdge = 0;
    private pendingFrom = -1;
    private pendingTo = -1;

    constructor(
        sheet: HTMLImageElement,
        private readonly scene: TSceneLight,
        phase: number,
        weather?: TPrecipPreset,
        reduced = false,
    ) {
        const source = surface(STRIP_WIDTH, 128);
        source.drawImage(sheet, 0, HERO_ATLAS.turf[1], STRIP_WIDTH, 128, 0, 0, STRIP_WIDTH, 128);
        this.pixels = source.getImageData(0, 0, STRIP_WIDTH, 128).data;
        this.edge = hexToRgb(scene.edgeColor);
        this.wet = weatherModifierFor(weather?.id).craterDarkenAlpha > 0;
        // Сворачиваем слои тонировки один раз. В глубине их интенсивность
        // падает вместе с освещением породы, чтобы тени не стали плоскими.
        const tint: [number, number, number] = [0, 0, 0];
        let opacity = 0;
        for (const layer of [...scene.groundTint, ...precipGroundTint(weather, reduced)]) {
            const color = hexToRgb(layer.color);
            for (let i = 0; i < 3; i++) tint[i] += (color[i] - tint[i]) * layer.alpha;
            opacity += (1 - opacity) * layer.alpha;
        }
        this.tint = tint;
        this.opacity = opacity;
        this.phase = phase;
    }

    /** Несколько тактов осыпания могут прийтись на один кадр. Не теряем
     * столбцы, успевшие остановиться на промежуточном такте. */
    includeFall({ fallingFrom, fallingTo }: TRelief) {
        if (fallingFrom < 0) return;
        this.pendingFrom =
            this.pendingFrom < 0 ? fallingFrom : Math.min(this.pendingFrom, fallingFrom);
        this.pendingTo = Math.max(this.pendingTo, fallingTo);
    }

    draw(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        ground: TRelief,
        nightEdge = 0,
    ) {
        this.includeFall(ground);
        const { heights } = ground;
        const fallingFrom = this.pendingFrom;
        const fallingTo = this.pendingTo;
        this.pendingFrom = this.pendingTo = -1;
        let from = fallingFrom,
            to = fallingTo;
        if (
            !this.layer ||
            this.last.length !== width ||
            this.layer.canvas.height !== height + PAD
        ) {
            this.high = height;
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
            // Под дождём меняется и край выемки, даже если крайний столбец
            // не осел. Переносим полную затронутую полосу перед затемнением.
            if (!this.wet || this.material) {
                from = -1;
                to = -1;
            }
            for (let x = fallingFrom; x <= fallingTo; x++) {
                if (this.last[x] === heights[x]) continue;
                if (from < 0) from = x;
                to = Math.max(to, x);
                this.scars[x] += Math.max(0, this.last[x] - heights[x]);
                this.last[x] = heights[x];
            }
        }
        if (this.nightEdge !== nightEdge) {
            this.nightEdge = nightEdge;
            from = 0;
            to = width - 1;
        }
        if (from >= 0 && this.image) {
            this.revision++;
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
            if (this.wet && !this.material) {
                // На чистом растре обновлённой полосы применяем точно ту же
                // маску дождя, что на песке, без накопления альфы в соседях.
                this.layer.save();
                this.layer.translate(PAD, 0);
                this.layer.beginPath();
                this.layer.rect(start, 0, end - start + 1, height);
                this.layer.clip();
                ground.darkenCraters(this.layer);
                this.layer.restore();
            }
        }
        ctx.imageSmoothingEnabled = false;
        // Верх целиком прозрачный. Не масштабируем его до размера экрана.
        const w = width + PAD * 2;
        const h = height + PAD - this.high;
        ctx.drawImage(this.layer.canvas, 0, this.high, w, h, -PAD, this.high, w, h);
    }

    scorched(x: number) {
        return this.scars[x] > 0;
    }

    private column(image: ImageData, x: number, width: number, height: number) {
        const col = Math.max(0, Math.min(width - 1, x));
        const z = this.zoom;
        const unit = Math.max(1, Math.round(3 * z));
        const depth = this.scars[col];
        const surfaceY = height - this.last[col];
        const top = Math.max(0, Math.round(surfaceY / unit) * unit - 1);
        this.high = Math.min(this.high, top);
        const u = Math.floor((x + PAD) / z) + this.phase;
        const strip = u % STRIP_WIDTH;
        const slope =
            (this.last[Math.min(width - 1, col + 4)] - this.last[Math.max(0, col - 4)]) / 8;
        if (this.material) {
            // Старая верхняя граница исчезает только внутри полосы осыпания.
            const stride = image.width * 4;
            let offset = (x + PAD) * 4;
            for (let y = 0; y < top; y++, offset += stride) image.data[offset + 3] = 0;
            this.material.column(image, x, offset, top, depth, slope);
            return;
        }
        const incidence = Math.max(-1, Math.min(1, slope * this.scene.direction.dx));
        const light = 1 - 0.18 * Math.min(1, Math.abs(slope)) + 0.09 * incidence;
        const crest = 0.21 + this.nightEdge * 0.62 + 0.16 * incidence;
        const strength = Math.min(1, depth / (6 * z));
        // Ломаные слои породы привязаны к миру. Воронка обнажает прежнюю
        // жилу, а не сдвигает вслед за собой всю текстуру.
        const cell = Math.floor(u / 9);
        const fold = Math.floor(
            12 * Math.sin(cell * 0.13) + 32 * Math.sin(cell * 0.037) + 6 * Math.sin(cell * 0.71),
        );
        const data = image.data;
        const src = this.pixels;
        const stride = image.width * 4;
        let j = (x + PAD) * 4;
        for (let y = 0; y < top; y++, j += stride) data[j + 3] = 0;
        for (let y = top; y < image.height; y++, j += stride) {
            const d = (y - top) / z;
            const v = Math.floor(y / z);
            const band = Math.max(0, v + fold);
            const seam = band % 149;
            const rock = (u + Math.floor(band / 149) * 73) & 255;
            const k = ((ROCKS_TOP + ((v + (fold >> 2)) & 63)) * STRIP_WIDTH + rock) * 4;
            const m = (Math.floor(d) * STRIP_WIDTH + strip) * 4;
            const grass = d < ROOTS_DEPTH ? ((1 - strength) * src[m + 3]) / 255 : 0;
            const fade = Math.max(0.04, 1 - d / 281);
            const underground = Math.min(1, Math.max(0, (d - 48) / 118));
            const plate = Math.max(0, 1 - seam / 85);
            const deep = underground * (0.078 + plate * 0.13);
            const vein = seam < 13 && src[k] > 86 ? (1 - seam / 13) * underground : 0;
            const shade = 1 - strength * Math.max(0, 0.82 - d / 112);
            const earth = light * (fade * fade + deep) * shade * (1 - grass) * 0.91;
            const rim = strength * Math.max(0, 1 - d / 17) * (0.35 + src[k] / 149);
            const red = src[k] * earth + (grass ? src[m] * grass * light * 0.82 : 0) + rim * 189;
            const green =
                src[k + 1] * earth + (grass ? src[m + 1] * grass * light * 0.83 : 0) + rim * 69;
            const blue = src[k + 2] * earth + (grass ? src[m + 2] * grass : 0) + rim * 10;
            const edge = y === top ? crest : 0;
            const tone = fade * fade;
            const base = (1 - tone * this.opacity) * (1 - edge);
            data[j] =
                5 +
                red * base +
                this.tint[0] * tone +
                this.edge[0] * edge +
                underground * 2 +
                vein * 29;
            data[j + 1] =
                3 +
                green * base +
                this.tint[1] * tone +
                this.edge[1] * edge +
                underground * 4 +
                vein * 16;
            data[j + 2] =
                6 +
                blue * base +
                this.tint[2] * tone +
                this.edge[2] * edge +
                underground * 8 +
                vein * 6;
            data[j + 3] = 255;
        }
    }
}
