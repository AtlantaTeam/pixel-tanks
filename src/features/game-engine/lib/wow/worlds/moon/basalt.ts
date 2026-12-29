import { createSeededRandom } from '@/shared/lib/random';
import { surface, halo, stamp } from '../../pixel-art';
import type { TStage, TBackdrop } from '../t-world-art';
import { clamp, noiseMap } from '../illustration';

// Цельная плита базальта. У каждого оспенного кратера освещённый вал,
// отражённый свет внутри чаши и шлейф пыли с подветренной стороны.
function stone(seed: string) {
    const random = createSeededRandom(seed);
    const noise = noiseMap(seed);
    const tile = new Uint8ClampedArray(512 * 128);
    for (let v = 0; v < 128; v++)
        for (let u = 0; u < 512; u++) {
            const s = noise(u * 0.039, v * 0.112),
                cracked = noise(u * 0.153 + 4 * s, v * 0.17);
            const fold = noise(u * 0.044, v * 0.31 + s * 1.3);
            tile[u + v * 512] =
                Math.floor((0.36 * s + 0.22 * cracked + 0.25 * fold + 0.17 * random()) * 18) * 13;
        }
    for (let j = 0; j < 800; j++) {
        const r = j < 32 ? 6 + Math.floor(random() * 13) : 1 + Math.floor(random() ** 3 * 6);
        const x = Math.floor(random() * 512);
        const h = Math.max(1, Math.floor(r * (0.28 + random() * 0.4)));
        const y = j < 18 ? 4 + Math.floor(random() * 19) : Math.floor(random() * 128);
        for (let v = -h; v <= h; v++)
            for (let u = -r; u <= r; u++) {
                const l = u / r,
                    m = v / h;
                const t = l * l + m * m;
                if (t > 1.12) continue;
                const k = ((v + y) & 127) * 512 + ((x + u) & 511);
                const incidence = m + l * 0.39;
                const rough = tile[k] * 0.23 + random() * 17;
                tile[k] =
                    t > 0.61
                        ? 135 - 74 * incidence + rough
                        : t > 0.28
                          ? 46 + 40 * incidence + rough
                          : 15 + rough;
            }
    }
    return tile;
}

const ORE = { k: '#08102c', d: '#223c78', c: '#3871b1', b: '#20baf9', h: '#7eefff', w: '#eeffff' };
function crystals() {
    const t = surface(21, 17);
    stamp(t, ORE, 0, 0, [
        '           k',
        '          kwk',
        '         kwhbk',
        '        kwhbbk',
        '        kwhbck',
        '   kk   khhbck',
        '   kwhkkkhbbck  kkk',
        '   kbhhhkhbdckkkwhk',
        '   kcbhhkhbdckwhbbk',
        '    kcbhkhcdkhbbck',
        '    kkcbkbcdkhbck',
        '  kkbdkbkcdkbcck',
        '  khhbkdkddkcdkk',
        '   kcckdkdkddkccbk',
        '   kkddkkdddkddkk',
        '     kkkkkkkkk',
    ]);
    return t.canvas;
}

export function basalt({ seed, sky, width, height, menu, reduced, weather }: TStage) {
    const random = createSeededRandom(seed + '::moon-crust');
    const map = stone(seed + '::basalt');
    const scale = Math.max(0.82, Math.min(2.56, width / 545));
    const dusk = sky === 'sunset',
        day = sky === 'day';
    const offset = Math.floor(random() * 512);
    const column: TBackdrop['column'] = (image, x, start, top, depth, slope) => {
        const { data } = image;
        const stride = image.width * 4;
        const u = (Math.floor(x / scale) + offset) & 511;
        const band = Math.floor(
            3 * Math.sin(u * 0.32) + 7 * Math.cos(u * 0.09) + 14 * Math.sin(u * 0.021),
        );
        const light = 1 - 0.31 * clamp(Math.abs(slope)) + 0.16 * Math.max(-1, Math.min(1, slope));
        const hot = clamp(depth / (6 * scale));
        const cap = (u * 19 + Math.floor(u / 4) * 29) % 7;
        for (let j = start, y = top; y < image.height; y++, j += stride) {
            const v = Math.floor((y - top) / scale);
            const level = v < 33 ? v : (Math.floor(y / scale) + band) & 127;
            const stone = map[(level << 9) + u];
            const crust = clamp(1 - v * 0.011);
            const glaze = clamp(1 - v / 17);
            const cut = 1 - hot * 0.71 * clamp(1 - v / 38);
            const ground =
                light * cut * (stone * (0.123 + 0.56 * crust * crust + 0.32 * glaze) + glaze * 40);
            const fault = level === 0 || (level === 1 && cap < 3);
            const seam = v > 22 && v < 93 && level > 32 && level < 35 && stone > 133;
            const rim = v === 0 || (v === 1 && cap < 4) ? 1 : v < cap * 0.71 ? 0.49 : 0;
            const burn = hot * clamp(1 - v / 9);
            data[j] = 8 + ground * (dusk ? 1.13 : day ? 0.69 : 0.64) + rim * 85 + burn * 112;
            data[j + 1] = 8 + ground * (day ? 1.04 : 0.75) + rim * 85 + burn * 35 + (seam ? 38 : 0);
            data[j + 2] =
                25 +
                ground * (day ? 0.99 : dusk ? 0.84 : 1.26) +
                rim * 64 +
                (seam || fault ? 42 : 0);
            data[j + 3] = 255;
        }
    };
    const ore = crystals(),
        blue = halo('#1698fd');
    const nodes = Array.from({ length: Math.max(4, Math.floor(width / 120)) }, () => {
        const x = Math.floor(random() * width);
        const size = Math.round((5 + random() ** 1.5 * 12) * scale);
        return { x, size, home: -1 };
    });
    const dust = Array.from(
        { length: Math.min(55, Math.floor(width / 19) + (weather?.id === 'clear' ? 0 : 13)) },
        () => ({
            x: random() * width,
            y: random(),
            v: (0.5 + random()) * scale,
        }),
    );
    const foreground: TBackdrop['foreground'] = (ctx, heights, t, flash, x) => {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (const n of nodes) {
            if (n.home < 0) n.home = heights[n.x];
            const gone = n.home - heights[n.x];
            if (gone > n.size * 0.4) continue;
            if (menu && Math.abs(Math.min(n.x, width - n.x) - menu.playerX) < menu.hull * 0.58)
                continue;
            const y = height - heights[n.x],
                s = n.size;
            const light = flash * clamp(1 - Math.abs(x - n.x) / (120 * scale));
            ctx.globalAlpha = 0.44 + 0.45 * light + 0.11 * Math.sin(n.x + t * 2);
            ctx.drawImage(blue, n.x - s * 1.35, y - s * 1.45, s * 2.7, s * 2);
            ctx.globalAlpha = 1;
            ctx.drawImage(
                ore,
                Math.round(n.x - s * 0.5),
                Math.round(y - s * 0.65 + gone),
                s,
                s * 0.81,
            );
        }
        if (!reduced) {
            ctx.fillStyle = day ? '#c5fcff' : '#e3d5ff';
            for (const p of dust) {
                const k = (p.y + t * 0.17) % 1;
                const col = Math.floor((p.x + t * p.v * 7) % width);
                const y = height - heights[col] - k * k * 34 * scale;
                ctx.globalAlpha = 0.41 * Math.sin(k * 3.14);
                ctx.fillRect(col, Math.round(y), p.v, Math.max(1, p.v * 0.73));
            }
        }
        ctx.restore();
    };
    return { column, foreground };
}
