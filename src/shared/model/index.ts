export type { TCoords } from './t-coords';
export { WORLDS, DEFAULT_WORLD, parseWorldParam, dailyWorld, type TWorld } from './t-world';
export { otherPilot, type TPilot, type TVersus, type TVersusMode } from './t-versus';
export type { TWeapon } from './t-weapon';
export { EWeaponKind, WEAPON_KIND_ORDER, WEAPON_LABELS } from './e-weapon-kind';
export type { TBattleAction, TBattleDispatch } from './t-battle-action';
export type { TBattleEvent, TBattleEventSink, TBattleOutcome, TSide } from './t-battle-event';
export {
    BOT_LEVELS,
    type TBattleBuild,
    type TBattleRules,
    type TBotLevel,
    type TCoverParts,
    type TDroneParts,
    type TWeaponParts,
    type TWeaponRules,
} from './t-battle-rules';
export {
    MUSIC_CHOICES,
    type TLocale,
    type TMusicChoice,
    type TPlayerSettings,
    type TPlayerSettingsPatch,
} from './t-player-settings';
export {
    DEFAULT_TANK_SKIN_ID,
    TANK_GEOMETRY_IDS,
    TANK_PALETTE_IDS,
    type TTankGeometryId,
    type TTankPaletteId,
    type TTankSkinId,
} from './t-tank-skin-id';
