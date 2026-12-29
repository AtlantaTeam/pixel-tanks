import { beforeEach, expect, it, vi } from 'vitest';
import { encodeReplayV6, type TReplayV6 } from '@/entities/replays';
import { submitDailyScore } from '@/features/daily-challenge';
import { verifyBattle, battleRules, battleArsenal } from '@/features/game-engine';
import { submitVerifiedDaily } from './submit-verified-daily';

vi.mock('@/features/daily-challenge', () => ({
    getDailySeed: () => 'daily-2026-12-26',
    submitDailyScore: vi.fn(),
}));

const SLOTS = battleArsenal(battleRules(1));
const DAILY = {
    version: 6,
    rulesVersion: 2,
    mode: 'daily',
    world: 'volcano',
    botLevel: 1,
    seed: 'daily-2026-12-26',
    width: 1280,
    height: 800,
    insets: { top: 98, bottom: 124 },
    arsenal: { player: SLOTS, enemy: SLOTS },
    moves: SLOTS.map((_, slot) => ({ kind: 'fire' as const, slot, angle: -0.8, power: 7 })),
} satisfies TReplayV6;

beforeEach(() => vi.clearAllMocks());

it('передаёт в запись только результат серверного расчёта', async () => {
    let code = '';
    for (let count = 1; count <= SLOTS.length; count++) {
        code = encodeReplayV6({ ...DAILY, moves: DAILY.moves.slice(0, count) });
        if (verifyBattle(code)) break;
    }
    const calculated = verifyBattle(code);
    expect(calculated).not.toBeNull();
    await expect(submitVerifiedDaily(encodeReplayV6({ ...DAILY, world: 'city' }))).rejects.toThrow(
        'Запись не относится',
    );
    await expect(
        submitVerifiedDaily(encodeReplayV6({ ...DAILY, world: undefined })),
    ).rejects.toThrow('Запись не относится');
    await submitVerifiedDaily(code);
    expect(submitDailyScore).toHaveBeenCalledWith({
        seed: DAILY.seed,
        points: calculated?.points,
        opponent: 'Terminator',
    });
});

it('не записывает незаконченный, вчерашний и нештатный бой', async () => {
    for (const code of [
        encodeReplayV6({ ...DAILY, moves: [] }),
        encodeReplayV6({ ...DAILY, seed: 'daily-2026-12-25' }),
        encodeReplayV6({ ...DAILY, mode: 'workshop' }),
        'broken',
    ])
        await expect(submitVerifiedDaily(code)).rejects.toThrow();
    expect(submitDailyScore).not.toHaveBeenCalled();
});
