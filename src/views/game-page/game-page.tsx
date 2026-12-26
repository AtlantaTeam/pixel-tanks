'use client';

import { useRef, useState } from 'react';
import {
    GameCanvas,
    selectIsBotTurn,
    useGameStore,
    useBattleAudio,
    type TGameCanvasHandle,
} from '@/features/game-engine';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import type { TBattleDispatch } from '@/shared/model';
import type { TReplayInsets } from '@/entities/replays';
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
    const [isPaused, setIsPaused] = useState(false);
    const settings = usePlayerSettings((s) => s);
    const [battle, setBattle] = useState<{
        id: number;
        seed?: string | number;
        field?: { width: number; height: number; insets: TReplayInsets };
    }>({ id: 0, seed });
    const gameApiRef = useRef<TGameCanvasHandle>(null);

    // Ход бота (handoff «Ход бота»): весь --accent корня → маджента. Бой
    // окончен — тема нейтральна, финал темизирует себя сам через GameOverDialog.
    // Предикат — общий селектор стора (см. `selectIsBotTurn`).
    const isBotTurn = useGameStore(selectIsBotTurn);

    const dispatch: TBattleDispatch = (action) => gameApiRef.current?.dispatch(action) ?? false;

    useBattleAudio(isPaused);

    function restart(map: 'same' | 'new') {
        const current = useGameStore.getState();
        const same = map === 'same';
        const field =
            same && current.battleField && current.battleInsets
                ? { ...current.battleField, insets: current.battleInsets }
                : undefined;
        if (!same) {
            const url = new URL(window.location.href);
            url.searchParams.delete('seed');
            window.history.replaceState(null, '', url);
        }
        current.resetGame();
        setIsPaused(false);
        setBattle({
            id: battle.id + 1,
            seed: same ? (current.battleSeed ?? battle.seed) : undefined,
            field,
        });
    }

    return (
        <main
            className="safe-area-inset relative h-dvh overflow-hidden"
            {...themeAttrs({
                faction: isBotTurn ? 'enemy' : undefined,
                intensity: settings.calmHud ? 'calm' : 'normal',
            })}
        >
            {/* У нового боя свои счётчики и таймеры. Иначе первые кадры показывают
                восстановление HP от финального счёта предыдущей партии. */}
            <div key={battle.id} className="contents" inert={isPaused}>
                <GameCanvas
                    ref={gameApiRef}
                    seed={battle.seed}
                    field={battle.field}
                    wow={wow}
                    paused={isPaused}
                    onPauseChange={setIsPaused}
                    onRematch={restart}
                />
                <TopHud onPauseClick={() => dispatch({ type: 'pause' })} dispatch={dispatch} />
                <AmmoEmptyToast />
                <WindShiftBanner />
                <SoundHintToast compact={wow} />
                <GameControls gameApiRef={gameApiRef} wow={wow} />
                <GameOverDialog
                    seed={typeof battle.seed === 'string' ? battle.seed : undefined}
                    onRematch={(map) => dispatch({ type: 'rematch', map })}
                />
            </div>
            <PauseOverlay
                open={isPaused}
                onResume={() => dispatch({ type: 'resume' })}
                onRestart={() => dispatch({ type: 'rematch', map: 'same' })}
                settings={settings}
            />
        </main>
    );
}
