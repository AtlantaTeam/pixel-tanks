import { createSeededRandom } from '@/shared/lib/random';
import { surface, halo, stamp } from '../../pixel-art';
import type { TStage, TBackdrop } from '../t-world-art';
import { clamp, ramp } from '../illustration';

// Панели фасада в координатах здания. При осыпании крыша проваливается
// до нового этажа, а комнаты и пожарные лестницы остаются на месте.
function facade(seed: string, day: boolean) {
    const c = surface(512, 256);
    const rand = createSeededRandom(seed + '::flats');
    const lights = ['#ffc174', '#ff6ba6', '#96cdff', '#2cddff', '#fa9b58', '#bc84ff'];
    for (let i = 0; i < 8; i++) {
        const x = i * 64;
        const stripe = lights[Math.floor(rand() * lights.length)];
        c.fillStyle = ramp(c, 0, 180, day ? '#3f4162' : '#24204e', '#191531', '#090922');
        c.fillRect(x, 0, 64, 256);
        c.fillStyle = '#070921';
        c.fillRect(x, 0, 5, 256);
        c.fillStyle = '#64659c';
        c.fillRect(x + 4, 0, 1, 256);
        c.fillStyle = '#20163d';
        c.fillRect(x + 6, 0, 1, 256);
        for (let j = 0; j < 20; j++) {
            const floor = j * 13 + 1;
            c.fillStyle = '#090c22';
            c.fillRect(x + 3, floor, 62, 2);
            c.fillStyle = '#64619765';
            c.fillRect(x + 6, floor, 58, 1);
            const lair = rand() < 0.25;
            for (let pane = 0; pane < 5; pane++) {
                const window = x + 8 + pane * 11;
                const lit = rand() < 0.45 && !lair;
                const color = rand() < 0.77 ? stripe : lights[Math.floor(rand() * lights.length)];
                c.fillStyle = '#080720';
                c.fillRect(window, floor + 3, 9, 9);
                c.fillStyle = '#343661';
                c.fillRect(window, floor + 11, 8, 1);
                c.fillStyle = lit ? color : '#36315e';
                c.globalAlpha = lit ? 0.55 + rand() * 0.41 : 0.4;
                c.fillRect(window + 1, floor + 4, 6, 6);
                c.fillStyle = '#0a092b';
                c.fillRect(window + 4, floor + 4, 1, 6);
                c.globalAlpha = 0.72;
                const blinds = Math.floor(rand() * 4);
                c.fillRect(window + 1, floor + 4, 7, blinds);
                c.globalAlpha = 1;
                if (lit && rand() < 0.23) c.fillRect(window + 2, floor + 8, 2, 2);
            }
            if (lair) {
                c.fillStyle = '#161329';
                c.fillRect(x + 5, floor + 8, 60, 4);
                c.fillStyle = '#7b4772';
                c.fillRect(x + 6, floor + 8, 57, 1);
                for (let l = 0; l < 9; l++) c.fillRect(x + 6 + l * 7, floor + 9, 1, 3);
            }
            if (i % 3 === 0) {
                c.fillStyle = '#080a21';
                c.fillRect(x + 9, floor, 10, 14);
                c.fillStyle = '#49365e';
                c.fillRect(x + 9, floor, 1, 14);
                c.fillRect(x + 17, floor, 1, 14);
                for (let k = 0; k < 4; k++) c.fillRect(x + 10, floor + 4 * k, 8, 1);
            }
        }
        // Свет в шахте лифта.
        if (i % 2) {
            c.fillStyle = stripe;
            c.fillRect(x + 2, 0, 1, 185);
            c.globalAlpha = 0.18;
            c.fillRect(x, 0, 6, 185);
            c.globalAlpha = 1;
        }
    }
    return c.getImageData(0, 0, 512, 256).data;
}

function valentine() {
    const ctx = surface(33, 28);
    const pattern = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    for (const [i, row] of pattern.entries()) {
        for (let j = 0; j < 7; j++) {
            if (row[j] === '0') continue;
            ctx.fillStyle = '#ff419c';
            ctx.fillRect(j * 5, i * 5, 4, 4);
            ctx.fillStyle = '#ffddab';
            ctx.fillRect(j * 5, i * 5, 3, 2);
        }
    }
    return ctx.canvas;
}

export function roofs({ seed, width, height, sky, menu }: TStage) {
    const panels = facade(String(seed), sky === 'day');
    const z = Math.max(0.92, Math.min(2.15, width / 632));
    const pink = sky !== 'day';
    const edges = ['#ffffff', '#68f3ff', '#4b8db5', '#2a3353', '#12132f', '#0a0a20'];
    const rim = surface(128, 25);
    for (let y = 0; y < 25; y++) {
        for (let x = 0; x < 128; x++) {
            const warning = y > 8 && y < 15 && x % 64 < 29;
            const bracket = x % 32 < 3;
            rim.fillStyle =
                y <= 2
                    ? pink && (x >> 6) % 2 === 0
                        ? ['#ffb0dd', '#fe3376', '#9f225b'][y]
                        : edges[y]
                    : bracket
                      ? edges[5]
                      : y === 3 || y === 15
                        ? edges[2]
                        : y === 6 || y === 17
                          ? edges[5]
                          : warning
                            ? (x + y) % 11 < 5
                                ? '#ffb237'
                                : edges[5]
                            : y > 7 && y < 16
                              ? x % 3 === 0
                                  ? edges[5]
                                  : edges[4]
                              : edges[3];
            rim.fillRect(x, y, 1, 1);
        }
    }
    for (let x = 4; x < 128; x += 32) {
        rim.fillStyle = '#8391be';
        rim.fillRect(x, 4, 2, 1);
        rim.fillRect(x + 24, 4, 2, 1);
    }
    const slab = rim.getImageData(0, 0, 128, 25).data;
    const column: TBackdrop['column'] = (image, x, start, top, depth, slope) => {
        const u = Math.floor(x / z) & 511;
        const d = clamp(depth / (6 * z));
        const cut = 1 - 0.5 * clamp(Math.abs(slope));
        const red = (u * 17 + 201) % 43 < 3;
        const stride = image.width * 4;
        for (let y = top, index = start; y < image.height; y++, index += stride) {
            const r = Math.floor((y - top) / z);
            const floor = Math.floor((y - top + depth) / z);
            const edge = r < 19 && d < 0.35;
            const k = edge ? ((r << 7) + (u & 127)) * 4 : (((floor & 255) << 9) + u) * 4;
            const texture = edge ? slab : panels;
            const flare = d * clamp(1 - r / 15);
            const char = d * clamp(1 - r / 40);
            const power = cut * (edge ? 1 : Math.max(0.14, 0.84 - r * 0.0047)) * (1 - char * 0.95);
            image.data[index] = texture[k] * power + flare * (red ? 240 : 95);
            image.data[index + 1] = texture[k + 1] * power + flare * (red ? 102 : 26);
            image.data[index + 2] = texture[k + 2] * power + flare * 76;
            image.data[index + 3] = 255;
        }
    };
    const heart = valentine();
    const glow = halo('#f82998');
    const amber = halo('#ff672d');
    const short = surface(19, 11);
    stamp(short, { k: '#0c0a23', g: '#54516d', p: '#fd4188', c: '#8eebff', w: '#fff7dd' }, 0, 0, [
        '  kkkk',
        '  kggk    kkkkk',
        '  kggk    kgkgk',
        ' kkkkkkkkkkkkkkkk',
        'kggggggggggggggggk',
        'kkggkgkgkgkgkkgkkk',
        'kkcgkkkkkkkkkgpkkk',
        'kkkkkkkkkkkkkkkkkk',
    ]);
    const vents = Array.from({ length: Math.floor(width / 148) }, (_, i) => ({
        x: Math.floor((i + 0.28) * 148),
        home: -1,
    }));
    const foreground: TBackdrop['foreground'] = (ctx, heights, t, flash, x) => {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (const v of vents) {
            if (v.home < 0) v.home = heights[v.x];
            if (
                v.home !== heights[v.x] ||
                v.x + 16 * z >= width ||
                heights[v.x + Math.floor(15 * z)] !== v.home
            )
                continue;
            if (menu && Math.abs(Math.min(v.x, width - v.x) - menu.playerX) < menu.hull * 0.62)
                continue;
            ctx.drawImage(short.canvas, v.x, height - v.home - z * 7, z * 18, z * 11);
        }
        if (flash > 0) {
            const loss = Math.sin(Math.PI * flash);
            const reach = width * (0.073 + 0.25 * loss);
            const end = Math.min(width, x + reach);
            ctx.fillStyle = '#030416';
            for (let i = Math.max(0, Math.floor(x - reach)); i < end; i += 3) {
                const y = height - heights[i];
                ctx.globalAlpha = clamp(loss * 1.52) * 0.8;
                ctx.fillRect(i, y + z * 2, 3, height - y);
                if (flash > 0.38 && i % 19 === 0) {
                    ctx.globalAlpha = 0.77;
                    ctx.drawImage(amber, i - z * 4, y - z * 4, z * 8, z * 8);
                }
            }
            const col = Math.max(0, Math.min(width - 1, Math.round(x)));
            const cy = height - heights[col] + z * 41;
            const px = col - z * 16;
            if (flash < 0.54) {
                ctx.globalAlpha = clamp(flash * 5) * clamp((0.54 - flash) * 10);
                ctx.drawImage(glow, px - 27 * z, cy - 24 * z, z * 86, z * 76);
                ctx.drawImage(heart, px, cy, z * 33, z * 28);
            }
        }
        ctx.restore();
    };
    return { foreground, column };
}
