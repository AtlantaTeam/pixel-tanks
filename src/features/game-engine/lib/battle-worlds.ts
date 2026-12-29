import { DEFAULT_WORLD, type TWorld } from '@/shared/model';
import type { TWorldArt } from './wow/worlds/t-world-art';

// Порядок карусели независим от чисел в записи боя. Новый мир попадает
// на главную вместе с загрузчиком собственной графики.
const SCENES = {
    mountains: async () => undefined,
    moon: async () => (await import('./wow/worlds/moon/moon')).moon,
    city: async () => (await import('./wow/worlds/city/city')).city,
} satisfies Partial<Record<TWorld, () => Promise<TWorldArt | undefined>>>;

export type TPaintedWorld = keyof typeof SCENES;
export const PAINTED_WORLDS = Object.keys(SCENES) as TPaintedWorld[];

export function paintedWorld(world: TWorld): TPaintedWorld {
    return Object.hasOwn(SCENES, world) ? (world as TPaintedWorld) : DEFAULT_WORLD;
}

export function changeWorld(world: TWorld, step = 1) {
    const n = PAINTED_WORLDS.length;
    return PAINTED_WORLDS[(PAINTED_WORLDS.indexOf(paintedWorld(world)) + step + n) % n];
}

export async function loadWorldArt(world: TWorld): Promise<TWorldArt | undefined> {
    // Даже при недоступном модуле запись, высоты и правила остаются
    // исходными. Запасной рисунок — горы на фактическом рельефе.
    return SCENES[paintedWorld(world)]().catch(() => undefined);
}
