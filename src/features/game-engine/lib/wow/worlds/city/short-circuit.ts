import { createSeededRandom } from '@/shared/lib/random';
import { surface, halo, stamp } from '../../pixel-art';
import type { TOrdnance } from '../t-world-art';
import { TAU, clamp } from '../illustration';
import { plume, haze } from '../particles';

/** Дуга идёт по изолятору ломаной из однотипных светящихся ячеек.
 * Смена двух сеток при ударе даёт короткий электрический разряд. */
function discharge(variant: number) {
    const c = surface(161, 161);
    const random = createSeededRandom('cables-' + variant);
    const colors = ['#68ceff', '#ff509e', '#ffad39', '#d2f5ff'];
    for (let i = 0; i < 38; i++) {
        const angle = (i * TAU) / 38 + random() * 0.12;
        const length = 23 + 48 * random();
        const color = colors[i % 4];
        let k = 0;
        for (let j = 0; j < length; j++) {
            if (j % 6 === 0) k = random() > 0.5 ? 1 : -1;
            const y = Math.sin(j * 0.24) * k * j * 0.12;
            const x = Math.floor(80 + j * Math.cos(angle) + y * Math.sin(angle));
            const py = Math.floor(80 + j * Math.sin(angle) - y * Math.cos(angle));
            const size = Math.max(1, Math.floor((1 - j / length) ** 2 * 6));
            c.fillStyle = color;
            c.globalAlpha = 0.21;
            c.fillRect(x - 2, py - 2, size + 4, size + 4);
            c.globalAlpha = 0.89;
            c.fillRect(x, py, size, size);
            if (j < length * 0.57) {
                c.fillStyle = '#fffaec';
                c.fillRect(x, py, 1, 1);
            }
        }
    }
    return c.canvas;
}

export function sparks(): TOrdnance {
    const current = [discharge(0), discharge(1)];
    const heat = halo('#ff458a');
    const light = halo('#ffe159');
    const plumeArt = plume('#14eaff', '#fd71e8');
    const shards = ['#d2fbff', '#467fc2', '#e13c6a', '#f59231'].map((color) => {
        const chip = surface(10, 9);
        stamp(chip, { k: '#0e091f', d: '#39467d', a: color, b: '#faf3e6' }, 0, 0, [
            '    bk',
            '   bak',
            '  baak',
            ' baadk',
            'kaaddk',
            'kaddk',
            ' kddk',
            '  kk',
        ]);
        return chip.canvas;
    });
    return {
        heat,
        flame: plumeArt,
        gravity: 1.04,
        spark: '#ffdf77',
        shards,
        smoke: haze('#9582b8', '#312543'),
        burst(ctx, t, r, kind, reduced, sparse) {
            if (t > 0.72) return;
            const u = clamp(t / 0.72);
            const reach = (0.28 + 0.72 * (1 - (1 - clamp(t * 6)) ** 3)) * (1 - 0.39 * u);
            const size = r * reach * (kind === 'blast' ? 2.15 : kind === 'cluster' ? 1.61 : 1.87);
            ctx.save();
            if (kind === 'digger') ctx.scale(0.45, 1.36);
            if (!reduced) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = clamp(1 - 2 * u) * 0.73;
                ctx.drawImage(heat, -size * 1.41, -size * 1.42, size * 2.82, size * 2.65);
                ctx.drawImage(light, -size * 1.9, -size * 0.21, size * 3.8, size * 0.25);
                if (!sparse && t < 0.29) {
                    ctx.globalAlpha = 0.53;
                    ctx.drawImage(current[1], -size, -size, size * 2, size * 2);
                }
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.translate(0, -size * (0.15 + 0.22 * u));
            ctx.rotate(u * (kind === 'cluster' ? -0.8 : 0.73));
            ctx.globalAlpha = clamp((1 - u) * 1.5);
            ctx.drawImage(current[reduced || t > 0.18 ? 0 : 1], -size, -size, size * 2, size * 2);
            if (!reduced) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = clamp(1 - u * 2.2);
                ctx.drawImage(light, -size * 0.67, -size * 0.67, size * 1.34, size * 1.34);
            }
            ctx.restore();
        },
    };
}
