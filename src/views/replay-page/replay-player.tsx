'use client';

import { useEffect, useState } from 'react';
import type { TReplay, TReplayV6 } from '@/entities/replays';
import { ReplayCanvas, useGameStore, type TBattleResult } from '@/features/game-engine';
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

    return (
        <main className="safe-area-inset flex h-dvh flex-col justify-center overflow-hidden bg-bg">
            <div
                className="relative min-h-0 w-full overflow-hidden"
                style={
                    replay.version === 6 && replay.rulesVersion === 2
                        ? { aspectRatio: replay.width / replay.height }
                        : { flex: 1 }
                }
            >
                <ReplayCanvas
                    onBattleEvent={battleMusic}
                    key={run}
                    replay={replay}
                    wow={wow}
                    paused={paused}
                />
            </div>
            <div data-testid="replay-hud" className="shrink-0 border-y border-border bg-panel">
                <ReplayHud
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
