'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { TReplay, TReplayV6 } from '@/entities/replays';
import {
    PilotTank,
    SpaceCrew,
    duelMusic,
    ReplayCanvas,
    pickSkyPreset,
    useGameStore,
    type TBattleResult,
} from '@/features/game-engine';
import { useI18n } from '@/shared/lib/i18n';
import { REPLAY_TEXT } from './replay.messages';
import Link from 'next/link';
import { battleMusic } from '@/shared/lib/audio';
import { ReplayHud } from './replay-hud';
import { TankEmblem } from '@/entities/tank-skins';
import { otherPilot } from '@/shared/model';
import type { TBotReply } from '@/entities/bot-messages';
import type { TPlayShot } from './replay-desk';
import { BattleBackdrop, BattleLoading, BattleStatus } from '@/widgets/battle-status';
import styles from './replay.module.css';

type TReplayPlayerProps = {
    replay: TReplay | TReplayV6;
    wow?: boolean;
    challenge?: string;
    verified: TBattleResult | null;
};

export function ReplayPlayer({ replay, wow, verified, challenge }: TReplayPlayerProps) {
    const [paused, setPaused] = useState(false);
    const [run, setRun] = useState(0);
    const [shot, setShot] = useState<TPlayShot>();
    const [reply, setReply] = useState<TBotReply>();
    useEffect(() => {
        if (!reply) return;
        const id = window.setTimeout(() => setReply(undefined), 2950);
        return () => window.clearTimeout(id);
    }, [reply]);
    const [invalid, setInvalid] = useState(false);
    const { t } = useI18n();
    const versus =
        replay.version === 6 && (replay.mode === 'duel' || replay.mode === 'team')
            ? replay
            : undefined;
    const over = useGameStore((state) => state.isGameOver);

    useEffect(() => {
        function visibilityChanged() {
            if (document.hidden && !over) setPaused(true);
        }
        function keyDown(event: KeyboardEvent) {
            if (
                over ||
                event.repeat ||
                event.defaultPrevented ||
                event.key !== ' ' ||
                (event.target instanceof Element &&
                    event.target.closest('button,a,input,select,textarea,[role=dialog]'))
            )
                return;
            event.preventDefault();
            setPaused((current) => !current);
        }
        document.addEventListener('visibilitychange', visibilityChanged);
        window.addEventListener('keydown', keyDown);
        return () => {
            document.removeEventListener('visibilitychange', visibilityChanged);
            window.removeEventListener('keydown', keyDown);
        };
    }, [over]);

    function toggle() {
        if (over) {
            useGameStore.getState().resetGame();
            setShot(undefined);
            setReply(undefined);
            setPaused(false);
            setRun((current) => current + 1);
        } else setPaused((current) => !current);
    }

    if (invalid && wow)
        return (
            <BattleStatus
                kind="replay"
                title={t(REPLAY_TEXT.missing)}
                description={t(REPLAY_TEXT.invalid)}
                start={t(REPLAY_TEXT.start)}
            />
        );
    if (invalid)
        return (
            <main className="flex h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
                <p role="alert">{t(REPLAY_TEXT.invalid)}</p>
                <Link href="/">{t(REPLAY_TEXT.start)}</Link>
            </main>
        );
    const arena = (
        <ReplayCanvas
            onBattleEvent={(event) => {
                if (wow && event.type === 'shot') {
                    setShot(event);
                    setReply(undefined);
                }
                if (versus?.mode === 'duel') duelMusic(event);
                else battleMusic(event);
            }}
            onCompactReply={wow ? setReply : undefined}
            onInvalid={() => setInvalid(true)}
            key={run}
            replay={replay}
            wow={wow}
            paused={paused}
        />
    );
    const controls = (
        <ReplayHud
            versus={versus}
            world={replay.version === 6 ? replay.world : undefined}
            challenge={challenge}
            key={run}
            verified={verified}
            paused={paused}
            onToggle={toggle}
            wow={wow}
            seed={replay.seed}
            shot={shot}
            reply={reply?.text}
        />
    );
    // У источника остаётся полный логический кадр. Если его приходится
    // уменьшать, вначале убираем часть полей за записанными HUD и палубой.
    const inset = replay.insets;
    const reserve = inset ? inset.top + inset.bottom : 0;
    const usable = replay.height - Math.min(replay.height * 0.46, reserve * 0.83);
    const origin = (reserve && inset ? (100 * inset.top) / reserve : 50) + '%';
    const space = replay.version === 6 && replay.world === 'moon';
    if (wow)
        return (
            <SpaceCrew value={space}>
                <main
                    className={'battle safe-area-inset h-dvh overflow-hidden ' + styles.cinema}
                    data-mode={versus?.mode}
                    data-world={replay.version === 6 ? (replay.world ?? 'mountains') : undefined}
                    data-sky={pickSkyPreset(replay.seed).id}
                    data-paused={paused}
                    data-over={over}
                >
                    <BattleBackdrop />
                    <div
                        className={styles.layout}
                        data-format={replay.width < replay.height ? 'vertical' : 'wide'}
                        style={
                            {
                                '--record-ratio': replay.width / replay.height,
                                '--safe-ratio': replay.width / usable,
                                '--alignment': origin,
                            } as CSSProperties
                        }
                    >
                        <div className={styles.portraits} aria-hidden>
                            {versus || space ? (
                                <PilotTank pilot={versus?.first ?? 0} />
                            ) : (
                                <TankEmblem />
                            )}
                            <b className="armor-title">VS</b>
                            {versus?.mode === 'duel' ? (
                                <PilotTank pilot={otherPilot(versus.first)} mirror />
                            ) : space ? (
                                <PilotTank pilot={0} rival mirror />
                            ) : (
                                <TankEmblem enemy />
                            )}
                        </div>
                        <div className={styles.screen}>
                            <div className={styles.frame}>
                                <div className={styles.picture}>
                                    <div className={styles.projection}>{arena}</div>
                                    <BattleLoading film />
                                </div>
                            </div>
                        </div>
                        <div data-testid="replay-hud" className={styles.controls}>
                            {controls}
                        </div>
                    </div>
                </main>
            </SpaceCrew>
        );
    return (
        <main
            data-mode={versus?.mode}
            data-world={replay.version === 6 ? (replay.world ?? 'mountains') : undefined}
            className={
                'safe-area-inset flex h-dvh flex-col justify-center overflow-hidden ' +
                (versus ? 'battle-theme ' + styles.view : 'bg-bg')
            }
            data-sky={versus ? pickSkyPreset(versus.seed).id : undefined}
        >
            <div
                className="relative min-h-0 w-full overflow-hidden"
                style={
                    replay.version === 6 && replay.rulesVersion === 2
                        ? { aspectRatio: replay.width / replay.height }
                        : { flex: 1 }
                }
            >
                {arena}
            </div>
            <div data-testid="replay-hud" className="shrink-0 border-y border-border bg-panel">
                {controls}
            </div>
        </main>
    );
}
