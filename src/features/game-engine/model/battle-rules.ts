import type { TWeapon } from '@/shared/model';
export { dealBattleWeapons } from '../lib/battle-round';

export { battleRules, stockArsenal as battleArsenal } from '../lib/weapon-rules';
export const BATTLE_STEP_MS = 15;
export const MOVE_DISTANCE = 150;

/** id остаётся совместимым с палубой. Индекс в начальном арсенале хранится до конца. */
export const weaponSlot = (weapon: TWeapon) => Math.trunc(weapon.id / 2);
