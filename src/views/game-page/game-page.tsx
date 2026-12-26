'use client';

import { useRef, useState } from 'react';
import {
    GameCanvas,
    duelMusic,
    selectIsBotTurn,
    useGameStore,
    type TBattleChallenge,
    type TGameCanvasHandle,
} from '@/features/game-engine';
import { MusicPlayer, PauseSound } from '@/features/music-player';
import { battleMusic } from '@/shared/lib/audio';
import { BattlePage } from './battle-page';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import {
    DEFAULT_WORLD,
    otherPilot,
    type TBattleDispatch,
    type TBotLevel,
    type TVersus,
    type TWorld,
} from '@/shared/model';
import type { TReplayInsets } from '@/entities/replays';
import { themeAttrs } from '@/shared/lib/theme';
import { LanguageSwitch } from '@/shared/ui';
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
    world?: TWorld;
    versus?: TVersus;
    seed?: string;
    challenge?: TBattleChallenge;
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
export function GamePage({
    seed,
    wow,
    challenge,
    versus,
    world = DEFAULT_WORLD,
}: TGamePageProps = {}) {
    const [isPaused, setIsPaused] = useState(false);
    const settings = usePlayerSettings((s) => s);
    const [battle, setBattle] = useState<{
        id: number;
        seed?: string | number;
        botLevel?: TBotLevel;
        versus?: TVersus;
        world: TWorld;
        field?: { width: number; height: number; insets: TReplayInsets };
    }>({
        id: 0,
        seed: challenge?.seed ?? seed,
        field: challenge?.field,
        botLevel: challenge?.botLevel,
        versus,
        world: challenge?.world ?? world,
    });
    const gameApiRef = useRef<TGameCanvasHandle>(null);

    // Ход бота (handoff «Ход бота»): весь --accent корня → маджента. Бой
    // окончен — тема нейтральна, финал темизирует себя сам через GameOverDialog.
    // Предикат — общий селектор стора (см. `selectIsBotTurn`).
    const isBotTurn = useGameStore(selectIsBotTurn);

    const dispatch: TBattleDispatch = (action) => gameApiRef.current?.dispatch(action) ?? false;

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
            url.searchParams.delete('challenge');
            if (battle.world !== DEFAULT_WORLD) url.searchParams.set('world', battle.world);
            else url.searchParams.delete('world');
            window.history.replaceState(null, '', url);
        }
        current.resetGame();
        setIsPaused(false);
        setBattle({
            id: battle.id + 1,
            seed: same ? (current.battleSeed ?? battle.seed) : undefined,
            field,
            botLevel: same ? battle.botLevel : undefined,
            world: battle.world,
            versus:
                battle.versus && current.isGameOver
                    ? { ...battle.versus, first: otherPilot(battle.versus.first) }
                    : battle.versus,
        });
    }

    const canvas = {
        seed: battle.seed,
        field: battle.field,
        botLevel: battle.botLevel,
        versus: battle.versus,
        world: battle.world,
        paused: isPaused,
        onPauseChange: setIsPaused,
        onRematch: restart,
        onBattleEvent: battle.versus?.mode === 'duel' ? duelMusic : battleMusic,
    };
    if (wow) return <BattlePage key={battle.id} game={canvas} />;

    // На телефоне пульт вверху, на планшете и компьютере внизу.
    // Язык занимает часть его ширины, оставляя место именам и счёту.
    const tools = (
        <div className="flex min-w-[92px] max-w-xs flex-1 items-center gap-1">
            <MusicPlayer compact />
            <LanguageSwitch variant="classic" />
        </div>
    );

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
                <GameCanvas ref={gameApiRef} {...canvas} />
                <TopHud
                    music={tools}
                    onPauseClick={() => dispatch({ type: 'pause' })}
                    dispatch={dispatch}
                />
                <AmmoEmptyToast />
                <WindShiftBanner />
                <SoundHintToast />
                <GameControls gameApiRef={gameApiRef} music={tools} />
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
                soundControls={<PauseSound />}
            />
        </main>
    );
}
