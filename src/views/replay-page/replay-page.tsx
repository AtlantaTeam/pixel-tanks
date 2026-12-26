import Link from 'next/link';
import { ReplayText } from './replay-text';
import { REPLAY_TEXT as TEXT } from './replay.messages';
import { decodeBattleReplay } from '@/entities/replays';
import { hasStockArsenal, verifyBattle } from '@/features/game-engine';
import { BattleStatus } from '@/widgets/battle-status';
import { buttonClasses, LanguageSwitch } from '@/shared/ui';
import { ReplayPlayer } from './replay-player';

type TReplayPageProps = {
    code: string;
    wow?: boolean;
};

/**
 * Страница просмотра реплея: декодирует код из URL на сервере и отдаёт бой
 * движку на воспроизведение. Публичная — работает на чистом браузере без
 * регистрации. Невалидный код (мусор, обрезанная ссылка, чужая версия
 * формата) — честный error-state со ссылкой сыграть самому.
 */
export function ReplayPage({ code, wow }: TReplayPageProps) {
    const replay = decodeBattleReplay(code);

    // Сервер проверяет последовательность и завершённость v6 перед запуском плеера.
    const paired = replay?.version === 6 && (replay.mode === 'duel' || replay.mode === 'team');
    const needsVerification = replay?.version === 6 && replay.rulesVersion === 2 && !paired;
    const verified = needsVerification ? verifyBattle(code) : null;
    if (!replay || (needsVerification && !verified) || (paired && !hasStockArsenal(replay))) {
        if (wow !== false)
            return (
                <BattleStatus
                    kind="replay"
                    title={TEXT.missing}
                    description={TEXT.invalid}
                    start={TEXT.start}
                />
            );
        return (
            <main className="safe-area-inset flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden p-4 text-center">
                <LanguageSwitch variant="classic" floating />
                <h1 className="font-display text-h2 text-primary uppercase">
                    <ReplayText message={TEXT.missing} />
                </h1>
                <p className="max-w-md text-body text-text-muted">
                    <ReplayText message={TEXT.invalid} />
                </p>
                <Link href="/game" className={buttonClasses('primary', 'md')}>
                    <ReplayText message={TEXT.start} />
                </Link>
            </main>
        );
    }

    return (
        <ReplayPlayer
            key={code}
            replay={replay}
            wow={paired || wow !== false}
            verified={verified}
            challenge={verified ? code : undefined}
        />
    );
}
