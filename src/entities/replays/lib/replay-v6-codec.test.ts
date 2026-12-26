import { describe, expect, it } from 'vitest';
import { EWeaponKind, WEAPON_KIND_ORDER, type TBattleBuild } from '@/shared/model';
import type { TReplayV6 } from '../t-replay-v6';
import { fromBase64Url, toBase64Url } from './replay-codec';
import {
    decodeBattleReplay,
    decodeReplayV6,
    encodeBattleReplay,
    encodeReplayV6,
} from './replay-v6-codec';

const SLOTS = [...WEAPON_KIND_ORDER, EWeaponKind.HighExplosive];
const REPLAY = {
    version: 6,
    rulesVersion: 2,
    mode: 'standard',
    seed: '4196',
    botLevel: 3,
    width: 1280,
    height: 800,
    insets: { top: 98, bottom: 124 },
    arsenal: { player: SLOTS, enemy: SLOTS },
    moves: [
        { kind: 'fire', slot: 0, angle: -0.6583842435238606, power: 7 },
        { kind: 'fire', slot: 4, angle: -0.6583842435238606, power: 7 },
        { kind: 'move', delta: 150 },
        { kind: 'fire', slot: 1, angle: -0.9646304166349353, power: 7 },
        { kind: 'fire', slot: 2, angle: -0.5706850578090858, power: 7 },
        { kind: 'fire', slot: 3, angle: -0.7279900487606487, power: 7 },
    ],
} satisfies TReplayV6;

describe('кодек v6', () => {
    it('восстанавливает оба слота фугаса на 4196, правила, уровень и угол без потерь', () => {
        const code = encodeBattleReplay(REPLAY);
        expect(code).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(code.length).toBeLessThan(160);
        expect(decodeBattleReplay(code)).toStrictEqual(REPLAY);
    });

    it.each([4196, '4196', 'Снег + лёд', '\uFEFFс пробелом'])(
        'сохраняет тип и значение сида %j',
        (seed) => {
            const replay = { ...REPLAY, seed };
            expect(decodeReplayV6(encodeReplayV6(replay))).toEqual(replay);
        },
    );

    it('читает «Бой дня» с уровнем 1', () => {
        const replay = {
            ...REPLAY,
            mode: 'daily',
            botLevel: 1,
            seed: 'daily-2026-12-26',
        } satisfies TReplayV6;
        expect(decodeBattleReplay(encodeBattleReplay(replay))).toEqual(replay);
    });

    it('сохраняет детали, нарисованный путь дрона и постановку укрытия', () => {
        const drone: TBattleBuild = {
            version: 1,
            name: 'Пчела',
            color: '#AABB22',
            kind: 'drone',
            parts: { body: 'light', cargo: 'ice', behavior: 'guard' },
        };
        const replay = {
            ...REPLAY,
            mode: 'workshop',
            arsenal: { player: [drone, { kind: 'cover', index: 1 }], enemy: SLOTS },
            moves: [
                {
                    kind: 'drone',
                    slot: 0,
                    path: [
                        { x: 403, y: 145 },
                        { x: 899, y: 214 },
                    ],
                },
                { kind: 'cover', slot: 1, at: { x: 440, y: 400 } },
            ],
        } satisfies TReplayV6;
        expect(decodeBattleReplay(encodeBattleReplay(replay))).toStrictEqual(replay);
    });

    it('не позволяет задать урон через сборку', () => {
        const forged = {
            version: 1,
            kind: 'weapon',
            name: 'Ноль',
            color: '#000000',
            damage: 999,
            parts: { body: 'light', payload: 'ice', trick: 'none' },
        } as const;
        expect(() =>
            encodeReplayV6({
                ...REPLAY,
                mode: 'workshop',
                arsenal: { player: [forged], enemy: SLOTS },
            }),
        ).toThrow();
    });

    it.each([
        { width: 1 },
        { height: 9000 },
        { seed: NaN },
        { seed: 'a'.repeat(257) },
        { moves: [{ kind: 'fire', slot: 5, angle: 0, power: 1 }] },
        { moves: [{ kind: 'fire', slot: 1, angle: Infinity, power: 12 }] },
        { moves: [{ kind: 'fire', slot: 1, angle: 0, power: 0 }] },
        { moves: [{ kind: 'move', delta: 0 }] },
    ] as const)('не выдаёт ссылку с некорректными данными %j', (patch) => {
        expect(() => encodeReplayV6({ ...REPLAY, ...patch })).toThrow();
    });

    it('отвергает обрезанный, удлинённый и неканонический код', () => {
        const code = encodeReplayV6(REPLAY);
        for (let end = 0; end < code.length; end++)
            expect(decodeReplayV6(code.slice(0, end))).toBeNull();
        expect(decodeReplayV6(code + 'AA')).toBeNull();
        expect(decodeReplayV6('$' + code)).toBeNull();
        expect(decodeReplayV6('a'.repeat(4097))).toBeNull();
    });

    it.each([0, 1, 2, 3])('не подменяет неизвестный заголовок по смещению %i', (index) => {
        const bytes = fromBase64Url(encodeReplayV6(REPLAY))!;
        bytes[index] = 254;
        expect(decodeBattleReplay(toBase64Url(bytes))).toBeNull();
    });

    it('сохраняет прежнюю расшифровку и нулевой тип в старом кодеке', () => {
        const code = 'BQEAAjQyBQADIABIAHgA_2oBv-AAAAAAAAAMAg';
        const replay = decodeBattleReplay(code)!;
        expect(replay.version).toBeUndefined();
        expect(encodeBattleReplay(replay)).toBe(code);
    });
});

it('новая классическая запись хранит второй фугас отдельно без изменения правил', () => {
    const classic = { ...REPLAY, rulesVersion: 1, botLevel: 1 } satisfies TReplayV6;
    expect(decodeBattleReplay(encodeBattleReplay(classic))).toStrictEqual(classic);
    expect(() =>
        encodeReplayV6({ ...classic, moves: [classic.moves[0], classic.moves[0]] }),
    ).toThrow();
    expect(() =>
        encodeReplayV6({ ...classic, arsenal: { ...classic.arsenal, enemy: [] } }),
    ).toThrow();
});

it('не допускает чужой ход, повтор слота пилота и выдачу дуэли за одиночный бой', () => {
    const left = {
        kind: 'fire',
        side: 'player',
        pilot: 1,
        slot: 0,
        angle: -0.8,
        power: 6,
    } as const;
    const right = { ...left, side: 'enemy', pilot: 0, angle: -2.3 } as const;
    const replay = {
        ...REPLAY,
        mode: 'duel',
        world: 'moon',
        first: 1,
        assist: [false, true],
        botLevel: 1,
        moves: [left, right],
    } satisfies TReplayV6;
    expect(decodeReplayV6(encodeReplayV6(replay))).toEqual(replay);
    for (const moves of [
        [right],
        [left, left],
        [left, right, left],
        [left, { ...right, pilot: 1 as const }],
        [REPLAY.moves[0]],
    ])
        expect(() => encodeReplayV6({ ...replay, moves })).toThrow();
    expect(() => encodeReplayV6({ ...replay, mode: 'standard' })).toThrow();
    const bytes = fromBase64Url(encodeReplayV6(replay))!;
    bytes[2] = 0;
    expect(decodeReplayV6(toBase64Url(bytes))).toBeNull();
});
