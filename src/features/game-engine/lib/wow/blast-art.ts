import { makeCharges } from './weapon-art';
import { createSeededRandom, type TSeededRandom } from '@/shared/lib/random';
import { halo, stamp, surface } from './pixel-art';

const FIRE = [
    '#32121a55',
    '#552011aa',
    '#903009db',
    '#c04003f5',
    '#ff6000',
    '#ff8205',
    '#ffa609',
    '#ffc10a',
    '#ffda19',
    '#ffe749',
    '#fff589',
    '#fffec4',
    '#ffffff',
];
// Азимут, длина и толщина каждого языка. Неровный веер растёт из точки удара.
const JETS = [
    [-1.47, 1.1, 0.14],
    [-1.24, 0.86, 0.24],
    [-1.09, 1.36, 0.1],
    [-0.92, 0.94, 0.18],
    [-0.72, 1.41, 0.2],
    [-0.55, 1.1, 0.19],
    [-0.38, 1.67, 0.2],
    [-0.18, 1.26, 0.14],
    [0.03, 1.54, 0.18],
    [0.21, 1.19, 0.16],
    [0.34, 1.82, 0.21],
    [0.53, 1.07, 0.23],
    [0.69, 1.51, 0.14],
    [0.88, 1.18, 0.24],
    [1.08, 1.44, 0.14],
    [1.29, 0.91, 0.26],
    [1.48, 1.2, 0.09],
].map(([a, length, width]) => ({ sin: Math.sin(a), cos: Math.cos(a), length, width }));

/** Кадры жара считаются заранее. Внутри струи яркость убывает поперёк
 * заметно быстрее, чем вдоль, а при остывании ядро распадается на искры. */
function flare(random: TSeededRandom, cooling: number) {
    const n = 96;
    const ctx = surface(n, 76);
    for (let j = 0; j < 76; j++) {
        for (let i = 0; i < n; i++) {
            const x = (i - 48) / 32;
            const y = (62 - j) / 32;
            const grain = random() - 0.5;
            const dist = Math.sqrt(x * x + (y - 0.32) ** 2);
            let heat = 1.24 - dist * 1.66;
            for (const jet of JETS) {
                const axial = x * jet.sin + y * jet.cos;
                const f = axial / jet.length;
                if (f < 0 || f > 1) continue;
                const side = Math.abs(x * jet.cos - y * jet.sin + 0.026 * grain);
                const band = jet.width * (1.48 - f * 1.26) + 0.021;
                const value = 0.96 - 0.46 * f - (0.5 * side) / band;
                heat = Math.max(heat, value);
            }
            heat += grain * 0.22 + Math.sin(j * 0.7 + i * 0.43 + cooling * 9) * 0.052;
            heat -= cooling * (0.5 + random() * 0.83);
            if (heat <= 0) continue;
            ctx.fillStyle = FIRE[Math.min(FIRE.length - 1, Math.floor(heat * 10))];
            ctx.fillRect(i, j, 1, 1);
        }
    }
    return ctx.canvas;
}

const SMOKE = ['#181423', '#2b2430', '#423844', '#625360', '#81757f', '#a3999c', '#c7bcb8'];

/** Клубы дыма собираются из перекрывающихся сфер на пиксельной
 * сетке. Растр и освещение считаются только при создании атласа. */
function cloud(random: TSeededRandom, hot = false) {
    const n = 32;
    const ctx = surface(n, n);
    const colors = hot
        ? ['#5b201e', '#852519', '#b73413', '#eb680c', '#ffc646', '#ffe597', '#fff8d4']
        : SMOKE;
    const lobes = Array.from({ length: 9 }, (_, i) => {
        const angle = ((i + random() * 0.7) * Math.PI * 2) / 9;
        const d = 0.32 + 0.34 * random();
        return {
            x: d * Math.cos(angle),
            y: d * Math.sin(angle),
            r: Math.min(0.99 - d, 0.17 + 0.28 * random()),
        };
    });
    for (let j = 0; j < n; j++) {
        const y = ((j + 0.5) * 2) / n - 1;
        for (let i = 0; i < n; i++) {
            const x = ((i + 0.5) * 2) / n - 1;
            const distance = Math.sqrt(x * x + y * y);
            let density = 0.64 - distance;
            let light = 0.4 - 0.5 * y;
            for (const lobe of lobes) {
                const dx = x - lobe.x;
                const dy = y - lobe.y;
                const v = lobe.r - Math.sqrt(dx * dx + dy * dy);
                if (v > density) {
                    density = v;
                    light = 0.34 - (0.42 * dy + 0.17 * dx) / lobe.r + v * 0.45;
                }
            }
            const grain = (random() - 0.5) * 0.055;
            if (density + grain < 0) continue;
            const value = light + grain;
            ctx.fillStyle =
                colors[Math.max(0, Math.min(colors.length - 1, Math.floor(value * colors.length)))];
            ctx.fillRect(i, j, 1, 1);
        }
    }
    return ctx.canvas;
}

export function makeBlastArt(sheet: HTMLImageElement) {
    const random = createSeededRandom('wow::atlas');
    const flash = surface(45, 28);
    stamp(flash, { r: '#ed5100', o: '#ff8f00', y: '#ffdb14', l: '#ffff89', w: '#ffffff' }, 0, 0, [
        '               r',
        '              or',
        '            roo                    o',
        '            oo                   oo',
        '           oyo               ooo',
        '         royo            ooyyo',
        '         oyy         ooyyyo',
        '   o    oylly    ooyyyloo',
        '    oo oyllllloyylllyy    ooooo',
        '    oyoyllwwllllllyyoooooo',
        '    oyllwwwwwwlllllyyyyyyoo',
        '   oylwwwwwwwwwwllllllyyyyyyyooooo',
        '  ylwwwwwwwwwwwwwwwwllllllyyyyyyyyyyoooooo',
        'ylwwwwwwwwwwwwwwwwwwwwwwwwwwlllllllyyyyyyoooo',
        '  llwwwwwwwwwwwwwwwwwwwwlllllyyyyyyooooo',
        '   ylwwwwwwwwwwwwlllllllyyyoooo',
        '   oylwwwwwwwwlllllyyyyyo',
        '   oyyllwwwwllllllyyooooooo',
        '   oo oylllllllyylllyyooo     oo',
        '   o   oyylllyyooyyyylyyyoo',
        '       oyyoyo    oooyyyyyyyooo',
        '       oyooyo            oooooyyoo',
        '      ooo  ooo                 ooo',
        '      oo    oo',
        '      o      oo',
        '              o',
        '               o',
    ]);
    return {
        sheet,
        charges: makeCharges(),
        fire: Array.from({ length: 10 }, (_, i) => flare(random, i / 10)),
        smoke: Array.from({ length: 3 }, (_, i) => cloud(createSeededRandom('wow::smoke' + i))),
        ember: Array.from({ length: 3 }, (_, i) =>
            cloud(createSeededRandom('wow::smoke' + i), true),
        ),
        flame: flash.canvas,
        heat: halo('#ff5400'),
        soot: halo('#230e09'),
        light: halo('#ffbe3a'),
    };
}
