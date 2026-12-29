import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeededRandom } from '@/shared/lib/random';
import type { TVersus } from '@/shared/model';
import { GamePlay } from '../lib/game-play';
import { BattleInput, KEY_ACTIONS } from './battle-input';
import { battleRules, dealBattleWeapons } from './battle-rules';
import { projectBattleEvent, useGameStore } from './game.store';

function setup(versus?: TVersus) {
    const rules = battleRules(1);
    const arsenal = dealBattleWeapons(rules);
    const state = useGameStore.getState();
    state.startGame();
    state.setWeapons(arsenal.leftTankWeapons);
    state.selectWeapon(arsenal.leftTankWeapons[0]);
    const game = new GamePlay(
        { current: null },
        arsenal,
        {
            onBattleEvent: (event) => projectBattleEvent(event, game.simulation),
            onMoveEnd: () => state.setPhase('aiming'),
            effectsEnabled: () => false,
            onMovesChange: vi.fn(),
            onBotReply: vi.fn(),
            onTankHit: vi.fn(),
            onPowerChange: vi.fn(),
            onGameOverCheck: vi.fn(),
        },
        createSeededRandom(42),
        createSeededRandom(0),
        {
            seed: 42,
            rules,
            versus,
            fixedLogicalSize: { width: 390, height: 844 },
        },
    );
    game.initPaint();
    const bindings = { clearGesture: vi.fn(), rematch: vi.fn() };
    const input = new BattleInput(game, bindings);
    input.prepareTurn();
    return { input, game, bindings, battle: game.simulation! };
}

describe('единый ввод боя', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        useGameStore.getState().resetGame();
    });
    afterEach(() => vi.useRealTimers());

    it('вторая рука принимает телефон без выстрела, потом записывает показанную поправку справа', () => {
        const { input, battle, game } = setup({ mode: 'duel', first: 0, assist: [false, true] });
        input.dispatch({ type: 'aim', angle: -0.74, power: 5 });
        input.dispatch(KEY_ACTIONS.fire);
        for (let i = 0; i < 2000 && !battle.ready; i++) battle.step();
        input.prepareTurn();
        expect(useGameStore.getState().handoff).toBe(true);
        expect(input.beginGesture()).toBe(false);
        expect(input.dispatch(KEY_ACTIONS.fire)).toBe(false);
        expect(input.dispatch({ type: 'takeTurn' })).toBe(true);
        expect(input.dispatch({ type: 'takeTurn' })).toBe(false);
        expect(battle.replay.moves).toEqual([
            { kind: 'fire', pilot: 0, side: 'player', angle: -0.74, power: 5, slot: 0 },
        ]);
        expect(input.dispatch({ type: 'weapon', slot: 1 })).toBe(true);
        expect(input.beginGesture()).toBe(true);
        expect(input.updateGesture(-2.28, 4)).toBe(true);
        const { angle, power } = useGameStore.getState();
        expect([angle, power]).not.toEqual([-2.28, 4]);
        expect(Math.abs(angle + 2.28)).toBeLessThanOrEqual(Math.PI / 30 + 1e-12);
        expect(Math.abs(power - 4)).toBeLessThanOrEqual(2);
        expect(input.releaseGesture()).toBe(true);
        expect(battle.replay.moves[1]).toEqual({
            kind: 'fire',
            pilot: 1,
            side: 'enemy',
            angle,
            power,
            slot: 1,
        });
        expect(battle.enemy.gunpointAngle).toBe(angle);
        expect(battle.player.gunpointAngle).toBe(-0.74);
        game.destroy();
    });

    it('в одном такте выбирает оружие и силу, быстрый повтор не тратит второй заряд', () => {
        const { input, battle, game } = setup();
        input.dispatch(KEY_ACTIONS['weapon-next']);
        input.dispatch(KEY_ACTIONS['power-up']);
        input.dispatch({ type: 'aim', angle: -0.8 });
        expect(input.dispatch(KEY_ACTIONS.fire)).toBe(true);
        expect(input.dispatch({ type: 'fire' })).toBe(false);
        expect(battle.replay.moves).toEqual([{ kind: 'fire', angle: -0.8, power: 11, slot: 1 }]);
        expect(useGameStore.getState().weapons).toHaveLength(
            battle.replay.arsenal.player.length - 1,
        );
        const fired = battle.replay.arsenal.player[1];
        expect(useGameStore.getState().selectedWeapon?.kind).not.toBe(fired);
        for (let i = 0; i < 1200 && battle.stage === 'flight'; i++) battle.step();
        expect(useGameStore.getState().firedWeapon).toBe(fired);
        for (let i = 0; i < 1200 && battle.side === 'player'; i++) battle.step();
        expect(useGameStore.getState().turn).toBe('enemy');
        expect(useGameStore.getState().firedWeapon).toBeNull();
        game.destroy();
    });

    it('один палец владеет жестом, Enter и вторая рука не меняют его', () => {
        const { input, battle, game } = setup();
        expect(input.beginGesture()).toBe(true);
        expect(input.beginGesture()).toBe(false);
        expect(input.updateGesture(-Math.PI / 4, 8)).toBe(true);
        expect(input.dispatch(KEY_ACTIONS['power-up'])).toBe(false);
        expect(input.dispatch(KEY_ACTIONS.fire)).toBe(false);
        expect(input.dispatch({ type: 'move', direction: 1 })).toBe(false);
        expect(input.releaseGesture()).toBe(true);
        expect(input.releaseGesture()).toBe(false);
        expect(battle.replay.moves).toEqual([
            { kind: 'fire', angle: -Math.PI / 4, power: 8, slot: 0 },
        ]);
        game.destroy();
    });

    it('пауза отменяет натяжение, блокирует все источники и не выпускает отложенный выстрел', () => {
        const { input, battle, game, bindings } = setup();
        input.dispatch({ type: 'power', power: 6 });
        input.beginGesture();
        input.updateGesture(-1, 15);
        expect(input.dispatch({ type: 'pause' })).toBe(true);
        expect(bindings.clearGesture).toHaveBeenCalledOnce();
        expect(useGameStore.getState().power).toBe(6);
        for (const action of Object.values(KEY_ACTIONS)) expect(input.dispatch(action)).toBe(false);
        expect(input.releaseGesture()).toBe(false);
        expect(input.dispatch({ type: 'resume' })).toBe(true);
        expect(battle.replay.moves).toEqual([]);
        expect(input.dispatch({ type: 'fire' })).toBe(true);
        game.destroy();
    });

    it('после отмены возвращает угол, заряд и силу до редактирования', () => {
        const { input, game, battle } = setup();
        input.dispatch(KEY_ACTIONS['weapon-next']);
        input.dispatch({ type: 'aim', angle: 1, power: 19 });
        expect(input.dispatch({ type: 'cancel' })).toBe(true);
        expect(input.dispatch({ type: 'fire' })).toBe(true);
        expect(battle.replay.moves).toEqual([{ kind: 'fire', angle: 0, power: 10, slot: 0 }]);
        game.destroy();
    });

    it('не списывает манёвр и не даёт начать реванш во время движения', () => {
        const { input, battle, game, bindings } = setup();
        expect(input.dispatch(KEY_ACTIONS['move-right'])).toBe(true);
        expect(input.dispatch(KEY_ACTIONS['move-left'])).toBe(false);
        expect(input.dispatch(KEY_ACTIONS.fire)).toBe(false);
        expect(input.dispatch({ type: 'rematch', map: 'same' })).toBe(false);
        expect(battle.replay.moves).toEqual([{ kind: 'move', delta: 150 }]);
        expect(useGameStore.getState().moves).toBe(3);
        input.dispatch({ type: 'pause' });
        expect(input.dispatch({ type: 'rematch', map: 'same' })).toBe(true);
        expect(bindings.rematch).toHaveBeenCalledWith('same');
        game.destroy();
    });
});
