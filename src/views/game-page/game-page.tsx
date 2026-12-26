'use client';

import { useEffect, useRef, useState } from 'react';
import {
    GameCanvas,
    selectIsBotTurn,
    useGameStore,
    type TGameCanvasHandle,
} from '@/features/game-engine';
import { MusicPlayer, PauseSound } from '@/features/music-player';
import { battleMusic } from '@/shared/lib/audio';
import { themeAttrs } from '@/shared/lib/theme';
import {
    AmmoEmptyToast,
    GameControls,
    SoundHintToast,
    WindShiftBanner,
} from '@/widgets/game-controls';
import { GameOverDialog } from '@/widgets/game-over-dialog';
import { PauseOverlay } from '@/widgets/pause-overlay';
import { TopHud } from '@/widgets/top-hud';
import { BattlePage } from './battle-page';

type TGamePageProps = {
    seed?: string;
    wow?: boolean;
};

/**
 * Арена — `position:absolute; inset:0` во весь экран (handoff «Боевой экран»),
 * верхний HUD и палуба — оверлеи поверх неё, а не соседи во flex-колонке: иначе
 * высота полос ужимала бы канвас на каждом брейкпоинте по-своему (см. докблок
 * `TopHud`). Манёвр/выстрел палубы дёргают движок напрямую через общий ref
 * (`TGameCanvasHandle`) — стор их не хранит. `AmmoEmptyToast` — сосед палубы
 * здесь же, не её DOM-потомок (issue #448): свой слой поверх арены, позиция
 * не зависит от состава/высоты деки по брейкпоинту.
 */
export function GamePage({ seed, wow }: TGamePageProps = {}) {
    return wow ? <BattlePage initialSeed={seed} /> : <ClassicGame seed={seed} />;
}

function ClassicGame({ seed }: TGamePageProps) {
    const [isPaused, setIsPaused] = useState(false);
    const [match, setMatch] = useState(0);
    useEffect(() => {
        battleMusic({ type: 'pause', paused: isPaused });
        return () => {
            battleMusic({ type: 'pause', paused: false });
        };
    }, [isPaused]);
    const resetGame = useGameStore((s) => s.resetGame);
    const restart = () => {
        setIsPaused(false);
        resetGame();
        setMatch((n) => n + 1);
    };
    const gameApiRef = useRef<TGameCanvasHandle>(null);

    // Ход бота (handoff «Ход бота»): весь --accent корня → маджента. Бой
    // окончен — тема нейтральна, финал темизирует себя сам через GameOverDialog.
    // Предикат — общий селектор стора (см. `selectIsBotTurn`).
    const isBotTurn = useGameStore(selectIsBotTurn);

    return (
        <main
            className="safe-area-inset relative h-dvh overflow-hidden"
            {...themeAttrs({ faction: isBotTurn ? 'enemy' : undefined })}
        >
            <GameCanvas key={match} ref={gameApiRef} seed={seed} onBattleEvent={battleMusic} />
            <TopHud music={<MusicPlayer compact />} onPauseClick={() => setIsPaused(true)} />
            <AmmoEmptyToast />
            {/* Плашка смены ветра бурей (#547): свой слой поверх арены, как
                `AmmoEmptyToast` — показывается в момент смены и сама гаснет. */}
            <WindShiftBanner />
            <SoundHintToast />
            <GameControls gameApiRef={gameApiRef} music={<MusicPlayer compact />} />
            <GameOverDialog seed={seed} onRestart={restart} />
            <PauseOverlay
                open={isPaused}
                onResume={() => setIsPaused(false)}
                onRestart={restart}
                soundControls={<PauseSound />}
            />
        </main>
    );
}
