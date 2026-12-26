import { stamp, surface } from './pixel-art';

// Форма брови, вырез века и зрачок меняются вместе. Одно деление рисунка
// соответствует примерно пикселю на телефоне. Правый глаз смотрит влево.
const EYES = {
    watch: [
        '  kkkk',
        ' kkkkkkk',
        ' kkkkkkkkk',
        '  kkkkkkkkkkk',
        '    kkkkkkkkkkk   k',
        '    ksskkkkkkkkkkkk',
        '   kkwwwsskkkkkkkkk',
        '   kwwwwwwskkwkkkk',
        '   kwwwwwwwkkwwkk',
        '   kswwwwwwkkkkkk',
        '    kkwwwwwrkkckk',
        '     kkwwwwwrrsk',
        '      kkswwwwsk',
        '        kkkkkk',
    ],
    glance: [
        '  kkk',
        ' kkkkkkk',
        ' kkkkkkkkkkk',
        '  kkkkkkkkkkkkk   k',
        '    kkkkkkkkkkkkkkk',
        '    kssskkkkkkkkkk',
        '   kkwwwsrkkkkskk',
        '   kwwwwwkkwkkkwk',
        '   kwwwwwkkkkkkwk',
        '   kswwwwrkkkkcsk',
        '    kwwwwwcrrrsk',
        '     kkswwwwwsk',
        '       kkkkkkk',
    ],
    aim: [
        '',
        '',
        '',
        ' kk',
        ' kkkkkkkk',
        ' kkkkkkkkkkkkk',
        '  kkkkkkkkkkkkkkkk',
        '   kkkkkkkkkkkkkkkk',
        '    kwwwwsskkkkkkkk',
        '    kwwwwwwwkkkckk',
        '     kswwwwwwwskk',
        '      kkkkkkkkk',
    ],
    blink: [
        '',
        '  kk',
        ' kkkkk',
        ' kkkkkkkkk',
        '   kkkkkkkkkkk',
        '      kkkkkkkkkkkk',
        '         kkkkkkkk',
        '',
        '    kk',
        '    kkkkkkkkkkkk',
        '      kkkkkkkkk',
    ],
    hurt: [
        '',
        '  kk',
        ' kkkkk',
        '  kkkkkk',
        '    kkkkk',
        '      kkkk',
        '   ww   kk      kk',
        '   kkkww    kkkkk',
        '    kkkkkkkkkkkk',
        '       kkkkkkk',
        '     kkkkkkk',
        '    kkkk  kkkk',
        '   kkk      kk',
        '  kk',
    ],
    joy: [
        '    kkkkkkk',
        '  kkkkkkkkkkk',
        ' kkkk      kkk',
        ' kk',
        '         kkkk',
        '       kkkkkkkk',
        '      kkkkkkkkkk',
        '     kkkkkwwkkkkk',
        '    kkkkwwwwwwkkk',
        '    kkkwwssssswwkk',
        '   kkkwssssssssswk',
        '   kks           k',
        '   k',
    ],
    alarm: [
        '              kkkk',
        '           kkkkkkk',
        '       kkkkkkkkkk',
        '    kkkkkkkkkk',
        '  kkkkkk',
        '    kk   kkkkkk',
        '       kkswwwwsk',
        '      kswwwwwwwsk',
        '      kwwwwkkkwwk',
        '     kswwwwkkkwwk',
        '     kswwwwrkcwwk',
        '      kwwwwwwwwsk',
        '      ksswwwwwsk',
        '       kksssskk',
        '         kkkk',
    ],
    dazed: [
        '',
        '   kk         kk',
        '  kkkk       kkkk',
        '  kwkkk     kkkwk',
        '   kwkkk   kkkwk',
        '    kwkkk kkkwk',
        '     kwkkkkkwk',
        '      kwkkkwk',
        '      kwkkkwk',
        '     kwkkkkkwk',
        '    kwkkk kkkwk',
        '   kwkkk   kkkwk',
        '  kwkkk     kkkwk',
        '  kkkk       kkkk',
    ],
} as const;

export type TExpression = keyof typeof EYES;
const WIDTH = 20;
const HEIGHT = 16;

export function makeFaces(enemy: boolean) {
    const palette = {
        k: '#090612',
        w: '#fffefa',
        s: '#d8d1eb',
        r: enemy ? '#b1285a' : '#477418',
        c: enemy ? '#ff865d' : '#d7ff70',
    };
    const moods = Object.keys(EYES) as TExpression[];
    const sheet = surface(WIDTH * moods.length, HEIGHT);
    const offset = {} as Record<TExpression, number>;
    for (const [i, mood] of moods.entries()) {
        offset[mood] = i * WIDTH;
        sheet.save();
        sheet.translate((enemy ? i + 1 : i) * WIDTH, 0);
        if (enemy) sheet.scale(-1, 1);
        stamp(sheet, palette, 0, 0, EYES[mood]);
        sheet.restore();
    }
    return { sheet: sheet.canvas, offset };
}

/** Старая бровь запечена в исходной башне. Восстанавливаем под ней эмаль
 * по двум соседним полосам той же строки, сохраняя свет и фактуру листа.
 * Координаты в сетке исходного атласа 174×80. */
const CUT_PLAYER = [
    [16, 90, 101],
    [23, 85, 109],
    [33, 86, 138],
    [42, 91, 138],
    [49, 92, 132],
    [55, 99, 125],
    [59, 104, 119],
];
const CUT_ENEMY = [
    [20, 82, 91],
    [26, 69, 96],
    [34, 57, 91],
    [37, 45, 91],
    [45, 45, 92],
    [51, 53, 91],
    [58, 60, 85],
    [61, 64, 80],
];

export function clearVisor(image: ImageData, enemy: boolean) {
    const data = image.data;
    const steps = enemy ? CUT_ENEMY : CUT_PLAYER;
    for (let i = 1; i < steps.length; i++) {
        const [y0, a0, b0] = steps[i - 1];
        const [y1, a1, b1] = steps[i];
        for (let y = y0; y < y1; y++) {
            const t = (y - y0) / (y1 - y0);
            const left = Math.round(a0 + (a1 - a0) * t);
            const right = Math.round(b0 + (b1 - b0) * t);
            const a = (y * image.width + left - 1) * 4;
            const b = (y * image.width + right + 1) * 4;
            for (let x = left; x <= right; x++) {
                const f = (x - left) / (right - left);
                const j = (y * image.width + x) * 4;
                const grain = ((Math.floor(x / 4) * 29 + Math.floor(y / 3) * 17) % 13) - 6;
                for (let c = 0; c < 3; c++)
                    data[j + c] = data[a + c] * (1 - f) + data[b + c] * f + grain;
            }
        }
    }
}

export function paintFace(
    ctx: CanvasRenderingContext2D,
    faces: ReturnType<typeof makeFaces>,
    mood: TExpression,
    enemy: boolean,
    small: boolean,
    left: number,
    top: number,
    width: number,
    height: number,
) {
    const span = (small ? 0.423 : 0.365) * width;
    const center = left + (enemy ? 0.399 : 0.642) * width;
    const y = top + height * (enemy ? 0.52 : 0.48);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
        faces.sheet,
        faces.offset[mood],
        0,
        WIDTH,
        HEIGHT,
        center - span * 0.5,
        y - span * 0.4,
        span,
        span * 0.8,
    );
}

// В покое оба следят за соперником. Разные периоды не дают им мигать строем.
export function lookout(t: number, enemy: boolean, reduced: boolean): TExpression {
    if (reduced) return 'watch';
    const beat = (t + (enemy ? 2.4 : 0)) % (enemy ? 5.37 : 4.12);
    if (beat > 3.19 && beat < 3.31) return 'blink';
    return beat > 2.48 && beat < 3.19 ? 'glance' : 'watch';
}
