import { EWeaponKind, type TWeaponParts } from '@/shared/model';
import { createSeededRandom } from '@/shared/lib/random';
import { buildExplosionSprite, type TExplosionSilhouette } from '../explosion-sprite';
import { WEAPON_RULES } from '../weapon-rules';
import { WEAPON_SPECS, type TWeaponSpec } from '../weapon-specs';
import { halo, stamp, surface } from './pixel-art';

// Контур каждого заряда читается и на светлом горизонте, и над тёмным лесом.
// Продольная ось маски всегда смотрит вправо. Разворот задаёт пройденный путь.
const BOMB = [
    'kkk     kkkkkkk     ',
    'krsk  kkrrhhhhhkk   ',
    'krrskkslrwhwllrrrk  ',
    ' krrkslhwkhwllhrrrk ',
    ' ksskhlrrkhhlrrrdrk ',
    '  kkksrrrkhhrddsdkdk',
    '  kooorddkhhddsddkdk',
    '  kkksdddkrrdsdddkdk',
    ' ksskssddkrrddssssk ',
    ' krrksssskrdssssskk ',
    'krdskkksskdssskkk   ',
    'krsk   kkkkkkk      ',
    'kkk                 ',
];
const BUNDLE = [
    '  kkkkkkkkkk     ',
    ' klwwqyyhhllk    ',
    ' kyyhqhrrrookk   ',
    ' koodqooookkkk   ',
    '  kkkqkkkklwllkk ',
    '    klwhqqhwhhhlk',
    '    kyyhqqyyyyrhk',
    '    koorqqorroook',
    '  kkkkkkkkkkkkkk ',
    ' klwwqyyhhllk    ',
    ' kyyhqhrrrookk   ',
    ' koorqooooddk    ',
    '  kkkkkkkkkk     ',
];
const AUGER = [
    '    kkk  kk          ',
    'kkkkkllkkkwkk        ',
    'krrkkklwkkhwkkk      ',
    'khyhkkklwkkhwlhkk    ',
    'kordkorhwhkhwhlhlkk  ',
    'koddkoorkwkkhwhkhllkk',
    'kdddkddokhhkkhlhkkssk',
    'koyokdddkslhkkslkkk  ',
    'kkkkksddkkshkkksk    ',
    '    kkkkkkkhkkk      ',
    '          kkk        ',
];

type TCharge = {
    mask: readonly string[];
    width: number;
    spacing: number;
    streak: number;
    lanes: readonly number[];
    glint: string;
    heat: string;
};

export const CHARGES: Record<TExplosionSilhouette, TCharge> = {
    burst: {
        mask: [],
        width: 2.46,
        spacing: 1,
        streak: 1.18,
        lanes: [0],
        glint: '#ffe526',
        heat: '#ff5400',
    },
    blast: {
        mask: BOMB,
        width: 2.55,
        spacing: 0.87,
        streak: 2.1,
        lanes: [0],
        glint: '#ff947b',
        heat: '#ff2510',
    },
    cluster: {
        mask: BUNDLE,
        width: 2.95,
        spacing: 0.82,
        streak: 1,
        lanes: [-1.52, 0, 1.52],
        glint: '#7cfff1',
        heat: '#ff9123',
    },
    digger: {
        mask: AUGER,
        width: 3.28,
        spacing: 0.78,
        streak: 0.65,
        lanes: [0],
        glint: '#ffce80',
        heat: '#db8340',
    },
};

type TFlame = readonly [dx: number, tilt: number, width: number, height: number, delay: number];
type TBody = {
    sleeve: readonly string[];
    flames: readonly TFlame[];
    marker: 'dot' | 'circle' | 'spread' | 'down';
    color: string;
};

// Для любого калибра один и тот же язык пламени с обложки. Меняем
// раскрытие, наклон, высоту и задержку сопел. Точки нормированы по радиусу.
export const BODIES: Record<TWeaponParts['body'], TBody> = {
    light: {
        color: '#ffc629',
        marker: 'dot',
        sleeve: [' kk ', 'kwhk', 'kyyk', 'kork', ' kd '],
        flames: [[0, 0, 1, 1, 0]],
    },
    heavy: {
        color: '#ff6045',
        marker: 'circle',
        sleeve: [
            ' kkkkkkkk ',
            'khwwlhhhlk',
            'krhhrrrrdk',
            'kdkdddkkdk',
            'krkrddkrdk',
            'kdkdddkddk',
            ' kkkkkkkk ',
        ],
        flames: [
            [-0.44, -0.65, 1.04, 0.88, 0.038],
            [0.46, 0.52, 1.08, 0.95, 0.052],
            [-0.11, -0.19, 1.2, 1.56, 0],
            [0.16, 0.25, 0.96, 1.3, 0.023],
        ],
    },
    bundle: {
        color: '#4ffbe0',
        marker: 'spread',
        sleeve: ['kkkkkkk', 'kwhhhqk', 'kqqqddk', 'kkkkkkk', 'kwhhhqk', 'kqqqddk', 'kkkkkkk'],
        flames: [
            [0, -0.2, 1.03, 0.86, 0],
            [0.14, 0.52, 0.72, 0.75, 0.041],
        ],
    },
    drill: {
        color: '#ffb162',
        marker: 'down',
        sleeve: [
            '  kk  kk  ',
            ' kwhkkwhkk',
            'kdhhkdhhdh',
            'kddhkdddhs',
            ' kddskddsk',
            '  kk  kk  ',
        ],
        flames: [],
    },
};

export function chargeColors(spec: TWeaponSpec) {
    const { glint, heat } = CHARGES[spec.silhouette];
    return {
        k: '#100c19',
        s: '#493643',
        d: '#7a2016',
        r: spec.bulletColor ?? '#c44612',
        w: '#fffff4',
        h: glint,
        l: '#fff098',
        y: spec.trail.color,
        o: heat,
        q: '#12b8c2',
    };
}

function sprite(spec: TWeaponSpec, rows: readonly string[]) {
    const ctx = surface(rows[0].length, rows.length);
    stamp(ctx, chargeColors(spec), 0, 0, rows);
    return ctx.canvas;
}

/** Пуля фугаса уже есть в основном атласе. Остальные маски и свечение
 * собираются один раз до первого выстрела, общие для обеих сторон. */
export function makeCharges() {
    return {
        burst: shotArt(WEAPON_SPECS[EWeaponKind.HighExplosive]),
        blast: shotArt(WEAPON_SPECS[EWeaponKind.Heavy]),
        cluster: shotArt(WEAPON_SPECS[EWeaponKind.Cluster]),
        digger: shotArt(WEAPON_SPECS[EWeaponKind.Digger]),
    };
}

// У бура конус заглубляется, а струи породы расходятся над точкой удара.
function earthPlume(spec: TWeaponSpec) {
    const { colors } = spec;
    const random = createSeededRandom('wow::earth');
    const { levels, size, gridRadius } = buildExplosionSprite('digger', 84);
    const half = (size - 1) / 2;
    const core = surface(size, size);
    const ramp = [
        '#27151c',
        '#472324',
        colors.edge.slice(0, 7),
        colors.mid.slice(0, 7),
        '#cc7840',
        colors.core,
        '#ffdc8a',
    ];
    for (let j = 0; j < size; j++) {
        const y = (j - half) / gridRadius;
        for (let i = 0; i < size; i++) {
            const x = (i - half) / gridRadius;
            const level = levels[j * size + i];
            const grain = random();
            let value = level / 4;
            if (y < 0) {
                const spread = 0.46 - y * 0.48;
                const plume = 0.96 - Math.abs(x) / spread + y * 0.56;
                value = plume + 0.23 * Math.cos((24 * x) / spread) + 0.24 * (grain - 0.5);
                if (y < -1.08) value += (y + 1.08) * 2;
            } else {
                if (!level) continue;
                value *= 0.86 - Math.abs(x) * 0.48;
            }
            const heat = value + 0.4 * (grain - 0.5) + 0.07 * Math.sin(j * 1.6 + i * 0.32);
            if (heat < 0.09) continue;
            core.fillStyle = ramp[Math.min(ramp.length - 1, Math.floor(heat * ramp.length))];
            core.globalAlpha = Math.min(1, heat * 2.8);
            core.fillRect(i, j, 1, 1);
        }
    }
    return core.canvas;
}

function shotArt(spec: TWeaponSpec) {
    const parts = WEAPON_RULES[spec.kind].parts;
    const body = BODIES[parts.body];
    const mask = CHARGES[spec.silhouette].mask;
    return {
        sprite: mask.length ? sprite(spec, mask) : null,
        light: halo(spec.trail.color),
        plume: parts.payload === 'earth' ? earthPlume(spec) : null,
        sleeve: sprite(spec, body.sleeve),
        flames: body.flames,
    };
}
