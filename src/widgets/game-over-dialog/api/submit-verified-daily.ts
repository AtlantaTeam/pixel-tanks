'use server';

import { decodeReplayV6 } from '@/entities/replays';
import { getDailySeed, submitDailyScore } from '@/features/daily-challenge';
import { verifyBattle } from '@/features/game-engine';
import { BOT_NAME } from '@/shared/config';
import { dailyWorld, DEFAULT_WORLD } from '@/shared/model';

/** Для новой записи браузер передаёт только код. Дату, очки и соперника определяет сервер. */
export async function submitVerifiedDaily(code: string) {
    const replay = decodeReplayV6(code);
    if (
        !replay ||
        replay.mode !== 'daily' ||
        replay.seed !== getDailySeed() ||
        (replay.world ?? DEFAULT_WORLD) !== dailyWorld(replay.seed)
    ) {
        throw new RangeError('Запись не относится к текущему бою дня');
    }
    const result = verifyBattle(code);
    if (!result) throw new RangeError('Бой не прошёл проверку');
    await submitDailyScore({ seed: replay.seed, points: result.points, opponent: BOT_NAME });
}
