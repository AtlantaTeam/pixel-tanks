import { battleSqrt } from './battle-math';
import {
    EWeaponKind,
    WEAPON_KIND_ORDER,
    type TBattleRules,
    type TBotLevel,
    type TWeaponParts,
    type TWeaponRules,
} from '@/shared/model';

type TDamage = TWeaponRules['damage'];

// Корпус отвечает за точность прямого удара, начинка — за волну.
// У связки три зоны действия с отдельными центрами и общим пределом урона.
const PENETRATION = { light: 34, heavy: 44, bundle: 29, drill: 49 } as const;
const BLAST = {
    fire: { splash: 24, radius: 78 },
    blast: { splash: 36, radius: 116 },
    earth: { splash: 17, radius: 38 },
} as const;

function charge(
    body: TWeaponParts['body'],
    payload: keyof typeof BLAST,
    trick: TWeaponParts['trick'],
    ammo: number,
): TWeaponRules {
    return {
        parts: { body, payload, trick },
        ammo,
        damage: { direct: PENETRATION[body], ...BLAST[payload] },
    };
}

export const WEAPON_RULES: TBattleRules['weapons'] = {
    [EWeaponKind.HighExplosive]: charge('light', 'fire', 'none', 3),
    [EWeaponKind.Heavy]: charge('heavy', 'blast', 'none', 1),
    [EWeaponKind.Cluster]: charge('bundle', 'fire', 'split', 2),
    [EWeaponKind.Digger]: charge('drill', 'earth', 'none', 1),
};

export function battleRules(botLevel: TBotLevel = 1): TBattleRules {
    return { version: 2, botLevel, weapons: WEAPON_RULES, drones: [], covers: [] };
}

/** Сначала один экземпляр каждого типа, затем запас. Слот не сдвигается
 * при расходе соседнего боеприпаса. */
export function stockArsenal(rules: TBattleRules = battleRules()): EWeaponKind[] {
    const slots: EWeaponKind[] = [];
    for (let copy = 0; ; copy++) {
        const start = slots.length;
        for (const kind of WEAPON_KIND_ORDER) {
            if (rules.weapons[kind].ammo > copy) slots.push(kind);
        }
        if (slots.length === start) return slots;
    }
}

/** Расстояние от взрыва до ближайшей точки брони в мировых единицах.
 * Сила выстрела и сторона стрелка в формулу не входят.
 * На внешней границе непрямой урон непрерывно падает до нуля. */
export function calculateDamage(damage: TDamage, distance: number, direct: boolean): number {
    if (direct) return damage.direct;
    if (!Number.isFinite(distance) || distance < 0 || distance >= damage.radius) return 0;
    const t = distance / damage.radius;
    return Math.round(damage.splash * (1 - t * t * (3 - 2 * t)));
}

export type TArmorBox = Readonly<{
    x: number;
    y: number;
    halfWidth: number;
    halfHeight: number;
    axisX: number;
    axisY: number;
}>;

// Обратный поворот единичным вектором опорной прямой. Координаты центра
// и полуоси задаёт расчёт боя. DOM, камера и масштаб дисплея не нужны.
export function distanceToArmor(x: number, y: number, box: TArmorBox): number {
    const dx = x - box.x;
    const dy = y - box.y;
    const u = Math.max(0, Math.abs(dx * box.axisX + dy * box.axisY) - box.halfWidth);
    const v = Math.max(0, Math.abs(dy * box.axisX - dx * box.axisY) - box.halfHeight);
    return battleSqrt(u * u + v * v);
}

/** Один выстрел разрешается по положению ДО осыпания. У кластера
 * учитывается ближайший очаг, последующие не могут ещё раз снять HP. */
export function shotDamage(
    weapon: TWeaponRules,
    x: number,
    y: number,
    scale: number,
    target: TArmorBox,
    direct: boolean,
): number {
    if (!(scale > 0) || !Number.isFinite(scale)) return 0;
    let distance = distanceToArmor(x, y, target);
    if (!direct && weapon.parts.trick === 'split') {
        const shift = 40 * scale;
        distance = Math.min(
            distance,
            distanceToArmor(x - shift, y, target),
            distanceToArmor(x + shift, y, target),
        );
    }
    return calculateDamage(weapon.damage, distance / scale, direct);
}
