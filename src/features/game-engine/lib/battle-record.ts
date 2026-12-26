import type { TReplayMoveV6, TReplayV6 } from '@/entities/replays';
import type { TBattleRules } from '@/shared/model';
import type { TBattleConfig } from '../model/battle-simulation';
import { stockArsenal } from './weapon-rules';

/** Снимок принятых ходов BattleEvents. Второй ленты команд в отрисовке нет. */
export function battleRecord(
    { width, height, insets, mode, seed, botLevel }: TBattleConfig,
    rules: TBattleRules,
    moves: readonly TReplayMoveV6[],
): TReplayV6 {
    const common = {
        version: 6 as const,
        rulesVersion: rules.version,
        arsenal: { player: stockArsenal(rules), enemy: stockArsenal(rules) },
        width,
        height,
        insets: { ...insets },
        moves,
    };
    return mode === 'daily'
        ? { ...common, seed: String(seed), mode, botLevel: 1 }
        : { ...common, seed, mode, botLevel };
}
