// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { TReplayMoveV6 } from '@/entities/replays';
import { EWeaponKind, type TBattleEvent } from '@/shared/model';
import { BattleEvents } from './battle-events';
import { BattleSimulation, type TBattleConfig } from './battle-simulation';
import { BATTLE_STEP_MS, battleRules, weaponSlot } from './battle-rules';

const CONFIG: TBattleConfig = {
    seed: '4196',
    width: 1280,
    height: 800,
    insets: { top: 98, bottom: 124 },
    botLevel: 1,
    mode: 'standard',
};
const MOVES: TReplayMoveV6[] = [
    { kind: 'fire', slot: 0, angle: -0.6583842435238606, power: 7 },
    { kind: 'fire', slot: 4, angle: -0.6583842435238606, power: 7 },
    { kind: 'move', delta: 150 },
    { kind: 'fire', slot: 1, angle: -0.9646304166349353, power: 7 },
    { kind: 'fire', slot: 2, angle: -0.5706850578090858, power: 7 },
    { kind: 'fire', slot: 3, angle: -0.7279900487606487, power: 7 },
];

function settle(battle: BattleSimulation) {
    for (let i = 0; i < 5000; i++) {
        if (battle.ready || battle.stage === 'over') return;
        battle.step();
    }
    throw new Error('Бой завис');
}

// После старых пяти выстрелов у правил v2 могут остаться дополнительные заряды.
function finish(battle: BattleSimulation) {
    for (const weapon of battle.player.weapons) {
        if (battle.stage === 'over') break;
        battle.play({ kind: 'fire', slot: weaponSlot(weapon), angle: -0.8, power: 7 });
        settle(battle);
    }
}

describe('расчёт v2 в Node без DOM', () => {
    it('4196 сохраняет два фугаса и весь порядок зарядов, включая манёвр', () => {
        const events: TBattleEvent[] = [];
        const battle = new BattleSimulation(CONFIG, new BattleEvents((e) => events.push(e)));
        expect(typeof document).toBe('undefined');
        for (const move of MOVES) {
            expect(battle.play(move)).toBe(true);
            settle(battle);
        }
        const shots = events.flatMap((e) =>
            e.type === 'shot' && e.side === 'player' ? [e.weapon] : [],
        );
        expect(shots).toEqual([
            EWeaponKind.HighExplosive,
            EWeaponKind.HighExplosive,
            EWeaponKind.Heavy,
            EWeaponKind.Cluster,
            EWeaponKind.Digger,
        ]);
        expect(battle.replay.moves).toStrictEqual(MOVES);
        finish(battle);
        expect(events.filter((e) => e.type === 'end')).toHaveLength(1);
        expect(battle.result?.stats.shots).toBe(
            battle.replay.moves.filter((move) => move.kind === 'fire').length,
        );
        expect(battle.result?.stats.maneuvers).toBe(1);
        expect(battle.play(MOVES[0])).toBe(false);
    });

    it('не вызывает платформенные функции при расчёте полёта, наклона и решений бота', () => {
        const reject = () => {
            throw new Error('Вызов непереносимой математики');
        };
        const stubs = (['sin', 'cos', 'atan2', 'pow', 'sqrt', 'hypot'] as const).map((name) =>
            vi.spyOn(Math, name).mockImplementation(reject),
        );
        let result;
        try {
            const battle = new BattleSimulation(CONFIG);
            for (const move of MOVES) {
                battle.play(move);
                settle(battle);
            }
            finish(battle);
            result = battle.result;
        } finally {
            stubs.forEach((stub) => stub.mockRestore());
        }
        expect(result).not.toBeNull();
    });

    it('длина полёта в событии равна реальному числу тактов', () => {
        const events: TBattleEvent[] = [];
        const battle = new BattleSimulation(CONFIG, new BattleEvents((e) => events.push(e)));
        battle.play(MOVES[0]);
        let ticks = 0;
        while (battle.stage === 'flight' && ++ticks < 5000) battle.step();
        expect(events.find((e) => e.type === 'shot')?.flightMs).toBe(ticks * BATTLE_STEP_MS);
    });

    it('сид 60 — после касания потолка с радиусом 2,56 снаряд падает и ход продолжается', () => {
        const events: TBattleEvent[] = [];
        const battle = new BattleSimulation(
            { ...CONFIG, seed: 60 },
            new BattleEvents((e) => events.push(e)),
        );
        expect(battle.play({ kind: 'fire', slot: 5, angle: -Math.PI / 6, power: 12 })).toBe(true);
        settle(battle);
        expect(battle.play({ kind: 'move', delta: 150 })).toBe(true);
        settle(battle);
        expect(battle.play({ kind: 'fire', slot: 0, angle: -Math.PI / 4, power: 15 })).toBe(true);
        const shot = events.findLast((e) => e.type === 'shot');
        let ticks = 0;
        while (battle.stage === 'flight' && ++ticks < 1200) battle.step();
        expect(ticks).toBeLessThan(1200);
        expect(shot?.flightMs).toBe(ticks * BATTLE_STEP_MS);
        expect(battle.bullet?.bounces).toBeGreaterThan(0);
        settle(battle);
        expect(battle.ready).toBe(true);
    });

    it('не принимает ход в полёте, повтор слота и выход за диапазон мощности', () => {
        const battle = new BattleSimulation(CONFIG);
        expect(battle.play({ kind: 'fire', slot: 1, angle: 0, power: 21 })).toBe(false);
        expect(battle.play(MOVES[0])).toBe(true);
        expect(battle.play(MOVES[2])).toBe(false);
        settle(battle);
        expect(battle.play(MOVES[0])).toBe(false);
        expect(battle.replay.moves).toEqual([MOVES[0]]);
    });

    it('не продвигает раунд, снаряд, бота и ввод во время паузы', () => {
        const battle = new BattleSimulation(CONFIG);
        battle.play(MOVES[0]);
        battle.step();
        const point = [battle.bullet?.x, battle.bullet?.y];
        battle.setPaused(true);
        for (let i = 0; i < 500; i++) battle.step();
        expect([battle.bullet?.x, battle.bullet?.y]).toEqual(point);
        battle.setPaused(false);
        for (let i = 0; i < 5000 && battle.stage !== 'bot'; i++) battle.step();
        expect(battle.stage).toBe('bot');
        battle.setPaused(true);
        for (let i = 0; i < 500; i++) battle.step();
        expect(battle.stage).toBe('bot');
        expect(battle.play(MOVES[1])).toBe(false);
        battle.setPaused(false);
        settle(battle);
        expect(battle.ready).toBe(true);
    });

    it('тестовая таблица меняет урон одновременно для обеих сторон', () => {
        const original = battleRules(1);
        const kind = EWeaponKind.HighExplosive;
        const lethal = {
            ...original.weapons[kind],
            damage: { direct: 100, splash: 100, radius: 0 },
        };
        const rules = { ...original, weapons: { ...original.weapons, [kind]: lethal } };
        const battle = new BattleSimulation(CONFIG, new BattleEvents(), rules);
        // Положение дула внутри цели задаём явно для изоляции прямого попадания.
        battle.player.gunpointX = battle.enemy.x - 25;
        battle.player.gunpointY = battle.enemy.y - 20;
        expect(battle.play({ kind: 'fire', slot: 0, angle: 0, power: 1 })).toBe(true);
        settle(battle);
        expect(battle.result).toMatchObject({ outcome: 'victory', hp: { enemy: 0 }, hits: 1 });
    });
});
