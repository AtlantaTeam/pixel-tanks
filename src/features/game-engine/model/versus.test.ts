// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { decodeReplayV6, encodeReplayV6, type TReplayMoveV6 } from '@/entities/replays';
import { MOVE_BUDGET } from '@/shared/config';
import type { TBattleEvent, TPilot, TVersusMode } from '@/shared/model';
import { BattleEvents } from './battle-events';
import { BattleSimulation } from './battle-simulation';
import { weaponSlot } from './battle-rules';
import { battleChallenge, hasStandardRules, verifyBattle } from './verify-battle';

function start(mode: TVersusMode, first: TPilot = 0, events: TBattleEvent[] = []) {
    return new BattleSimulation(
        {
            seed: '4196',
            width: 1280,
            height: 800,
            insets: { top: 98, bottom: 124 },
            botLevel: mode === 'team' ? 5 : 1,
            mode,
            first,
            assist: [false, true],
        },
        new BattleEvents((e) => events.push(e)),
    );
}

function settle(battle: BattleSimulation) {
    for (let n = 0; n < 5000; n++) {
        if (battle.stage === 'over' || battle.ready) return;
        battle.step();
    }
    throw new Error('Ход не завершился');
}

function accept(battle: BattleSimulation, move: TReplayMoveV6) {
    expect(battle.play(move)).toBe(true);
    expect(battle.play(move)).toBe(false);
    settle(battle);
}

const left = { side: 'player', pilot: 0, kind: 'fire', angle: -0.75, power: 8, slot: 0 } as const;
const right = { ...left, side: 'enemy', pilot: 1, angle: -2.35 } as const;

describe('два пилота', () => {
    it('в дуэли правый танк ждёт человека, проверяет сторону, пилота и свой запас', () => {
        const events: TBattleEvent[] = [];
        const battle = start('duel', 0, events);
        expect(battle.play(right)).toBe(false);
        expect(battle.play({ ...left, pilot: 1 })).toBe(false);
        expect(battle.play({ ...left, side: 'enemy' })).toBe(false);
        accept(battle, left);
        for (let i = 0; i < 200; i++) battle.step();
        expect(battle.ready).toBe(true);
        expect(battle.side).toBe('enemy');
        expect(battle.driver).toBe('local');
        expect(battle.play(left)).toBe(false);
        accept(battle, right);
        expect(battle.play(left)).toBe(false);
        expect(battle.replay.moves).toStrictEqual([left, right]);
        expect(events.filter((e) => e.type === 'shot').map((e) => e.pilot)).toEqual([0, 1]);
        expect(battle.player.gunpointAngle).toBe(left.angle);
        expect(battle.enemy.gunpointAngle).toBe(right.angle);
    });

    it('вторая сторона может быть на другом телефоне и подать тот же ход', () => {
        const replay = start('duel', 1).replay;
        if (replay.mode !== 'duel') throw new Error('В записи потеряна дуэль');
        const battle = new BattleSimulation({ ...replay, controllers: ['remote', 'local'] });
        expect(battle.driver).toBe('local');
        accept(battle, { ...left, pilot: 1 });
        expect(battle.driver).toBe('remote');
        expect(battle.passDevice).toBe(false);
        accept(battle, { ...right, pilot: 0 });
        expect(battle.driver).toBe('local');
        expect(battle.passDevice).toBe(false);
    });

    it.each(['duel', 'team'] as const)(
        '%s — манёвры принадлежат пилоту, а не устройству',
        (mode) => {
            const battle = start(mode);
            for (let i = 0; i < MOVE_BUDGET; i++) {
                accept(battle, {
                    kind: 'move',
                    side: 'player',
                    pilot: 0,
                    delta: i % 2 ? 150 : -150,
                });
            }
            expect(battle.play({ kind: 'move', side: 'player', pilot: 0, delta: 150 })).toBe(false);
            accept(battle, left);
            const side = mode === 'duel' ? 'enemy' : 'player';
            expect(battle.pilot).toBe(1);
            const before = battle.activeTank.x;
            accept(battle, { kind: 'move', side, pilot: 1, delta: -150 });
            expect(battle.activeTank.x).toBe(before - 150);
            expect(battle.pilot).toBe(1);
            accept(battle, { ...(mode === 'duel' ? right : left), pilot: 1, power: 4 });
            expect(battle.pilot).toBe(0);
            expect(battle.activeTank.power).toBe(8);
            expect(battle.play({ kind: 'move', side: 'player', pilot: 0, delta: -150 })).toBe(
                false,
            );
            expect(battle.play(left)).toBe(false);
        },
    );

    it.each(['duel', 'team'] as const)(
        '%s — смена первого, точный v6, без очков и одиночного вызова',
        (mode) => {
            const events: TBattleEvent[] = [];
            const battle = start(mode, 1, events);
            for (let i = 0; i < 15 && !battle.result; i++) {
                const { side, pilot, activeTank } = battle;
                expect(pilot).toBe(i % 2 === 0 ? 1 : 0);
                accept(battle, {
                    kind: 'fire',
                    side,
                    pilot,
                    slot: weaponSlot(activeTank.weapons[0]),
                    angle: side === 'player' ? -0.83 : -2.4,
                    power: 6,
                });
            }
            expect(battle.result).not.toBeNull();
            expect(events.filter((e) => e.type === 'end')).toHaveLength(1);
            const code = encodeReplayV6(battle.replay);
            expect(decodeReplayV6(code)).toEqual(battle.replay);
            expect(verifyBattle(code)).toBeNull();
            expect(battleChallenge(code)).toBeNull();
            expect(hasStandardRules(battle.replay)).toBe(false);
            const replay = decodeReplayV6(code)!;
            if (replay.mode !== 'duel' && replay.mode !== 'team') throw new Error('Пропал режим');
            const otherEvents: TBattleEvent[] = [];
            const other = new BattleSimulation(
                replay,
                new BattleEvents((e) => otherEvents.push(e)),
            );
            for (const move of replay.moves) accept(other, move);
            expect(other.result).toEqual(battle.result);
            expect(otherEvents).toEqual(events);
            expect(other.ground.heights).toEqual(battle.ground.heights);
            expect(replay.moves.every((move) => move.pilot !== undefined)).toBe(true);
            expect(
                events.some(
                    (e) => e.type === 'shot' && e.side === 'enemy' && e.pilot === undefined,
                ),
            ).toBe(mode === 'team');
        },
    );
});
