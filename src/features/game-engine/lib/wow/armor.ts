import type { TTankPalette, TTankPaletteId } from '@/entities/tank-skins';
import { hexToRgb } from '../scene-light';
import { stamp, surface } from './pixel-art';

// Цвет металла в полутени — выбранная на главной эмаль. Светлая грань
// теплее, как на обложке. Тёмные траки и белые знаки остаются нейтральными.
const HIGHLIGHTS: Record<TTankPaletteId, [string, string]> = {
    verdant: ['#9cdf34', '#ecff96'],
    crimson: ['#ff5152', '#ffbc8f'],
    amber: ['#ffbb15', '#fff897'],
};

type TArmorPalette = Omit<TTankPalette, 'id' | 'name' | 'wheel'>;

/** Соперник в этом виде всегда фиолетовый, как на обложке: по цвету сразу видно, кто
 * Терминатор. От сида у него зависит только форма корпуса. */
const TERMINATOR: TArmorPalette = { body: '#7d24d6', edge: '#26093f', track: '#1f1230' };
const TERMINATOR_HIGHLIGHTS: [string, string] = ['#c04dff', '#ffc9fb'];

export const terminatorArmor = () => armorColors(TERMINATOR, TERMINATOR_HIGHLIGHTS);
export const playerArmor = (palette: TTankPalette) => armorColors(palette, HIGHLIGHTS[palette.id]);

function armorColors(palette: TArmorPalette, [rim, glint]: [string, string]) {
    const base = hexToRgb(palette.body);
    const top = hexToRgb(rim);
    const peak = Math.max(...base);
    const shades = new Uint8ClampedArray(256 * 3);
    for (let v = 0; v <= 255; v++) {
        const t = (v / 255) ** 2;
        for (let c = 0; c < 3; c++) {
            shades[v * 3 + c] = v * ((1 - t) * (base[c] / peak) + t * (top[c] / 255));
        }
    }
    return {
        shades,
        paint: {
            k: '#0c0914',
            d: palette.edge,
            b: palette.body,
            t: palette.track,
            h: rim,
            w: glint,
            s: '#85818a',
            l: '#d3d0c8',
        },
    };
}

export type TArmor = ReturnType<typeof armorColors>;

/** Перекрашиваем только эмаль исходных оливкового и фиолетового танков.
 * Яркость каждой заклёпки и мелкая фактура сохраняются при смене цвета. */
export function enamel(data: Uint8ClampedArray, enemy: boolean, colors: TArmor) {
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
        const high = Math.max(r, g, b);
        const low = Math.min(r, g, b);
        // Оставляем фирменный лиловый блик на ярких гранях соперника.
        const paint = enemy ? b - g > 10 : g - b > 10;
        const glint = enemy ? Math.max(0, (b - 166) / 89) : 0;
        const ratio = paint ? 1 - low / high : 0;
        for (let c = 0; c < 3; c++) {
            const tone = paint ? low + ratio * colors.shades[high * 3 + c] : data[i + c];
            const v = tone + glint * (data[i + c] - tone);
            data[i + c] = v + v * (1 - v / 255) * 0.45;
        }
    }
}

// У граней литой стали неровная кромка. Берём различия освещённости
// прямо с фактуры родного корпуса и переносим их на навесные детали.
function castPlate(ctx: CanvasRenderingContext2D, hull?: HTMLCanvasElement) {
    if (!hull) return ctx.canvas;
    const w = ctx.canvas.width * 4;
    const h = ctx.canvas.height * 4;
    const out = surface(w, h);
    out.imageSmoothingEnabled = false;
    out.drawImage(ctx.canvas, 0, 0, w, h);
    out.globalCompositeOperation = 'source-atop';
    out.globalAlpha = 0.41;
    out.drawImage(hull, 12, 4, hull.width - 26, 28, 0, 0, w, h);
    out.globalAlpha = 1;
    const shade = out.createLinearGradient(0, 0, w * 0.08, h);
    shade.addColorStop(0, '#fffac64f');
    shade.addColorStop(0.35, '#33211325');
    shade.addColorStop(0.79, '#0c041d85');
    shade.addColorStop(1, '#040415c2');
    out.fillStyle = shade;
    out.fillRect(0, 0, w, h);
    return out.canvas;
}

// Отдельная ступенчатая полка тяжёлого корпуса с навесными бронелистами.
// Низ открыт — видны вращающиеся ступицы.
export function makeSkirt({ paint }: TArmor, hull?: HTMLCanvasElement) {
    const ctx = surface(52, 11);
    stamp(ctx, paint, 0, 0, [
        '       kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
        '      khwhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhk',
        '  kkkkhbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbhkkkkkk',
        ' khwhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhwkk',
        'khbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbhk',
        'kddddddddddddddddddddddddddddddddddddddddddddddddddk',
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
    ]);
    for (let i = 0; i < 6; i++) {
        stamp(ctx, paint, 2 + i * 8, 4, [
            'khhwhhbk',
            'kbbbbbdk',
            'ksdbbbdk',
            'kddbbbdk',
            'kdddddkk',
            ' kkkkkk ',
        ]);
    }
    return castPlate(ctx, hull);
}

export function makeCupola({ paint }: TArmor, hull?: HTMLCanvasElement) {
    const ctx = surface(31, 8);
    stamp(ctx, paint, 0, 0, [
        '        kkkkkkkkkkkkkk',
        '       khwwhhhhhhhhhhhk',
        '       kbbbbbbbbbbbbbdk',
        '   kkkkkdkkkdkkkdkkkdkkkkkk',
        '  khwwhhhhhhhhhhhhhhhhhhhhhk',
        ' khbbbbbbbbbbbbbbbbbbbbbbbdhk',
        'kbbdbbbbbbbbbbbbbbbbbbbbbbbdhk',
        'kdddddddddddddddddddddddddddddk',
    ]);
    return castPlate(ctx, hull);
}

export function makeHub({ paint }: TArmor) {
    const ctx = surface(10, 10);
    stamp(ctx, paint, 0, 0, [
        '  s    l  ',
        '   t  t   ',
        '    kk    ',
        '   khbbk  ',
        '  tkwbbkt ',
        '  tkbbdkt ',
        '   kddk   ',
        '    kk    ',
        '   t  t   ',
        '  s    s  ',
    ]);
    return ctx.canvas;
}

// Следы остаются в осях корпуса. Углубления ловят свет по нижней кромке,
// а над рваным краем разрастается пятно сажи.
export function makeScars(enemy: boolean) {
    const plates = surface(68, 21 * 3);
    const colors = {
        x: '#080716de',
        k: '#0b0813',
        c: '#5e4547',
        b: '#241a24',
        l: '#ffcb84',
        o: '#ff7325',
    };
    const scars = [
        ['   xxx', '  xkkkx   x', ' xkkbkkxxx', '  kbbckkx', '   ckclk', '     l'],
        [' x      x', ' xx   xx', '  xkxxk', '   kbbkl', '  xkbok', '  kkcl', ' kc  l', 'x'],
        [
            '   x  xxxxxxx',
            ' xxxkkkbbkkx',
            'xxxkkkoocckkxx',
            ' xkkkblokkcxx',
            '    kcoclkx',
            '     ck  l',
        ],
    ];
    plates.translate(enemy ? 68 : 0, 0);
    if (enemy) plates.scale(-1, 1);
    for (let stage = 0; stage < 3; stage++) {
        for (let i = 0; i <= stage; i++) {
            const x = [45, 28, 12][i];
            const y = [2, 4, 3][i];
            const soot = plates.createRadialGradient(x + 5, y + 4, 2, x + 5, y + 4, 11);
            soot.addColorStop(0, '#0f0b17ed');
            soot.addColorStop(1, '#16101d00');
            plates.fillStyle = soot;
            plates.fillRect(0, 0, 68, 16);
            stamp(plates, colors, x, y, scars[i]);
        }
        plates.translate(0, 21);
    }
    return plates.canvas;
}
