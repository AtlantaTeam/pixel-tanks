import { expectTypeOf, it } from 'vitest';
import type { TTankSkinId } from './index';

it('скин задаётся парой корпус и палитра', () => {
    expectTypeOf<'heavy-amber'>().toMatchTypeOf<TTankSkinId>();
    expectTypeOf<'heavy'>().not.toMatchTypeOf<TTankSkinId>();
    expectTypeOf<'classic-magenta'>().not.toMatchTypeOf<TTankSkinId>();
});
