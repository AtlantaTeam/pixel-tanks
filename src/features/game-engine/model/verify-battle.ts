import { decodeReplayV6, type TReplayV6 } from '@/entities/replays';
import { DAILY_SEED_PATTERN, MOVE_BUDGET } from '@/shared/config';
import { dailyWorld } from '@/shared/model';
import { battleArsenal, battleRules } from './battle-rules';
import { BattleSimulation } from './battle-simulation';

export type TBattleResult = NonNullable<BattleSimulation['result']>;

/** Рейтинг принимает только штатный арсенал обеих сторон в исходном порядке. */
export function hasStandardRules(replay: TReplayV6): boolean {
    if (replay.mode !== 'standard' && replay.mode !== 'daily') return false;
    const daily = typeof replay.seed === 'string' && DAILY_SEED_PATTERN.test(replay.seed);
    if (daily !== (replay.mode === 'daily') || (daily && replay.botLevel !== 1)) return false;
    // У старых v6 нет поля мира. Их по-прежнему можно смотреть в Горах.
    // Для зачисления очков submitVerifiedDaily сверяет также этот случай.
    if (replay.mode === 'daily' && replay.world && replay.world !== dailyWorld(replay.seed))
        return false;
    return (
        replay.moves.length <= MOVE_BUDGET + replay.arsenal.player.length && hasStockArsenal(replay)
    );
}

/** Формат палубы при просмотре. Не присваивает очков и не запускает симуляцию. */
export function hasStockArsenal(replay: TReplayV6) {
    const rules = battleRules(replay.botLevel);
    if (replay.rulesVersion !== rules.version) return false;
    const slots = battleArsenal(rules);
    return [replay.arsenal.player, replay.arsenal.enemy].every(
        (items) =>
            items.length === slots.length && slots.every((expected, i) => items[i] === expected),
    );
}

/** Вход сервера — только код. Поддельный, недоигранный или продолженный после конца бой не даёт результата. */
function recalculate(replay: TReplayV6 | null): TBattleResult | null {
    if (
        !replay ||
        (replay.mode !== 'standard' && replay.mode !== 'daily') ||
        !hasStandardRules(replay)
    )
        return null;
    const battle = new BattleSimulation(replay);
    let remainingSteps = 20_000;
    for (const move of replay.moves) {
        if (!battle.play(move)) return null;
        while (!battle.ready && battle.stage !== 'over') {
            if (--remainingSteps < 0) return null;
            battle.step();
        }
    }
    return battle.result;
}

export function verifyBattle(code: string): TBattleResult | null {
    return recalculate(decodeReplayV6(code));
}

/** Для вызова передаём только стартовые условия проверенного боя. Тип сида
 * и геометрия сохраняются, даже если друг открыл запись на другом экране. */
export function battleChallenge(code: string) {
    const replay = decodeReplayV6(code);
    if (!replay || !recalculate(replay)) return null;
    const { seed, width, height, insets, botLevel, world } = replay;
    return { seed, field: { width, height, insets }, botLevel, ...(world ? { world } : {}) };
}
export type TBattleChallenge = NonNullable<ReturnType<typeof battleChallenge>>;
