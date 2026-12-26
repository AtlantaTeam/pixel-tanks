import { EWeaponKind } from '@/shared/model';
import { createSeededRandom } from '@/shared/lib/random';
import { buildExplosionSprite, type TExplosionSilhouette } from '../explosion-sprite';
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

function shell(spec: TWeaponSpec) {
    const { mask, glint, heat } = CHARGES[spec.silhouette];
    if (!mask.length) return null;
    const ctx = surface(mask[0].length, mask.length);
    stamp(
        ctx,
        {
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
        },
        0,
        0,
        mask,
    );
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

// Основа та же, что у обычного взрыва. Разделяем фронт и обод ударной
// волны, чтобы обод мог обогнать огонь. Столб земли растёт над конусом.
function shockFront(spec: TWeaponSpec) {
    const { silhouette, colors, groundColumn } = spec;
    if (silhouette === 'burst') return null;
    const random = createSeededRandom('wow::' + silhouette);
    const { levels, size, gridRadius } = buildExplosionSprite(silhouette, 84);
    const half = (size - 1) / 2;
    const core = surface(size, size);
    const rim = silhouette === 'blast' ? surface(size, size) : null;
    const ramp = groundColumn
        ? [
              '#27151c',
              '#472324',
              colors.edge.slice(0, 7),
              colors.mid.slice(0, 7),
              '#cc7840',
              colors.core,
              '#ffdc8a',
          ]
        : [
              '#71141b',
              '#a32112',
              colors.mid.slice(0, 7),
              '#ff6b10',
              colors.core.slice(0, 7),
              '#fff590',
              '#ffffe6',
          ];
    for (let j = 0; j < size; j++) {
        const y = (j - half) / gridRadius;
        for (let i = 0; i < size; i++) {
            const x = (i - half) / gridRadius;
            const level = levels[j * size + i];
            const d = Math.hypot(x, y);
            const grain = random();
            if (rim && Math.round(d * gridRadius) > gridRadius && level) {
                rim.fillStyle = grain > 0.6 ? '#fff993' : '#ff962e';
                rim.fillRect(i, j, 1, 1);
                continue;
            }

            // Фактура с небольшими разрывами у края. У кластера — неровные
            // округлые лепестки. В выбросе земли — прожилки вдоль оси бура.
            let value = level / 4;
            if (groundColumn && y < 0) {
                const spread = 0.46 - y * 0.48;
                const plume = 0.96 - Math.abs(x) / spread + y * 0.56;
                value = plume + 0.23 * Math.cos((24 * x) / spread) + 0.24 * (grain - 0.5);
                if (y < -1.08) value += (y + 1.08) * 2;
            } else if (groundColumn) {
                value *= 0.86 - Math.abs(x) * 0.48;
            } else if (silhouette === 'cluster') {
                value += 0.11 * Math.sin(9 * Math.atan2(y, x) + d * 2);
            }
            if (!level && !(groundColumn && y < 0)) continue;
            const heat = value + 0.4 * (grain - 0.5) + 0.07 * Math.sin(j * 1.6 + i * 0.32);
            if (heat < 0.09) continue;
            core.fillStyle = ramp[Math.min(ramp.length - 1, Math.floor(heat * ramp.length))];
            core.globalAlpha = Math.min(1, heat * 2.8);
            core.fillRect(i, j, 1, 1);
        }
    }
    return { core: core.canvas, rim: rim?.canvas };
}

function shotArt(spec: TWeaponSpec) {
    return { sprite: shell(spec), light: halo(spec.trail.color), front: shockFront(spec) };
}
