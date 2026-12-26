import { describe, expect, it } from 'vitest';
import { EWeaponKind } from '@/shared/model';
import { BattleRecord } from './battle-record';
import { dealBattleWeapons } from './battle-round';
import { battleRules } from './weapon-rules';

describe('Запись принятых команд v6', () => {
    it('различает два фугаса после расхода соседних слотов и сохраняет точный угол', () => {
        const rules = battleRules(3);
        const shots = dealBattleWeapons(rules).leftTankWeapons;
        const record = new BattleRecord(rules, '42', 390, 844, { top: 115, bottom: 248 });
        const angle = -Math.PI / 7;
        record.fire(shots[0], angle, 7);
        const first = record.snapshot();
        record.move(150);
        record.fire(shots[4], angle, 11);
        const replay = record.snapshot();
        expect(first.moves).toHaveLength(1);
        expect(replay).toMatchObject({
            version: 6,
            rulesVersion: 2,
            seed: '42',
            botLevel: 3,
            mode: 'standard',
            insets: { top: 115, bottom: 248 },
            moves: [
                { kind: 'fire', angle, power: 7, slot: 0 },
                { kind: 'move', delta: 150 },
                { kind: 'fire', angle, power: 11, slot: 4 },
            ],
        });
        expect(replay.arsenal.player[0]).toBe(EWeaponKind.HighExplosive);
        expect(replay.arsenal.player[4]).toBe(EWeaponKind.HighExplosive);
    });

    it('не превращает числовой сид в строку и фиксирует уровень боя дня', () => {
        const make = (seed: string | number) =>
            new BattleRecord(battleRules(5), seed, 800, 640, { top: 0, bottom: 0 }).snapshot();
        expect(make(42)).toMatchObject({ seed: 42, botLevel: 5 });
        expect(make('daily-2026-12-26')).toMatchObject({ mode: 'daily', botLevel: 1 });
    });
});
