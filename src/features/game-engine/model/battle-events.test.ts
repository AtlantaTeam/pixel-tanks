import { expect, it } from 'vitest';
import { EWeaponKind, type TBattleEvent } from '@/shared/model';
import { BattleEvents } from './battle-events';

const SHOT = {
    x: 70,
    y: 120,
    slot: 2,
    weapon: EWeaponKind.Cluster,
    angle: -0.5,
    power: 12,
    flightMs: 135,
    side: 'player',
} as const;

it('три очага дают один полёт и одно попадание, урон ограничен остатком HP', () => {
    const recorded: TBattleEvent[] = [];
    const events = new BattleEvents((event) => recorded.push(event));
    events.turn('player', 0);
    events.fire(SHOT);
    for (let i = 0; i < 3; i++) {
        events.explosion(310, 120, i, 25);
        events.damage('enemy', 41, 'splash', { x: 310, y: 120 });
    }
    events.end();
    events.end();
    expect(recorded.map((e) => e.type)).toEqual([
        'turn',
        'shot',
        'flight',
        'flight',
        'explosion',
        'damage',
        'explosion',
        'damage',
        'explosion',
        'damage',
        'end',
    ]);
    expect(recorded.at(-2)).toMatchObject({ amount: 18, shotId: 1, hpAfter: 0 });
    expect(recorded.at(-1)).toEqual({
        type: 'end',
        outcome: 'victory',
        hp: { player: 100, enemy: 0 },
    });
    expect(events.hits).toBe(1);
    expect(events.shots).toBe(1);
});

it('самострел и выстрел бота не прибавляют попаданий игроку', () => {
    const events = new BattleEvents();
    events.fire(SHOT);
    events.damage('player', 9, 'direct', SHOT);
    events.turn('enemy', 0);
    events.fire({ ...SHOT, side: 'enemy' });
    events.damage('player', 2, 'direct', SHOT);
    expect(events.hp.player).toBe(89);
    expect(events.hits).toBe(0);
    expect(events.shots).toBe(1);
});

it('повторная пауза, ввод в паузе и ход после финала не дают лишних событий', () => {
    const recorded: TBattleEvent[] = [];
    const events = new BattleEvents((event) => recorded.push(event));
    events.pause(true);
    events.pause(true);
    events.fire(SHOT);
    events.move('player', 150);
    events.pause(false);
    events.end();
    events.turn('enemy', 0);
    expect(recorded.map((event) => event.type)).toEqual(['pause', 'pause', 'end']);
    expect(events.maneuvers).toBe(0);
});
