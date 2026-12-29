import { describe, expect, it } from 'vitest';
import { EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import {
    battleRules,
    calculateDamage,
    distanceToArmor,
    shotDamage,
    stockArsenal,
    WEAPON_RULES,
} from './weapon-rules';

const box = { x: 200, y: 100, halfWidth: 30, halfHeight: 15, axisX: 1, axisY: 0 };

describe('Урон правил v2', () => {
    it.each(WEAPON_KIND_ORDER)(
        'у %s прямой удар сильнее, урон убывает до нуля на границе',
        (kind) => {
            const { damage } = WEAPON_RULES[kind];
            const distances = [
                0,
                damage.radius * 0.5,
                damage.radius - 1,
                damage.radius,
                damage.radius + 1,
            ];
            const hp = distances.map((d) => calculateDamage(damage, d, false));
            expect(calculateDamage(damage, 0, true)).toBeGreaterThan(hp[0]);
            expect(hp[0]).toBeGreaterThan(hp[1]);
            expect(hp[1]).toBeGreaterThan(0);
            expect(hp[3]).toBe(0);
            expect(hp[4]).toBe(0);
            expect(calculateDamage(damage, NaN, false)).toBe(0);
        },
    );

    it('взрыв у повёрнутого края не измеряется от центра танка', () => {
        const slope = { ...box, axisX: 0.8, axisY: 0.6 };
        expect(distanceToArmor(224, 118, slope)).toBe(0);
        expect(distanceToArmor(232, 124, slope)).toBe(10);
    });

    it('у кластера срабатывает крайний очаг, перекрывающиеся зоны не складываются', () => {
        const bundle = WEAPON_RULES[EWeaponKind.Cluster];
        expect(shotDamage(bundle, 130, 100, 1, box, false)).toBe(bundle.damage.splash);
        expect(shotDamage(bundle, 188, 100, 1, box, false)).toBe(bundle.damage.splash);
        expect(shotDamage(bundle, 191, 100, 1, box, true)).toBe(bundle.damage.direct);
    });

    it('одно попадание даёт тот же урон при другом масштабе поля', () => {
        const small = { ...box, x: 100, y: 50, halfWidth: 15, halfHeight: 7.5 };
        const explosive = WEAPON_RULES[EWeaponKind.Heavy];
        expect(shotDamage(explosive, 134, 50, 0.5, small, false)).toBe(
            shotDamage(explosive, 268, 100, 1, box, false),
        );
    });

    it('во всех сложностях при старте выдаются одни и те же слоты', () => {
        const standard = stockArsenal();
        expect(stockArsenal(battleRules(5))).toEqual(standard);
        for (const kind of WEAPON_KIND_ORDER) {
            expect(standard.filter((entry) => entry === kind)).toHaveLength(
                WEAPON_RULES[kind].ammo,
            );
        }
    });
});
