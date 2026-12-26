import { createSeededRandom } from '@/shared/lib/random';
import type { TWorld } from '@/shared/model';
import { computeWorldScale, WORLD_UNITS } from './world-scale';

type TSample = (x: number) => number;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
function smooth(x: number) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
}

/** Ключевые точки в долях ширины и доступной высоты. Вычисляем один раз
 * перед стартом, бот и снаряд далее читают те же целые столбцы Ground. */
function profile(world: Exclude<TWorld, 'mountains'>, seed: string | number): TSample {
    const random = createSeededRandom(seed + '::relief:' + world);
    const drift = random() * 0.1 - 0.05;
    switch (world) {
        case 'desert': {
            const count = 3 + random();
            const crest = 0.57 + random() * 0.16;
            const dunes = Array.from({ length: 6 }, () => 0.49 + random() * 0.36);
            return (x) => {
                const u = (x + 0.06 + drift) * count;
                const f = u - Math.floor(u);
                const slope = f < crest ? f / crest : (1 - f) / (1 - crest);
                return 0.12 + smooth(slope) * dunes[Math.floor(u)];
            };
        }
        case 'winter': {
            const shelves = Array.from(
                { length: 8 },
                (_, i) => (i % 2 ? 0.15 : 0.58) + random() * 0.27,
            );
            return (x) => {
                const u = 6 * (x + 0.05 + drift);
                const i = Math.floor(u);
                const snow = smooth((u - i - 0.26) * 2.1);
                return shelves[i] + (shelves[i + 1] - shelves[i]) * snow;
            };
        }
        case 'city': {
            const roofs = Array.from(
                { length: 12 },
                (_, i) => 0.1 + (Math.floor(random() * 4) + (i % 2 ? 2 : 0)) * 0.14,
            );
            return (x) => roofs[Math.floor((x + 0.05 + drift) * 10)];
        }
        case 'moon': {
            const bowls = Array.from({ length: 6 }, (_, i) => ({
                center: (i + 0.2 + random() * 0.6) / 6,
                radius: 0.048 + random() * 0.065,
                depth: 0.31 + random() * 0.29,
            }));
            return (x) => {
                let h = 0.64 + drift * x;
                for (const bowl of bowls) {
                    const d = Math.abs(x - bowl.center) / bowl.radius;
                    if (d < 1) h -= bowl.depth * (1 - d * d);
                    if (d > 0.82 && d < 1.18) h += 0.14 * (1 - Math.abs(d - 1) / 0.18);
                }
                return h;
            };
        }
        case 'volcano': {
            const vents = Array.from({ length: 33 }, () => random() * 0.15);
            return (x) => {
                const d = Math.abs(x - 0.51 - drift);
                const i = Math.floor(x * 32);
                const rock = vents[i] + (vents[i + 1] - vents[i]) * (x * 32 - i);
                return (
                    0.12 +
                    rock +
                    Math.max(0, 0.72 - Math.abs(d - 0.077) * 2.48) -
                    Math.max(0, 0.45 - d * 6.5)
                );
            };
        }
    }
}

export function shapeTerrain(
    heights: number[],
    min: number,
    max: number,
    world: TWorld,
    seed: string | number,
) {
    if (world === 'mountains') return;
    const width = heights.length;
    const sample = profile(world, seed);
    // В портретной ориентации стенка высотой с половину экрана запирала бы
    // танк. Ограничиваем перепад шириной поля, оставляя место для навеса.
    const span = Math.min(max - min, width * 0.19);
    const base = min + (max - min - span) * 0.5;
    const body = WORLD_UNITS.tankWidth * computeWorldScale(width);
    const starts = [Math.trunc(width / 4) + body / 2, Math.trunc((width * 3) / 4) + body / 2];
    const pads = starts.map((start) => clamp(sample(start / width)));
    for (let x = 0; x < width; x++) {
        const side = x < width / 2 ? 0 : 1;
        const distance = Math.abs(x - starts[side]) / body;
        // На старте оба ствола свободны. Крыша под танком цельная,
        // на природном склоне участок плавно переходит в исходную породу.
        const h = clamp(sample(x / width));
        const pad = pads[side];
        const mix =
            world === 'city' ? (distance >= 0.98 ? 1 : 0) : smooth((distance - 0.61) / 0.85);
        heights[x] = Math.floor(base + span * (pad + (h - pad) * mix));
    }
}
