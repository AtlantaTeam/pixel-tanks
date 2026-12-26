/**
 * Только для расчёта v2. Одни и те же операции float64 в Node и браузерах.
 * У платформенных функций достаточно расхождения в один младший бит перед
 * усечением скорости, чтобы полёт разошёлся на целый пиксель за тик.
 */
const QUARTER_TURN = Math.PI / 2;

/** Угол в радианах. Отражения и вычитание π/4 сужают ряд atan до |x| ≤ √2 − 1. */
export function battleAtan2(y: number, x: number): number {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    if (ax === 0 && ay === 0) return 0;
    const ratio = ay > ax ? ax / ay : ay / ax;
    const shift = ratio > 0.41421356237309503;
    const t = shift ? (ratio - 1) / (ratio + 1) : ratio;
    const square = t * t;
    let sum = 0;
    for (let i = 43; i >= 1; i -= 2) sum = 1 / i - square * sum;
    let angle = (shift ? Math.PI / 4 : 0) + t * sum;
    if (ay > ax) angle = QUARTER_TURN - angle;
    if (x < 0) angle = Math.PI - angle;
    return y < 0 || Object.is(y, -0) ? -angle : angle;
}

/** Метод Ньютона с начальным приближением, кратным степени двух. */
export function battleSqrt(value: number): number {
    if (value < 0) return NaN;
    if (value === 0 || !Number.isFinite(value)) return value;
    let root = 1;
    while (root * root < value) root *= 2;
    while (root * root > 4 * value) root /= 2;
    for (let i = 0; i < 7; i++) root = (root + value / root) / 2;
    return root;
}
