import type { EWeaponKind } from './e-weapon-kind';

export const BOT_LEVELS = [1, 3, 5] as const;
export type TBotLevel = (typeof BOT_LEVELS)[number];

type TPayloadKind = 'fire' | 'blast' | 'earth' | 'ice' | 'sticky';

export type TWeaponParts = Readonly<{
    body: 'light' | 'heavy' | 'bundle' | 'drill';
    payload: TPayloadKind;
    trick: 'none' | 'bounce' | 'split' | 'delay' | 'aftershock';
}>;

export type TDroneParts = Readonly<{
    body: 'light' | 'heavy';
    cargo: TPayloadKind;
    behavior: 'hover' | 'dive' | 'bypass' | 'guard';
}>;

export type TCoverParts = Readonly<{
    shape: 'bank' | 'bunker' | 'net';
    material: 'earth' | 'armor' | 'ice' | 'spring';
}>;

/** Сборка игрока задаёт только детали и оформление. Параметры рассчитываются по правилам. */
export type TBattleBuild = Readonly<
    { version: 1; name: string; color: string } & (
        | { kind: 'weapon'; parts: TWeaponParts }
        | { kind: 'drone'; parts: TDroneParts }
        | { kind: 'cover'; parts: TCoverParts }
    )
>;

export type TWeaponRules = Readonly<{
    parts: TWeaponParts;
    ammo: number;
    /** Прямой и максимальный непрямой урон в HP, радиус в мировых единицах. */
    damage: Readonly<{ direct: number; splash: number; radius: number }>;
}>;

/** Доверенные правила нового боя. Старые записи остаются на прежнем расчёте. */
export type TBattleRules = Readonly<{
    version: 2;
    botLevel: TBotLevel;
    weapons: Readonly<Record<EWeaponKind, TWeaponRules>>;
    drones: readonly TDroneParts[];
    covers: readonly TCoverParts[];
}>;
