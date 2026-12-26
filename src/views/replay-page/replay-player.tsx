'use client';

import { useEffect, useState } from 'react';
import type { TReplay, TReplayV6 } from '@/entities/replays';
import {
    duelMusic,
    pickSkyPreset,
    ReplayCanvas,
    useGameStore,
    type TBattleResult,
} from '@/features/game-engine';
import styles from './paired.module.css';
import { useI18n } from '@/shared/lib/i18n';
import { REPLAY_TEXT } from './replay.messages';
import Link from 'next/link';
import { battleMusic } from '@/shared/lib/audio';
import { ReplayHud } from './replay-hud';

type TReplayPlayerProps = {
    replay: TReplay | TReplayV6;
    wow?: boolean;
    challenge?: string;
    verified: TBattleResult | null;
};

export function ReplayPlayer({ replay, wow, verified, challenge }: TReplayPlayerProps) {
    const [paused, setPaused] = useState(false);
    const [run, setRun] = useState(0);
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
            setPaused(false);
            setRun((current) => current + 1);
        } else setPaused((current) => !current);
    }

    if (invalid)
        return (
            <main className="flex h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
                <p role="alert">{t(REPLAY_TEXT.invalid)}</p>
                <Link href="/">{t(REPLAY_TEXT.start)}</Link>
            </main>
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
                <ReplayCanvas
                    onBattleEvent={versus?.mode === 'duel' ? duelMusic : battleMusic}
                    onInvalid={() => setInvalid(true)}
                    key={run}
                    replay={replay}
                    wow={wow}
                    paused={paused}
                />
            </div>
            <div
                data-testid="replay-hud"
                className={versus ? styles.controls : 'shrink-0 border-y border-border bg-panel'}
            >
                <ReplayHud
                    versus={versus}
                    world={replay.version === 6 ? replay.world : undefined}
                    challenge={challenge}
                    key={run}
                    verified={verified}
                    paused={paused}
                    onToggle={toggle}
                    wow={wow}
                />
            </div>
        </main>
    );
}
