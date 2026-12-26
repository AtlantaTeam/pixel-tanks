'use client';
import { useEffect, useRef } from 'react';
import { getDailySeed, isDailySeed, submitDailyScore } from '@/features/daily-challenge';
import { encodeReplayV6, type TReplayV6 } from '@/entities/replays';
import { BOT_NAME } from '@/shared/config';
import { submitVerifiedDaily } from '../api/submit-verified-daily';

/**
 * Помечает seed «Боя дня» как отправленный на уровне сессии браузера, чтобы
 * «Новая игра» (reload того же daily-URL) не давала переотправить результат
 * повторно. До Auth это не полная защита от накрутки (нужен серверный дедуп
 * `user+dailySeed`), но убирает тривиальный «сыграл → reload → снова отправил».
 */
const submittedStorageKey = (seed: string) => `daily-submitted:${seed}`;

const wasDailyScoreSubmitted = (seed: string): boolean => {
    if (typeof window === 'undefined') return false;
    try {
        return window.sessionStorage.getItem(submittedStorageKey(seed)) !== null;
    } catch {
        return false;
    }
};

const markDailyScoreSubmitted = (seed: string): void => {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(submittedStorageKey(seed), '1');
    } catch {
        // sessionStorage недоступен (приватный режим и т.п.) — не критично.
    }
};

export function useDailySubmission(
    seed: string | undefined,
    replayV6: TReplayV6 | null,
    points?: number,
) {
    const submittedRef = useRef(false);
    useEffect(() => {
        if (!seed || !isDailySeed(seed) || submittedRef.current) return;
        if (replayV6?.rulesVersion === 2 && seed !== getDailySeed()) return;
        if (wasDailyScoreSubmitted(seed)) return;
        const submission =
            replayV6?.rulesVersion === 2
                ? submitVerifiedDaily(encodeReplayV6(replayV6))
                : points === undefined
                  ? undefined
                  : submitDailyScore({ seed, points, opponent: BOT_NAME });
        if (!submission) return;
        submittedRef.current = true;
        submission
            .then(() => markDailyScoreSubmitted(seed))
            .catch((error) => {
                // Ошибку не глотаем: игрок иначе думает, что результат учтён.
                // Ref сбрасываем, чтобы повтор был возможен (напр. после reload).
                console.error('Не удалось записать результат «Боя дня»', error);
                submittedRef.current = false;
            });
    }, [seed, points, replayV6]);
}
