import type { TReplayMoveV6, TReplayV6 } from '@/entities/replays';
import { DEFAULT_WORLD, type TBattleRules } from '@/shared/model';
import type { TBattleConfig } from '../model/battle-simulation';
import { stockArsenal } from './weapon-rules';

/** Снимок принятых ходов BattleEvents. Второй ленты команд в отрисовке нет. */
export function battleRecord(
    config: TBattleConfig,
    rules: TBattleRules,
    moves: readonly TReplayMoveV6[],
): TReplayV6 {
    const { width, height, insets, mode, seed, botLevel, world } = config;
    const common = {
        version: 6 as const,
        rulesVersion: rules.version,
        arsenal: { player: stockArsenal(rules), enemy: stockArsenal(rules) },
        width,
        height,
        insets: { ...insets },
        moves,
        ...(world && world !== DEFAULT_WORLD ? { world } : {}),
    };
    if (mode === 'duel' || mode === 'team')
        return { ...common, seed, mode, botLevel, first: config.first, assist: config.assist };
    return mode === 'daily'
        ? { ...common, seed: String(seed), mode, botLevel: 1 }
        : { ...common, seed, mode, botLevel };
}
