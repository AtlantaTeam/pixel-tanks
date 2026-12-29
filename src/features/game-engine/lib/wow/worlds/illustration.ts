import { createSeededRandom } from '@/shared/lib/random';
import { surface } from '../pixel-art';

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const TAU = Math.PI * 2;
type TContext = CanvasRenderingContext2D;

export function ramp(ctx: TContext, top: number, bottom: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
    return g;
}

/** Детали рисуются в своей небольшой сетке один раз. После растеризации —
 * ступенчатые блики и чёткий край, в том числе у наклонных пластин. */
export function plate(
    ctx: TContext,
    path: string,
    fill: string | CanvasGradient,
    stroke = '#090816',
    width = 2,
) {
    const p = new Path2D(path);
    ctx.fillStyle = fill;
    ctx.fill(p);
    if (width > 0) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = width;
        ctx.strokeStyle = stroke;
        ctx.stroke(p);
    }
}

export function pixels(ctx: TContext, seed: string, grain = 9) {
    const random = createSeededRandom(seed);
    const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        data[i + 3] = data[i + 3] > 112 ? 255 : 0;
        const light = (random() - 0.5) * grain;
        for (let c = 0; c < 3; c++) data[i + c] = Math.round((data[i + c] + light) / 7) * 7;
    }
    ctx.putImageData(image, 0, 0);
    return ctx.canvas;
}

export function litCopy(sprite: HTMLCanvasElement, color: string) {
    const layer = surface(sprite.width, sprite.height);
    layer.drawImage(sprite, 0, 0);
    layer.globalCompositeOperation = 'source-atop';
    layer.fillStyle = ramp(layer, 0, sprite.height, '#fffbd9', color, color + '69');
    layer.fillRect(0, 0, sprite.width, sprite.height);
    return layer.canvas;
}

export function ellipse(
    ctx: TContext,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string | CanvasGradient,
) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, TAU);
    ctx.fill();
}

/** Поле гладкого шума. Сетка данных используется только для выпечки
 * задника и текстур. У неё свой поток, не связанный со случайностью боя. */
export function noiseMap(seed: string) {
    const random = createSeededRandom(seed);
    const grid = Float32Array.from({ length: 256 * 256 }, random);
    return (x: number, y: number) => {
        const ix = Math.floor(x),
            iy = Math.floor(y);
        const j = (iy & 255) << 8;
        const k = ((iy + 1) & 255) << 8;
        let u = x - ix,
            v = y - iy;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        const a = ix & 255,
            b = (ix + 1) & 255;
        return (
            (grid[j + a] * (1 - u) + grid[j + b] * u) * (1 - v) +
            (grid[k + a] * (1 - u) + grid[k + b] * u) * v
        );
    };
}

export function sparkle(ctx: TContext, x: number, y: number, size: number, tint: string) {
    ctx.fillStyle = tint;
    ctx.fillRect(x - size, y, 2 * size + 1, 1);
    ctx.fillRect(x, y - size, 1, 2 * size + 1);
    ctx.fillStyle = '#fffeec';
    ctx.fillRect(x - 1, y - 1, 3, 3);
}
