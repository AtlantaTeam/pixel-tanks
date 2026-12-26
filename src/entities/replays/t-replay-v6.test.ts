import { expectTypeOf, it } from 'vitest';
import { EWeaponKind, type TBattleBuild } from '@/shared/model';
import type { TReplay, TReplayMoveV6, TReplayV6 } from './index';

it('даже запись v6 с одним выстрелом нельзя незаметно закодировать по старым правилам', () => {
    const replay = {
        version: 6,
        rulesVersion: 2,
        seed: '4196',
        width: 1280,
        height: 800,
        insets: { top: 72, bottom: 120 },
        mode: 'standard',
        botLevel: 3,
        arsenal: { player: [EWeaponKind.Heavy], enemy: [EWeaponKind.Cluster] },
        moves: [{ kind: 'fire', slot: 0, angle: -Math.PI / 3, power: 12 }],
    } satisfies TReplayV6;

    expectTypeOf(replay).not.toMatchTypeOf<TReplay>();
});

it('в «Бое дня» зафиксирован уровень 1, сборки доступны только в мастерской', () => {
    type TDaily = Extract<TReplayV6, { mode: 'daily' }>;
    type TStandard = Extract<TReplayV6, { mode: 'standard' }>;
    type TWorkshop = Extract<TReplayV6, { mode: 'workshop' }>;
    expectTypeOf<TDaily['botLevel']>().toEqualTypeOf<1>();
    expectTypeOf<TBattleBuild>().not.toMatchTypeOf<TDaily['arsenal']['player'][number]>();
    expectTypeOf<TBattleBuild>().not.toMatchTypeOf<TStandard['arsenal']['enemy'][number]>();
    expectTypeOf<TBattleBuild>().toMatchTypeOf<TWorkshop['arsenal']['player'][number]>();
});

it('у дрона нужна хотя бы одна точка, у выстрела обязателен слот', () => {
    expectTypeOf<{ kind: 'drone'; slot: 1; path: [] }>().not.toMatchTypeOf<TReplayMoveV6>();
    expectTypeOf<{
        kind: 'fire';
        angle: number;
        power: number;
    }>().not.toMatchTypeOf<TReplayMoveV6>();
    expectTypeOf<TReplayMoveV6['kind']>().toEqualTypeOf<'move' | 'fire' | 'drone' | 'cover'>();
});
