import { createSeededRandom } from '@/shared/lib/random';
import { EWeaponKind, type TBotLevel } from '@/shared/model';
import {
    launchDirection,
    emptyLanding,
    traceShot,
    type TBattleField,
    type TLanding,
} from './battle-shot';
import { shotDamage, WEAPON_RULES } from './weapon-rules';

export type TBotContext = Readonly<{
    field: TBattleField;
    seed: string | number;
    level: TBotLevel;
    /** Номер выстрела этой стороны с нуля. */
    round: number;
    hp: number;
    targetHp: number;
    /** Пустые слоты сохраняют своё место. */
    slots: readonly (EWeaponKind | null)[];
}>;

export type TBotShot = Readonly<{
    angle: number;
    power: number;
    slot: number;
    weapon: EWeaponKind;
}>;

// Ошибка оценки дальности в единицах поля. Новобранец долго ищет
// дистанцию, стрелок быстро берёт в вилку, Терминатор стреляет на добивание.
const AIM_ERROR: Record<TBotLevel, readonly number[]> = {
    1: [185, 150, 124, 101, 83, 60, 35],
    3: [160, 121, 86, 67, 48, 29, 25],
    5: [134, 90, 69, 43, 33, 23, 14],
};

// Доля градуса уводит скорости от целочисленных границ отсечения dx/dy.
const ANGLES = Array.from({ length: 88 }, (_, i) => {
    const radians = ((i + 0.375) * Math.PI) / 180;
    return { radians, ...launchDirection(radians) };
});

function rangeError({ seed, level, round, field }: TBotContext): number {
    const random = createSeededRandom(seed + '::range');
    const sign = (random() < 0.5 ? -1 : 1) * (round % 2 ? -1 : 1);
    const spread = 0.62 + random() * 0.76;
    const steps = AIM_ERROR[level];
    return sign * spread * steps[Math.min(round, steps.length - 1)] * field.scale;
}

/** Позиционный манёвр перед наведением. Не переезжаем врага, за край или
 * в отвесную яму. У стрелка приоритет укрытия, у Терминатора — чистый выход
 * ствола. Новобранец отступает лишь при угрозе добивания. */
export function chooseBotMove(context: TBotContext, movesMade: number): number {
    const { field, level, round, hp } = context;
    if (movesMade >= (level === 5 ? 2 : 1) || round === 0 || (level === 1 && hp > 33)) return 0;
    const { shooter, target, scale, width, heights } = field;
    const towards = Math.sign(target.x - shooter.x);
    const gap = Math.abs(shooter.x - target.x);
    const step = 2 * Math.round(54 * scale);
    const quality = (x: number) => {
        const pos = Math.round(x);
        const mid = heights[pos];
        const rise = heights[pos + towards * Math.round(52 * scale)] - mid;
        const tilt = Math.abs(
            heights[pos - Math.round(20 * scale)] - heights[pos + Math.round(20 * scale)],
        );
        const shelter = Math.min(20 * scale, rise) - 0.65 * Math.max(0, rise - 25 * scale);
        return (level === 5 ? mid * 0.35 : -mid * 0.23) + shelter - tilt * 0.46;
    };
    let best = quality(shooter.x) + 10 * scale;
    let delta = 0;
    for (const move of [-step, step]) {
        const x = shooter.x + move;
        if (x < 62 * scale || x > width - 62 * scale || move * towards > gap - 138 * scale)
            continue;
        const score = quality(x);
        if (score > best) {
            best = score;
            delta = move;
        }
    }
    return delta;
}

// Выбираем минимально достаточную цену добивания. Для непрямого
// попадания ценнее широкий фронт и радиус, для прямого — пробитие.
function selectSlot(context: TBotContext, impact: TLanding): number {
    const { slots, targetHp, field, round, level } = context;
    const { x, y, direct } = impact;
    let best = -Infinity;
    let slot = -1;
    for (let i = 0; i < slots.length; i++) {
        const kind = slots[i];
        if (!kind) continue;
        const rule = WEAPON_RULES[kind];
        const dealt = shotDamage(rule, x, y, field.scale, field.target, direct === 'target');
        const risk = shotDamage(rule, x, y, field.scale, field.shooter, direct === 'self');
        const reserve = rule.ammo === 1 ? 9 : rule.ammo === 2 ? 3 : 0;
        const opener =
            round === 0 && kind === (level === 3 ? EWeaponKind.Cluster : EWeaponKind.HighExplosive);
        const finisher = dealt >= targetHp ? 80 : 0;
        const score = Math.min(targetHp, dealt) + finisher - reserve - risk * 2 + (opener ? 55 : 0);
        if (score > best) {
            slot = i;
            best = score;
        }
    }
    return slot;
}

/** Поиск работает и на сервере. Не трогает боевой генератор, боезапас
 * и геометрию мира. Пустой арсенал не превращается в даровой фугас. */
export function chooseBotShot(context: TBotContext): TBotShot | null {
    if (!context.slots.some(Boolean)) return null;
    const { field, level, round } = context;
    const sign = field.target.x > field.shooter.x ? 1 : -1;
    const error = rangeError(context);
    const desired = Math.max(5, Math.min(field.width - 5, field.target.x + error));
    const probe = emptyLanding();
    const landing = emptyLanding();
    let angle = 0;
    let power = 0;
    let best = Infinity;
    const step = level === 1 ? 3 : level === 3 ? 2 : 1;
    for (let i = 4; i < ANGLES.length; i += step) {
        const dir = ANGLES[i];
        for (let strength = 3; strength <= 20; strength++) {
            traceShot(field, sign * dir.cos, -dir.sin, strength, probe);
            const dx = Math.abs(probe.x - desired) / field.scale;
            const dy = Math.abs(probe.y - field.target.y) / field.scale;
            const self =
                probe.direct === 'self' || Math.abs(probe.x - field.shooter.x) < 70 * field.scale;
            const direct = probe.direct === 'target';
            const opening = direct && round === 0 ? 240 : 0;
            const precision = direct && round > 0 && Math.abs(error) < 48 * field.scale ? 48 : 0;
            const arc = Math.abs(i - (level === 1 ? 48 : level === 3 ? 57 : 31));
            const score =
                dx +
                dy * 0.19 +
                probe.bounces * (level === 5 ? 7 : 28) +
                (self ? 600 : 0) +
                opening -
                precision +
                arc * 0.09 +
                probe.ticks * 0.015;
            if (score >= best) continue;
            best = score;
            Object.assign(landing, probe);
            angle = sign > 0 ? -dir.radians : Math.PI + dir.radians;
            power = strength;
        }
    }
    const slot = selectSlot(context, landing);
    const weapon = context.slots[slot];
    return weapon ? { slot, angle, power, weapon } : null;
}
