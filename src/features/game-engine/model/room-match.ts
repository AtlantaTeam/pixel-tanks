import type { TRoomDecision, TRoomMove } from '@/entities/rooms';
import { encodeReplayV6 } from '@/entities/replays';
import { BattleSimulation } from './battle-simulation';

/** Восстановление по журналу общее для сервера и возвращающегося зрителя. */
export function catchUp(battle: BattleSimulation, moves: readonly TRoomMove[]) {
    let budget = 32_000;
    for (const move of moves) {
        if (!battle.play(move)) return false;
        while (!battle.ready && battle.stage !== 'over') {
            if (--budget < 0) return false;
            battle.step();
        }
    }
    return true;
}

/** На проводе только намерение. Сторону, расход, ответ бота и финал определяет модель. */
export const adjudicateRoomMove: TRoomDecision = (game, pilot, intent, now) => {
    const { setup } = game;
    if (game.turn !== pilot || game.replay || setup.rulesVersion !== 2) return null;
    const battle = new BattleSimulation({
        ...setup,
        ...setup.field,
        botLevel: setup.mode === 'team' ? 5 : 1,
        controllers: ['remote', 'remote'],
    });
    if (!catchUp(battle, game.moves) || battle.pilot !== pilot || !battle.ready) return null;
    const move = { ...intent, pilot, side: battle.side };
    if (!catchUp(battle, [move])) return null;
    const finished = battle.stage === 'over';
    return {
        no: game.no,
        setup,
        moves: [...game.moves, move],
        turn: finished ? null : (battle.pilot ?? null),
        hp: { ...battle.events.hp },
        replay: finished ? encodeReplayV6(battle.replay) : null,
        lastAt: now,
    };
};
