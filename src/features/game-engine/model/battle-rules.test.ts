import { expect, it } from 'vitest';
import { EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import { battleArsenal, battleRules, dealBattleWeapons, weaponSlot } from './battle-rules';

it('два фугаса в разных слотах не подменяют друг друга или мощный заряд', () => {
    const rules = battleRules(1);
    const slots = battleArsenal(rules);
    expect(slots.slice(0, 4)).toEqual(WEAPON_KIND_ORDER);
    expect(slots[4]).toBe(EWeaponKind.HighExplosive);
    const { leftTankWeapons, rightTankWeapons } = dealBattleWeapons(rules);
    leftTankWeapons.shift();
    expect(leftTankWeapons.map(weaponSlot)).toEqual(slots.slice(1).map((_, i) => i + 1));
    expect(rightTankWeapons.map(weaponSlot)).toEqual(slots.map((_, i) => i));
});

it('при смене уровня арсенал определяется только таблицей боеприпасов', () => {
    const rules = battleRules(5);
    expect(rules.botLevel).toBe(5);
    expect(battleArsenal(rules)).toEqual(battleArsenal(battleRules(3)));
    const weapons = {
        ...rules.weapons,
        [EWeaponKind.Heavy]: { ...rules.weapons[EWeaponKind.Heavy], ammo: 0 },
    };
    expect(battleArsenal({ ...rules, weapons })).not.toContain(EWeaponKind.Heavy);
});
