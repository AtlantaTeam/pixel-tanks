import { expectTypeOf, it } from 'vitest';
import type { EWeaponKind, TBattleBuild, TBattleRules, TWeaponRules } from './index';

it('таблица правил задаёт урон и запас для каждого штатного оружия', () => {
    expectTypeOf<TBattleRules['weapons']>().toEqualTypeOf<
        Readonly<Record<EWeaponKind, TWeaponRules>>
    >();
    expectTypeOf<TBattleRules['botLevel']>().toEqualTypeOf<1 | 3 | 5>();
    expectTypeOf<Omit<TWeaponRules, 'damage'>>().not.toMatchTypeOf<TWeaponRules>();
});

it('сборка может задавать только детали своего вида', () => {
    type TDrone = Extract<TBattleBuild, { kind: 'drone' }>;
    type TCover = Extract<TBattleBuild, { kind: 'cover' }>;
    expectTypeOf<TDrone['parts']>().not.toMatchTypeOf<TCover['parts']>();
    expectTypeOf<TDrone>().not.toHaveProperty('damage');
});
