import { expectTypeOf, it } from 'vitest';
import type { TBattleEvent, TBattleEventSink, TSide, EWeaponKind } from './index';

it('музыка узнаёт длительность полёта уже в момент выстрела', () => {
    type TShot = Extract<TBattleEvent, { type: 'shot' }>;
    expectTypeOf<TBattleEventSink>().parameter(0).toEqualTypeOf<TBattleEvent>();
    expectTypeOf<TShot>().toMatchTypeOf<{ flightMs: number; weapon: EWeaponKind }>();
    expectTypeOf<Omit<TShot, 'flightMs'>>().not.toMatchTypeOf<TBattleEvent>();
});

it('урон различает стрелка и цель и связан с выстрелом даже при нескольких очагах', () => {
    type TDamage = Extract<TBattleEvent, { type: 'damage' }>;
    expectTypeOf<TDamage>().toMatchTypeOf<{
        side: TSide;
        target: TSide;
        shotId: number;
        hpAfter: number;
        amount: number;
    }>();
    expectTypeOf<Omit<TDamage, 'target'>>().not.toMatchTypeOf<TBattleEvent>();
});
