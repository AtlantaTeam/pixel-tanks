// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { EWeaponKind } from '@/shared/model';
import { BattleSimulation } from '../model/battle-simulation';

const FIELD = { width: 390, height: 844, insets: { top: 115, bottom: 248 } };
describe('Запись принятых команд v6', () => {
    it('сохраняет точный угол и начальные слоты двух фугасов, ранний снимок не меняется', () => {
        const battle = new BattleSimulation({
            ...FIELD,
            mode: 'standard',
            botLevel: 3,
            seed: '42',
        });
        const angle = -Math.PI / 7;
        expect(battle.play({ kind: 'fire', slot: 0, angle, power: 7 })).toBe(true);
        const first = battle.replay;
        expect(battle.play({ kind: 'move', delta: 150 })).toBe(false);
        for (let i = 0; i < 3000 && !battle.ready; i++) battle.step();
        expect(battle.play({ kind: 'move', delta: 150 })).toBe(true);
        for (let i = 0; i < 100 && !battle.ready; i++) battle.step();
        expect(battle.play({ kind: 'fire', slot: 4, angle, power: 11 })).toBe(true);
        const replay = battle.replay;
        expect(first.moves).toHaveLength(1);
        expect(replay).toMatchObject({
            ...FIELD,
            version: 6,
            rulesVersion: 2,
            seed: '42',
            botLevel: 3,
            mode: 'standard',
            moves: [
                { kind: 'fire', slot: 0, angle, power: 7 },
                { kind: 'move', delta: 150 },
                { kind: 'fire', slot: 4, angle, power: 11 },
            ],
        });
        expect(replay.arsenal.player[0]).toBe(EWeaponKind.HighExplosive);
        expect(replay.arsenal.player[4]).toBe(EWeaponKind.HighExplosive);
    });
    it('помнит числовой сид, запрещает повышение уровня в бою дня', () => {
        expect(
            new BattleSimulation({ ...FIELD, seed: 42, mode: 'standard', botLevel: 5 }).replay,
        ).toMatchObject({ seed: 42, botLevel: 5 });
        const config = { ...FIELD, seed: 'daily-2026-12-26', mode: 'daily', botLevel: 1 } as const;
        expect(new BattleSimulation(config).replay).toMatchObject({
            mode: 'daily',
            botLevel: 1,
            seed: config.seed,
        });
        expect(() => new BattleSimulation({ ...config, botLevel: 5 })).toThrow();
    });
});
