import { battleSqrt } from './battle-math';
import { advanceProjectile } from './bullet-physics';
import type { TArmorBox } from './weapon-rules';
import { WORLD_UNITS } from './world-scale';

export type TBattleField = Readonly<{
    width: number;
    height: number;
    heights: readonly number[];
    scale: number;
    wind: number;
    gunX: number;
    gunY: number;
    shooter: TArmorBox;
    target: TArmorBox;
}>;

export type TLanding = {
    x: number;
    y: number;
    dx: number;
    dy: number;
    ticks: number;
    bounces: number;
    direct: 'self' | 'target' | null;
};

export const emptyLanding = (): TLanding => ({
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    ticks: 0,
    bounces: 0,
    direct: null,
});

export const MAX_TRACE_TICKS = 1200;

export function insideArmor(x: number, y: number, box: TArmorBox): boolean {
    const dx = x - box.x;
    const dy = y - box.y;
    return (
        Math.abs(dx * box.axisX + dy * box.axisY) <= box.halfWidth &&
        Math.abs(dy * box.axisX - dx * box.axisY) <= box.halfHeight
    );
}

/**
 * Стены и грунт v2 общие для снаряда и пристрелки. Координаты после шага
 * целые, радиус бывает дробным. У потолка усечение может снова вынести
 * центр за край, хотя снаряд уже летит вниз. Возвращаем его на границу,
 * а скорость отражаем только при движении наружу.
 */
export function hitBattleTerrain(
    shot: Pick<TLanding, 'x' | 'y' | 'dx' | 'dy' | 'bounces'>,
    radius: number,
    width: number,
    height: number,
    heights: readonly number[],
): boolean {
    if (shot.x < radius || shot.x + radius > width) {
        const left = shot.x < radius;
        shot.x = left ? radius : width - radius;
        if (left ? shot.dx < 0 : shot.dx > 0) {
            shot.dx *= -1;
            shot.bounces++;
        }
    }
    if (shot.y < radius) {
        shot.y = radius;
        if (shot.dy < 0) {
            shot.dy *= -1;
            shot.bounces++;
        }
    }
    return shot.y > height || height - shot.y - radius <= heights[shot.x | 0];
}

/** Виртуальная пристрелка без Canvas. Шаг и порядок отражения те же, что
 * в Bullet. Один буфер на весь поиск. Угадывать будущее осыпание не нужно,
 * бот принимает решение только после остановки грунта. */
export function traceShot(
    field: TBattleField,
    cos: number,
    sin: number,
    power: number,
    out: TLanding,
    path?: Float32Array,
): void {
    const { width, height, heights, scale, wind, target, shooter } = field;
    const length = WORLD_UNITS.gunpointWidth * scale;
    const radius = WORLD_UNITS.bulletRadius * scale;
    out.x = field.gunX + length * cos;
    out.y = field.gunY + length * sin;
    out.dx = (power * cos) | 0;
    out.dy = (power * sin) | 0;
    out.bounces = 0;
    out.direct = null;
    out.ticks = 0;
    while (out.ticks < MAX_TRACE_TICKS) {
        advanceProjectile(out, wind, out.y + radius < height);
        if (path && out.ticks * 2 + 1 < path.length) {
            path[out.ticks * 2] = out.x;
            path[out.ticks * 2 + 1] = out.y;
        }
        out.ticks++;
        if (insideArmor(out.x, out.y, target)) out.direct = 'target';
        if (insideArmor(out.x, out.y, shooter)) out.direct = 'self';
        if (out.direct) return;
        if (hitBattleTerrain(out, radius, width, height, heights)) return;
    }
}

export type TBattlePose = {
    x: number;
    y: number;
    halfWidth: number;
    halfHeight: number;
    axisX: number;
    axisY: number;
    bottom: number;
    gunX: number;
    gunY: number;
};

export function emptyPose(): TBattlePose {
    return {
        x: 0,
        y: 0,
        axisX: 1,
        axisY: 0,
        bottom: 0,
        halfWidth: 0,
        halfHeight: 0,
        gunX: 0,
        gunY: 0,
    };
}

/** Одна опорная линия для брони, катков и хитбокса. У края воронки гусеница
 * опирается на верхнюю точку, не повторяя отвесную стенку. */
export function settlePose(
    heights: readonly number[],
    height: number,
    x: number,
    scale: number,
    pose: TBattlePose,
): void {
    const w = WORLD_UNITS.tankWidth * scale;
    const origin = (x | 0) + w / 2;
    const half = 0.41 * w;
    const rise =
        heights[Math.max(0, Math.round(origin - half))] -
        heights[Math.min(heights.length - 1, Math.round(origin + half))];
    // Если середина опиралась бы на воздух, смещаем точку опоры к бровке
    // склона. Это же смещение получают ствол, хитбокс и виртуальная пристрелка.
    const shift = Math.min(half, Math.max(0, Math.abs(rise) - 0.65 * w) * 0.49);
    const cx = Math.max(w / 2, Math.min(heights.length - w / 2, origin - Math.sign(rise) * shift));
    const left = Math.max(0, Math.round(cx - half));
    const right = Math.min(heights.length - 1, Math.round(cx + half));
    const slope = Math.max(
        -0.67,
        Math.min(0.67, (heights[left] - heights[right]) / Math.max(1, right - left)),
    );
    const u = 1 / battleSqrt(1 + slope * slope);
    const v = u * slope;
    let y = height;
    const track = half * u;
    for (let i = left; i <= right; i++) {
        const dx = i - cx;
        if (Math.abs(dx) > track) continue;
        y = Math.min(y, height - heights[i] - dx * slope);
    }
    pose.bottom = Math.round(y);
    pose.halfWidth = w / 2;
    pose.halfHeight = (WORLD_UNITS.tankHeight * scale) / 2;
    pose.x = cx + v * pose.halfHeight;
    pose.y = pose.bottom - u * pose.halfHeight;
    pose.axisX = u;
    pose.axisY = v;
    pose.gunX = Math.floor(cx + v * WORLD_UNITS.gunpointDeltaY * scale);
    pose.gunY = Math.floor(pose.bottom - u * WORLD_UNITS.gunpointDeltaY * scale);
}

/** Единичное направление пуска для правил v2. Одна реализация для клиента
 * и Node. Две части π/2 сохраняют точность приведения в интервал ±π/4.
 * Вблизи 30° ошибка последнего разряда способна сдвинуть целую скорость.
 * Степенные ряды сворачиваем от старших членов по общей схеме Горнера. */
export function launchDirection(angle: number) {
    const quadrant = Math.round(angle / (Math.PI / 2));
    const x = angle - quadrant * 1.5707963267341256 - quadrant * 6.077100506506192e-11;
    const square = x * x;
    let odd = 1;
    let even = 1;
    for (let k = 20; k >= 4; k -= 2) {
        odd = 1 - (odd * square) / (k * (k + 1));
        even = 1 - (even * square) / (k * (k - 1));
    }
    const s = x - (x * square * odd) / 6;
    const c = 1 - (square * even) / 2;
    switch (quadrant & 3) {
        case 1:
            return { cos: -s, sin: c };
        case 2:
            return { cos: -c, sin: -s };
        case 3:
            return { cos: s, sin: -c };
        default:
            return { cos: c, sin: s };
    }
}
