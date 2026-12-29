import { createSeededRandom } from '@/shared/lib/random';
import { stamp, halo, surface } from '../../pixel-art';
import { clamp } from '../illustration';
import { haze, plume, ring } from '../particles';
import type { TOrdnance } from '../t-world-art';

import { MOON_CHARGES } from './charges';

function rounds() {
    function charge({ tint, glint, mask, colors }: typeof MOON_CHARGES.burst) {
        const ctx = surface(Math.max(...mask.map((s) => s.length)), mask.length);
        stamp(ctx, colors, 0, 0, mask);
        return { sprite: ctx.canvas, light: halo(tint), tint, glint };
    }
    return {
        burst: charge(MOON_CHARGES.burst),
        blast: charge(MOON_CHARGES.blast),
        cluster: charge(MOON_CHARGES.cluster),
        digger: charge(MOON_CHARGES.digger),
    };
}

function basalt() {
    return ['#9bb2f1', '#546397', '#7370bc', '#9fd9ff'].map((h, i) => {
        const c = surface(10, 9);
        stamp(c, { k: '#100d2b', d: '#2c2964', b: h, h: i === 3 ? '#7effff' : '#dde6ff' }, 0, 0, [
            '   kkkk',
            '  khhhbk',
            ' khbbbdbk',
            'kbbdbdddk',
            'kbdbdddbk',
            ' kbdddkdk',
            '  kdddkk',
            '   kkkk',
        ]);
        return c.canvas;
    });
}

function nova() {
    const ctx = surface(121, 121);
    const image = ctx.createImageData(121, 121);
    const colors = [
        [83, 48, 207],
        [93, 141, 255],
        [67, 233, 255],
        [236, 84, 255],
        [255, 182, 89],
        [255, 238, 172],
        [255, 255, 255],
    ];
    const rng = createSeededRandom('ionised');
    const jets = Float32Array.from({ length: 91 }, () => 0.48 + 0.55 * rng());
    for (let y = -60; y <= 60; y++)
        for (let x = -60; x <= 60; x++) {
            const a = Math.atan2(y, x) + Math.PI;
            const r = Math.hypot(x, y) / 58;
            const edge = jets[Math.floor(a * 14.3)];
            const f = r / (edge + 0.045 * Math.sin(a * 21));
            if (f >= 1) continue;
            const k = 4 * ((y + 60) * 121 + x + 60);
            const band = Math.floor(clamp(1.13 - f + rng() * 0.14 - 0.08) * 6);
            const rgb = colors[band];
            image.data[k] = rgb[0];
            image.data[k + 1] = rgb[1];
            image.data[k + 2] = rgb[2];
            image.data[k + 3] = 255 * clamp((1 - f) * 2.1);
        }
    ctx.putImageData(image, 0, 0);
    return ctx.canvas;
}

export function plasma(): TOrdnance {
    const shots = rounds();
    const shock = ring('#89d8ff');
    const shock2 = ring('#ff3d8b');
    const core = nova();
    const heat = halo('#48caff');
    const white = halo('#fffabb');
    const drill = plume('#c953ff', '#ffbf62');
    return {
        rounds: shots,
        shards: basalt(),
        gravity: 0.39,
        smoke: haze('#d6ddff', '#615fa6'),
        spark: '#a3ecff',
        heat,
        flame: plume('#4f6bff', '#52efff'),
        burst(ctx, t, r, kind, reduced, sparse) {
            if (t > 1.17) return;
            const heavy = kind === 'blast',
                dig = kind === 'digger',
                bundle = kind === 'cluster';
            const hot = shots[kind];
            const growth = 1 - (1 - clamp(t * 4.3)) ** 3;
            const radius = r * (0.37 + growth * (heavy ? 1.54 : 1.28));
            const wave = radius * (0.86 + t * 1.76);
            const fade = clamp(1 - t / 1.1) ** 2;
            if (reduced) {
                ctx.globalAlpha = clamp(1 - t * 2) * 0.82;
                ctx.drawImage(core, -radius * 0.8, -radius * 0.84, radius * 1.6, radius * 1.6);
                return;
            }
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = fade * 0.41;
            ctx.drawImage(hot.light, -1.7 * radius, -1.9 * radius, 3.4 * radius, 3.4 * radius);
            if (!dig) {
                ctx.save();
                ctx.rotate(heavy ? 0.14 : bundle ? -0.33 : -0.18);
                ctx.globalAlpha = fade * 0.91;
                const band = heavy ? shock2 : shock;
                ctx.drawImage(band, -wave * 1.62, -wave * 0.43, wave * 3.24, wave * 0.86);
                if (!sparse || heavy) ctx.drawImage(band, -wave, -wave, wave * 2, wave * 2);
                ctx.restore();
            } else {
                for (let i = 0; i < 3; i++) {
                    const u = clamp(t * 2.7 - i * 0.24);
                    const w = r * (0.24 + u * 0.88);
                    ctx.globalAlpha = (1 - u) * 0.91;
                    ctx.drawImage(shock, -w, -2 * r * u, w * 2, w * 0.57);
                }
                ctx.save();
                ctx.rotate(-Math.PI * 0.5);
                ctx.globalAlpha = fade;
                ctx.drawImage(drill, -0.65 * r, -0.75 * r, 3.5 * r, 1.5 * r);
                ctx.restore();
            }
            if (t < 0.68) {
                const k = clamp(1 - t / 0.68);
                ctx.globalAlpha = k * 0.66;
                ctx.drawImage(white, -wave, -r * 0.12, 2 * wave, r * 0.24);
                const size = radius * (0.44 + k * 0.64);
                ctx.rotate(t * (heavy ? -2.4 : 1.6));
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = clamp(k * 1.35);
                ctx.drawImage(core, -size, -size, size * 2, size * 2);
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = clamp(1 - t * 4.6) * 0.6;
                ctx.drawImage(white, -size * 0.58, -size * 0.58, size * 1.16, size * 1.16);
            }
            ctx.restore();
        },
    };
}
