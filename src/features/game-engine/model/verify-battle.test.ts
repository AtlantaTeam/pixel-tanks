// @vitest-environment node
import { expect, it } from 'vitest';
import { encodeReplayV6, type TReplayV6 } from '@/entities/replays';
import { BattleSimulation } from './battle-simulation';
import { battleChallenge, verifyBattle } from './verify-battle';

function play(seed: string | number, botLevel: 1 | 3 | 5 = 3) {
    const battle = new BattleSimulation({
        seed,
        width: 390,
        height: 844,
        insets: { top: 144, bottom: 175 },
        mode: 'standard',
        botLevel,
    });
    for (const slot of battle.replay.arsenal.player.keys()) {
        if (battle.stage === 'over') break;
        battle.play({ kind: 'fire', angle: -0.8, power: 7, slot });
        for (let i = 0; i < 5000 && !battle.ready && !battle.result; i++) battle.step();
    }
    if (!battle.result) throw new Error('Тест не доиграл бой');
    return battle;
}

it.each([1, 3, 5] as const)(
    'сервер пересчитывает HP, точность, итог и очки на уровне %i',
    (level) => {
        const battle = play('42', level);
        expect(verifyBattle(encodeReplayV6(battle.replay))).toEqual(battle.result);
    },
);

it.each([42, '42'])(
    'вызов друга сохраняет тип сида %j, геометрию и уровень без чужих ходов',
    (seed) => {
        const battle = play(seed, 5);
        const challenge = battleChallenge(encodeReplayV6(battle.replay));
        expect(challenge).toEqual({
            seed,
            botLevel: 5,
            field: { width: 390, height: 844, insets: { top: 144, bottom: 175 } },
        });
        const incomplete = { ...battle.replay, moves: battle.replay.moves.slice(0, -1) };
        expect(battleChallenge(encodeReplayV6(incomplete))).toBeNull();
    },
);

it('сервер отвергает мусор, старую запись, повтор слота, подмену арсенала, незаконченный бой и лишний ход', () => {
    const replay = play('4196').replay;
    const broken: TReplayV6[] = [
        { ...replay, moves: replay.moves.slice(0, -1) },
        { ...replay, moves: [replay.moves[0], ...replay.moves] },
        { ...replay, moves: [...replay.moves, { kind: 'move', delta: 150 }] },
        {
            ...replay,
            arsenal: { ...replay.arsenal, enemy: replay.arsenal.enemy.slice(1) },
        } as TReplayV6,
        { ...replay, mode: 'workshop', rulesVersion: 2 },
    ];
    for (const input of broken) expect(verifyBattle(encodeReplayV6(input))).toBeNull();
    expect(verifyBattle('not-a-replay')).toBeNull();
    expect(verifyBattle('BQEAAjQyBQADIABIAHgA_2oBv-AAAAAAAAAMAg')).toBeNull();
});
