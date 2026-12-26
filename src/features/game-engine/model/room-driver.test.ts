import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TRoomGame, TRoomSetup } from '@/entities/rooms';
import { createSeededRandom } from '@/shared/lib/random';
import type { TBattleEvent, TPilot } from '@/shared/model';
import { GamePlay } from '../lib/game-play';
import { BattleInput } from './battle-input';
import { projectBattleEvent, useGameStore } from './game.store';
import { battleRules, dealBattleWeapons } from './battle-rules';
import { adjudicateRoomMove } from './room-match';
import { followRoom, restoreMoves } from './room-driver';

const SETUP: TRoomSetup = {
    mode: 'duel',
    first: 0,
    assist: [false, true],
    world: 'city',
    seed: '4196',
    rulesVersion: 2,
    field: { width: 760, height: 740, insets: { top: 130, bottom: 186 } },
};
const START: TRoomGame = {
    no: 1,
    setup: SETUP,
    moves: [],
    turn: 0,
    hp: { player: 100, enemy: 100 },
    replay: null,
    lastAt: 0,
};

function open(seat: TPilot | null, log = START, now = 20000) {
    const rules = battleRules(1);
    const weapons = dealBattleWeapons(rules);
    const messages: TBattleEvent[] = [];
    const submit = vi.fn(() => true);
    const failed = vi.fn();
    const port = {
        no: 1,
        seat,
        read: () => log,
        canPlay: () => !submit.mock.calls.length,
        submit,
        onFailure: failed,
    };
    const store = useGameStore.getState();
    store.startGame();
    store.setWeapons(weapons.leftTankWeapons);
    store.selectWeapon(weapons.leftTankWeapons[0]);
    const game = new GamePlay(
        { current: null },
        weapons,
        {
            onBattleEvent: (e) => {
                messages.push(e);
                projectBattleEvent(e, game.simulation);
            },
            effectsEnabled: () => false,
            onMovesChange: vi.fn(),
            onBotReply: vi.fn(),
            onTankHit: vi.fn(),
            onPowerChange: vi.fn(),
            onGameOverCheck: vi.fn(),
        },
        createSeededRandom(SETUP.seed),
        createSeededRandom(0),
        {
            rules,
            seed: SETUP.seed,
            world: SETUP.world,
            versus: SETUP,
            fixedLogicalSize: SETUP.field,
            controllers: [seat === 0 ? 'local' : 'remote', seat === 1 ? 'local' : 'remote'],
            restore: restoreMoves(log, now),
        },
    );
    game.setArenaInsets(SETUP.field.insets);
    game.initPaint();
    const input = new BattleInput(game, {
        clearGesture: vi.fn(),
        rematch: vi.fn(),
        network: { submit, canPlay: port.canPlay },
    });
    input.prepareTurn();
    return {
        game,
        input,
        submit,
        failed,
        messages,
        tick: followRoom(game, input, port),
        publish: (next: TRoomGame) => {
            log = next;
        },
    };
}
const FIRE = { kind: 'fire', slot: 0, angle: -0.74, power: 7 } as const;
describe('журнал в движке комнаты', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        useGameStore.getState().resetGame();
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    it('ввод ждёт подтверждения сервера. Два нажатия и повторный снимок дают один выстрел', () => {
        const { game, input, submit, messages, tick, publish } = open(0);
        const sim = game.simulation!;
        input.dispatch({ type: 'aim', angle: FIRE.angle, power: FIRE.power });
        expect(input.dispatch({ type: 'fire' })).toBe(true);
        expect(input.dispatch({ type: 'fire' })).toBe(false);
        expect(submit).toHaveBeenCalledWith(0, FIRE);
        expect(sim.player.weapons).toHaveLength(7);
        expect(sim.events.moves).toHaveLength(0);
        const ack = adjudicateRoomMove(START, 0, FIRE, 100)!;
        publish(ack);
        tick(101);
        tick(102);
        expect(sim.player.weapons).toHaveLength(6);
        expect(sim.bullet).toBeDefined();
        for (let i = 0; i < 2000 && !sim.ready; i++) sim.step();
        publish(ack);
        tick(3000);
        expect(sim.events.hp).toEqual(ack.hp);
        expect(sim.events.moves).toEqual(ack.moves);
        expect(messages.filter((e) => e.type === 'shot')).toHaveLength(1);
        expect(input.available).toBe(false);
        expect(useGameStore.getState().handoff).toBe(false);
        game.destroy();
    });
    it('поздний вход восстанавливает позиции, здоровье и слоты без старых звуков и взрывов', () => {
        const moved = adjudicateRoomMove(START, 0, { kind: 'move', delta: 150 }, 100)!;
        const log = adjudicateRoomMove(moved, 0, FIRE, 200)!;
        const { game, input, messages } = open(1, log);
        const battle = game.simulation!;
        expect(battle.events.moves).toEqual(log.moves);
        expect(battle.player.x).toBe(340);
        expect(battle.player.weapons).toHaveLength(6);
        expect(battle.events.hp).toEqual(log.hp);
        expect(battle.pilot).toBe(1);
        expect(input.available).toBe(true);
        expect(messages.map((e) => e.type)).toEqual(['turn']);
        game.destroy();
    });
    it('зритель не целится и видит свежий выстрел как полёт', () => {
        const log = adjudicateRoomMove(START, 0, FIRE, 18000)!;
        const { game, input, tick } = open(null, log);
        expect(input.beginGesture()).toBe(false);
        expect(input.dispatch({ type: 'fire' })).toBe(false);
        tick(1);
        expect(game.simulation?.bullet).toBeUndefined();
        tick(201);
        expect(game.simulation?.bullet?.detonated).toBe(false);
        expect(game.simulation?.events.moves).toEqual(log.moves);
        game.destroy();
    });
});
