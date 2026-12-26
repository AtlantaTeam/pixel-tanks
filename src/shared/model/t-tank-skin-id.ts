/** Силуэты корпуса и ствола. Прототип heavy — docs/game-visuals/svg-proto/hull-heavy.svg. */
export const TANK_GEOMETRY_IDS = ['classic', 'heavy'] as const;
export const TANK_PALETTE_IDS = ['verdant', 'crimson', 'amber'] as const;

export type TTankGeometryId = (typeof TANK_GEOMETRY_IDS)[number];
export type TTankPaletteId = (typeof TANK_PALETTE_IDS)[number];
/** Общий ключ реестра скинов, кэша отрисовки и настроек игрока. */
export type TTankSkinId = `${TTankGeometryId}-${TTankPaletteId}`;

export const DEFAULT_TANK_SKIN_ID: TTankSkinId = 'classic-verdant';
