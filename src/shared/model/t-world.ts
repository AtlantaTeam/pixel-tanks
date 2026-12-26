/** Позиция мира записана в v6 и определяет очередь «Боя дня». */
export const WORLDS = ['mountains', 'desert', 'winter', 'city', 'moon', 'volcano'] as const;
export type TWorld = (typeof WORLDS)[number];
export const DEFAULT_WORLD = 'mountains';

export function parseWorldParam(value: unknown): TWorld {
    return WORLDS.find((world) => value === world) ?? DEFAULT_WORLD;
}

export function dailyWorld(seed: string): TWorld {
    if (!/^daily-\d{4}-\d{2}-\d{2}$/.test(seed)) return DEFAULT_WORLD;
    const time = Date.parse(seed.slice(6) + 'T00:00:00.000Z');
    if (!Number.isFinite(time)) return DEFAULT_WORLD;
    const day = time / 86_400_000;
    return WORLDS[((day % WORLDS.length) + WORLDS.length) % WORLDS.length];
}
