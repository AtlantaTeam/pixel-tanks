import { expectTypeOf, it } from 'vitest';
import type { TBattleAction, TBattleDispatch } from './index';

it('все способы ввода отправляют один вид команды без данных DOM', () => {
    expectTypeOf<TBattleDispatch>().parameter(0).toEqualTypeOf<TBattleAction>();
    expectTypeOf<TBattleDispatch>().returns.toBeBoolean();
    expectTypeOf<{ type: 'fire' }>().toMatchTypeOf<TBattleAction>();
    expectTypeOf<{ type: 'click' }>().not.toMatchTypeOf<TBattleAction>();
});

it('манёвр принимает только направление, а реванш требует выбора карты', () => {
    expectTypeOf<{ type: 'move'; direction: 0 }>().not.toMatchTypeOf<TBattleAction>();
    expectTypeOf<{ type: 'rematch' }>().not.toMatchTypeOf<TBattleAction>();
    expectTypeOf<{ type: 'rematch'; map: 'same' }>().toMatchTypeOf<TBattleAction>();
});
