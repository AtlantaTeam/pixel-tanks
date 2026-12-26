import { createSeededRandom, type TSeededRandom } from '@/shared/lib/random';
import type { TArenaZone } from '../arena-insets';
import { computeWorldScale } from '../world-scale';
import type { TSkyPresetId } from '../sky-preset';
import { computeSceneLight, type TSceneLight } from '../scene-light';
import { surface } from './pixel-art';

export const SKY = {
    day: {
        zenith: '#000602',
        upper: '#001908',
        mist: '#00511c',
        horizon: '#02aa35',
        cloud: '#1c9140',
        glow: '#16f05b',
        far: '#012d18',
        face: '#054d29',
        near: '#001c17',
        rim: '#003922',
        forest: '#01110e',
        pine: '#000809',
    },
    sunset: {
        zenith: '#100921',
        upper: '#36173d',
        mist: '#a13447',
        horizon: '#ff9133',
        cloud: '#ee7657',
        glow: '#ffc349',
        far: '#632445',
        face: '#9f3850',
        near: '#301437',
        rim: '#502040',
        forest: '#1e0f2c',
        pine: '#0d0817',
    },
    night: {
        zenith: '#03041b',
        upper: '#0c153a',
        mist: '#143279',
        horizon: '#3680ae',
        cloud: '#616dc2',
        glow: '#739cff',
        far: '#152659',
        face: '#1e4076',
        near: '#0a1336',
        rim: '#13264c',
        forest: '#080e23',
        pine: '#040715',
    },
};
type TPalette = (typeof SKY)[TSkyPresetId];

function light(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color + 'c0');
    grad.addColorStop(0.32, color + '45');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function atmosphere(
    ctx: CanvasRenderingContext2D,
    palette: TPalette,
    scene: TSceneLight,
    random: TSeededRandom,
    w: number,
    top: number,
    field: number,
) {
    const grad = ctx.createLinearGradient(0, top - field * 0.14, 0, top + field * 0.53);
    grad.addColorStop(0, palette.zenith);
    grad.addColorStop(0.4, palette.upper);
    grad.addColorStop(0.75, palette.mist);
    grad.addColorStop(1, palette.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, ctx.canvas.height);
    const { celestial, preset } = scene;
    const night = preset.id === 'night';
    const sunset = preset.id === 'sunset';
    const center = 16 + (w - 32) * celestial.xFrac;
    const altitude = night ? 0.145 : sunset ? 0.25 : 0.205;
    const y = top + field * (altitude + (celestial.yFrac - 0.26) * 0.55);
    const unit = Math.max(1, Math.round(computeWorldScale(w) * 1.4));
    for (let i = 0; i < Math.floor(w * (night ? 0.2 : 0.046)); i++) {
        const sx = Math.floor(random() * w),
            sy = Math.floor(top + random() * field * 0.41);
        ctx.globalAlpha = (0.15 + 0.68 * random()) * (night ? 1 : 0.32);
        ctx.fillStyle = night ? '#e4faff' : palette.glow;
        ctx.fillRect(sx, sy, unit, unit);
        if (night && i % 21 === 0) {
            ctx.globalAlpha *= 0.66;
            ctx.fillRect(sx - unit * 2, sy, unit * 5, unit);
            ctx.fillRect(sx, sy - unit * 2, unit, unit * 5);
        }
    }
    ctx.globalAlpha = 1;
    light(ctx, center, top + field * (night ? 0.28 : 0.43), field * 0.48, palette.glow);
    const radius = Math.max(
        2,
        Math.min(w - 32, field) * celestial.radiusFrac * (night || sunset ? 1.08 : 0.91),
    );
    // Тёплый диск за влажной дымкой, без белых спиц на изумрудном небе.
    light(
        ctx,
        center,
        y,
        radius * (night ? 3.9 : 4.2),
        night || sunset ? preset.celestial.glow : '#9bf841',
    );
    if (!night) {
        light(ctx, center, y, radius * 1.72, sunset ? '#ffbd20' : '#dcff4e');
        ctx.fillStyle = sunset ? '#ffde8a' : '#d6ff86';
        for (let i = 0; i < 7; i++) {
            const span = (0.7 + 0.35 * Math.cos(i * 3.5 + celestial.rotation)) * radius;
            ctx.globalAlpha = 0.05 + (i % 3) * 0.022;
            ctx.fillRect(
                Math.round(center - span * 2.45),
                Math.round(y + (i - 3) * radius * 0.37),
                Math.round(span * 5),
                unit,
            );
        }
        ctx.globalAlpha = 1;
    }
    const disc = surface(48, 48);
    for (let i = -23; i <= 23; i++) {
        const half = Math.floor(Math.sqrt(23 * 23 - i * i));
        if (!night && i > 0 && (i % 5 === 0 || (i > 12 && i % 5 === 1))) continue;
        const cut =
            night && Math.abs(i + 7) < 21
                ? Math.max(0, half - 10 + Math.round(Math.sqrt(21 ** 2 - (i + 7) ** 2)))
                : 0;
        disc.fillStyle = night
            ? preset.celestial.core
            : sunset
              ? i > 8
                  ? '#ff9c4d'
                  : '#ffce65'
              : i > 8
                ? '#bce955'
                : i < -7
                  ? '#f5ffaf'
                  : '#dbfc7d';
        disc.fillRect(24 - half, 23 + i, Math.max(0, half * 2 - cut), 1);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(disc.canvas, center - radius, y - radius, radius * 2, radius * 2);
}

// Две грани, ломаное ребро и полоса встречного света на каждом хребте.
// Вся геометрия рисуется на целочисленной сетке до увеличения слоя.
function peaks(
    ctx: CanvasRenderingContext2D,
    random: TSeededRandom,
    top: number,
    field: number,
    shade: string,
    lit: string,
    front: boolean,
    scene: TSceneLight,
) {
    const w = ctx.canvas.width;
    const span = Math.min(field * (front ? 0.54 : 0.3), w * (front ? 0.39 : 0.25));
    const h = ctx.canvas.height;
    const end = top + field * 0.83;
    const fill = ctx.createLinearGradient(0, top + field * 0.33, 0, end);
    fill.addColorStop(0, shade);
    fill.addColorStop(1, lit);
    // Дальняя вершина не обрывает освещённую грань более высокой соседней.
    const ridgeline = new Float32Array(w).fill(end);
    const step = span * (front ? 0.86 : 0.8);
    let center = front ? span * 0.23 : 0;
    while (center < w + span) {
        const edge = Math.min(1, Math.abs(center / w - 0.5) * 2);
        const y0 = top + field * ((front ? 0.447 : 0.358) + random() * 0.096 - edge ** 4 * 0.103);
        const lean = random() * 0.48 - 0.24;
        const rise = Math.min(span * 0.39, field * (0.16 + 0.045 * random()));
        const face = center > w * scene.celestial.xFrac ? -1 : 1;
        const left = Math.round(center - span * 0.78),
            right = Math.round(center + span * 0.78);
        for (let x = left; x < right; x++) {
            const dx = (x - center) / span;
            const dist = Math.abs(dx) * 2;
            const slope = rise * (1 + Math.sign(dx) * lean);
            const y = Math.floor(y0 + dist * slope);
            if (x < 0 || x >= w || y >= ridgeline[x]) continue;
            ridgeline[x] = y;
            ctx.fillStyle = fill;
            ctx.fillRect(x, y, 1, h - y);
            const longFace = dx * face > 0;
            const start = y + Math.floor((longFace ? 0.06 : 0.23) * rise * dist);
            const depth = Math.floor((longFace ? 0.3 : 0.12) * rise * dist);
            ctx.fillStyle = lit;
            ctx.globalAlpha = longFace ? 0.9 : 0.48;
            ctx.fillRect(x, start, 1, depth);
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = shade;
            ctx.fillRect(x, start + depth, 1, Math.floor(0.37 * rise * dist));
            ctx.fillStyle = lit;
            ctx.globalAlpha = 0.37;
            ctx.fillRect(
                x,
                start + depth + Math.floor(rise * (dist * 0.12 + 0.33)),
                1,
                Math.ceil(rise * (longFace ? 0.15 : 0.09)),
            );
            if (longFace && !front) {
                ctx.fillStyle = scene.edgeColor;
                ctx.globalAlpha = 0.2;
                ctx.fillRect(x, y, 1, 1);
            }
            ctx.globalAlpha = 1;
        }
        center += step * (0.88 + 0.24 * random());
    }
}

function tree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    h: number,
    random: TSeededRandom,
) {
    ctx.fillRect(x, y - h, 1, h);
    for (let j = 2; j < h; j++) {
        const tier = ((j / h) * 4) % 1;
        const half = Math.floor(
            (j * 0.26 + 0.026 * h) * (0.38 + 0.88 * tier) * (0.85 + 0.36 * random()),
        );
        ctx.fillRect(x - half, y - h + j, half * 2 + 1, 1);
    }
}

function treeline(
    ctx: CanvasRenderingContext2D,
    random: TSeededRandom,
    p: TPalette,
    top: number,
    field: number,
) {
    const w = ctx.canvas.width;
    for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer ? p.pine : p.forest;
        for (let x = 0; x < w; x++) {
            const edge = Math.abs(x / w - 0.5) * 2;
            const y =
                top +
                Math.floor(
                    (0.8 +
                        0.06 * Math.sin((x / w) * 12 + layer * 2) -
                        0.29 * edge ** 4 +
                        layer * 0.05) *
                        field,
                );
            ctx.fillRect(x, y, 1, ctx.canvas.height - y);
            if (random() < 0.135) {
                const h = Math.round(
                    (0.021 + random() * 0.049 + 0.125 * edge ** 6 * random()) * field,
                );
                tree(ctx, x, y + 1, h, random);
            }
            if (layer && edge > 0.74 && x % Math.max(4, Math.round(w * 0.023)) === 2) {
                const h = field * (0.09 + 0.62 * (edge - 0.74)) * (0.8 + 0.4 * random());
                tree(ctx, x, y + 1, Math.round(h), random);
            }
        }
    }
}

export type TSkyPlanes = { near?: HTMLCanvasElement; trees?: HTMLCanvasElement };

export function pineSprite(seed: number | string, color: string) {
    const pine = surface(52, 94);
    pine.fillStyle = color;
    tree(pine, 25, 94, 93, createSeededRandom(seed + '::pine'));
    return pine.canvas;
}

/** Полоса шире экрана на амплитуду тряски. При любой высоте под горами
 * продолжается лес, поэтому в глубокой воронке не открывается шов. */
export function makeSky(
    seed: number | string,
    width: number,
    height: number,
    zone: TArenaZone,
    scene = computeSceneLight(seed),
    planes?: TSkyPlanes,
) {
    const id = scene.preset.id;
    const palette = SKY[id];
    const random = createSeededRandom(seed + '::wow-sky');
    const w = width + 32,
        h = height + 32;
    const sky = surface(w, h);
    const field = Math.max(1, zone.height);
    const top = zone.top + 16;
    atmosphere(sky, palette, scene, random, w, top, field);
    const pixel = Math.max(2, Math.round(computeWorldScale(width) * 1.65));
    const layer = surface(Math.ceil(w / pixel), Math.ceil(h / pixel));
    peaks(layer, random, top / pixel, field / pixel, palette.far, palette.face, false, scene);
    sky.imageSmoothingEnabled = false;
    sky.drawImage(layer.canvas, 0, 0, w, h);
    const near = surface(layer.canvas.width, layer.canvas.height);
    peaks(near, random, top / pixel, field / pixel, palette.near, palette.rim, true, scene);
    const trees = surface(Math.ceil(w / 2), Math.ceil(h / 2));
    treeline(trees, random, palette, top / 2, field / 2);
    if (planes) {
        planes.near = near.canvas;
        planes.trees = trees.canvas;
    } else {
        sky.drawImage(near.canvas, 0, 0, w, h);
        sky.drawImage(trees.canvas, 0, 0, w, h);
    }
    sky.fillStyle = '#0000000e';
    for (let y = 0; y < h; y += Math.max(3, pixel)) sky.fillRect(0, y, w, 1);
    return sky.canvas;
}
