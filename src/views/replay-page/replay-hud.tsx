'use client';

import Link from 'next/link';
import { useI18n } from '@/shared/lib/i18n';
import { REPLAY_TEXT as TEXT } from './replay.messages';
import { PILOTS, useGameStore, type TBattleResult } from '@/features/game-engine';
import { otherPilot, type TVersus, type TWorld } from '@/shared/model';
import { ReplayDesk, type TPlayShot } from './replay-desk';
import { MusicPlayer } from '@/features/music-player';
import { BOT_NAME } from '@/shared/config';
import { useAnimatedValue } from '@/shared/lib/animation';
import { Button, buttonClasses, Icon } from '@/shared/ui';

/**
 * HUD просмотра реплея: счёт из того же store, что и в живом бою, бейдж
 * «Реплей» и выход в собственную игру. Управления нет — бой идёт сам.
 */
export function ReplayHud({
    verified,
    challenge,
    paused,
    onToggle,
    wow,
    versus,
    world,
    seed,
    shot,
    reply,
}: {
    seed?: number | string;
    shot?: TPlayShot;
    reply?: string;
    versus?: TVersus;
    world?: TWorld;
    verified?: TBattleResult | null;
    challenge?: string;
    paused?: boolean;
    onToggle?: () => void;
    wow?: boolean;
} = {}) {
    const { t } = useI18n();
    const playerHp = useGameStore((s) => s.hp.player);
    const enemyHp = useGameStore((s) => s.hp.enemy);
    const isGameOver = useGameStore((s) => s.isGameOver);
    const pilot = useGameStore((s) => s.pilot);
    const duel = versus?.mode === 'duel';
    const first = versus?.first ?? 0;
    const left = duel ? t(PILOTS[first].name) : versus ? t(TEXT.crew) : t(TEXT.player);
    const right = duel ? t(PILOTS[otherPilot(first)].name) : versus ? t(TEXT.terminator) : BOT_NAME;
    const worldQuery = world ? '&world=' + world : '';

    // Как в GameControls: HP скачет в сторе, HUD плавно дотягивает число.
    const displayedPlayerHp = Math.round(useAnimatedValue(playerHp));
    const displayedEnemyHp = Math.round(useAnimatedValue(enemyHp));

    const href = versus
        ? '/game?mode=' + versus.mode + '&assist=' + versus.assist.map(Number).join('') + worldQuery
        : challenge
          ? '/game?look=wow&challenge=' + challenge
          : wow
            ? '/game?look=wow' + worldQuery
            : '/game?look=classic';
    if (wow)
        return (
            <ReplayDesk
                left={displayedPlayerHp}
                right={displayedEnemyHp}
                paused={!!paused}
                onToggle={onToggle}
                over={isGameOver}
                verified={verified}
                versus={versus}
                challenge={challenge}
                href={href}
                shot={shot}
                seed={seed}
                reply={reply}
            />
        );

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 sm:gap-4 sm:p-4">
            <div className="flex items-center gap-1 font-ui text-xs text-accent" aria-live="polite">
                {isGameOver ? (
                    t(TEXT.over)
                ) : (
                    <>
                        <Icon name="play" size={12} />
                        {t(TEXT.replay)}
                        {versus && pilot !== undefined && (
                            <b style={{ color: PILOTS[pilot].color }}>{t(PILOTS[pilot].name)}</b>
                        )}
                    </>
                )}
            </div>

            <div className="flex items-center gap-3 sm:gap-6">
                <div className="flex items-baseline gap-2">
                    <span className="font-ui text-xs text-text-muted">{left}</span>
                    <span
                        className="font-ui text-hud text-primary tabular-nums"
                        style={duel ? { color: PILOTS[first].color } : undefined}
                    >
                        {displayedPlayerHp}
                    </span>
                </div>
                <span className="font-ui text-xs text-text-muted">:</span>
                <div className="flex items-baseline gap-2">
                    <span
                        className="font-ui text-hud text-danger tabular-nums"
                        style={duel ? { color: PILOTS[otherPilot(first)].color } : undefined}
                    >
                        {displayedEnemyHp}
                    </span>
                    <span className="font-ui text-xs text-text-muted">{right}</span>
                </div>
            </div>

            {isGameOver && verified && (
                <span className="font-ui text-xs text-text" data-testid="verified-result">
                    {playerHp === verified.hp.player && enemyHp === verified.hp.enemy
                        ? t(TEXT.verified, { points: verified.points })
                        : t(TEXT.mismatch)}
                </span>
            )}

            {onToggle && <MusicPlayer compact />}
            {onToggle && (
                <Button variant="ghost" size="sm" onClick={onToggle} className="m-0 gap-2">
                    <Icon name={isGameOver ? 'replay' : paused ? 'play' : 'pause'} size={14} />
                    {t(isGameOver ? TEXT.restart : paused ? TEXT.resume : TEXT.pause)}
                </Button>
            )}
            <Link
                href={href}
                prefetch={false}
                className={buttonClasses(challenge ? 'primary' : 'ghost', 'sm', 'm-0')}
            >
                {t(versus ? TEXT.pair : challenge ? TEXT.challenge : TEXT.start)}
            </Link>
        </div>
    );
}
