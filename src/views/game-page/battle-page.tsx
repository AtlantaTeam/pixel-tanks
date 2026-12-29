'use client';

import { useRef, useState, type ComponentPropsWithoutRef } from 'react';
import Link from 'next/link';
import {
    GameCanvas,
    SpaceCrew,
    computeBattleStats,
    computeLeaderboardPoints,
    deriveOutcome,
    pickSkyPreset,
    useGameStore,
    type TGameCanvasHandle,
    type TShotResult,
    type TShotStrip,
} from '@/features/game-engine';
import { MusicPlayer, PauseSound } from '@/features/music-player';
import { encodeReplayV6 } from '@/entities/replays';
import { useDailySubmission } from '@/widgets/game-over-dialog';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import { useI18n } from '@/shared/lib/i18n';
import { ArmorButton, armorButtonClass, Dialog, Icon } from '@/shared/ui';
import { BattleDeck } from '@/widgets/game-controls';
import { BattleHud } from '@/widgets/top-hud';
import { BattleLoading, BattleBackdrop } from '@/widgets/battle-status';
import { BattlePause } from '@/widgets/pause-overlay';
import { ShotComic } from './shot-comic';
import { ChangeWorld } from './change-world';
import { PassTurn } from './pass-turn';
import { VersusEnd } from './versus-end';
import { RoomControls, type TRoomView } from './room-controls';
import online from './room.module.css';
import { BATTLE_TEXT as TEXT } from './battle.messages';

function ImpactNote({ result, duel }: { result: TShotResult; duel?: boolean }) {
    const { t } = useI18n();
    const scale = useGameStore((s) => s.battleField?.width ?? 1000);
    const vertical = Math.round(
        (result.y - result.targetY) / Math.max(0.5, Math.min(1.5, scale / 1000)),
    );
    const horizontal = Math.abs(result.offset) >= Math.abs(vertical);
    const miss = horizontal
        ? result.offset < 0
            ? TEXT.short
            : TEXT.over
        : vertical > 0
          ? TEXT.below
          : TEXT.above;
    const d = Math.abs(horizontal ? result.offset : vertical);
    const target = result.side === 'player' || duel;
    const amount = result.dealt || result.self;
    const rare = result.last
        ? TEXT.final
        : result.bounces
          ? TEXT.ricochet
          : result.long
            ? TEXT.distance
            : null;
    const label = !result.dealt
        ? result.self
            ? TEXT.self
            : miss
        : (rare ?? (target ? (result.direct ? TEXT.direct : TEXT.splash) : TEXT.incoming));
    if (!target && !amount) return null;
    return (
        <output
            role="status"
            className="impact-note"
            data-damage={amount}
            data-rare={!!(rare && result.dealt)}
        >
            {t(label, { d })}
            {amount > 0 && <b> −{amount}</b>}
        </output>
    );
}

function RoundEnd({ restart, best }: { restart: (same: boolean) => void; best?: TShotStrip }) {
    const { t } = useI18n();
    const hp = useGameStore((s) => s.finalHp);
    const seed = useGameStore((s) => s.battleSeed);
    const replay = useGameStore((s) => s.replayV6);
    const daily = replay?.mode === 'daily';
    useDailySubmission(daily ? replay.seed : undefined, replay);
    const playback = replay ? '/replay/' + encodeReplayV6(replay) + '?look=wow' : undefined;
    const [copy, setCopy] = useState('');
    const [copied, setCopied] = useState(false);

    async function challenge() {
        if (!playback) return;
        const url = new URL(playback, window.location.origin);
        try {
            await navigator.clipboard.writeText(url.href);
            setCopy('');
            setCopied(true);
        } catch {
            setCopied(false);
            setCopy(url.href);
        }
    }
    const stats = useGameStore((s) => s.finalStats);
    if (!hp || !stats) return null;
    const outcome = deriveOutcome(hp.player, hp.enemy);
    const summary = computeBattleStats({
        playerHp: hp.player,
        enemyHp: hp.enemy,
        ...stats,
    });
    const { damage, accuracy } = summary;
    return (
        <Dialog
            open
            aria-labelledby="game-over-title"
            className="battle-result battle-dialog armor-plate"
        >
            <div className="battle-summary" data-outcome={outcome}>
                <h2 className="armor-title" id="game-over-title">
                    {t(
                        outcome === 'victory'
                            ? TEXT.won
                            : outcome === 'defeat'
                              ? TEXT.lost
                              : TEXT.tied,
                    )}
                </h2>
                {best && <ShotComic shot={best} seed={seed} />}
                {daily && (
                    <p className="font-ui text-xs text-warning">
                        {t(TEXT.daily, { points: computeLeaderboardPoints(summary) })}
                    </p>
                )}
                <dl>
                    <div>
                        <dt>{t(TEXT.damage)}</dt>
                        <dd>{damage}</dd>
                    </div>
                    <div>
                        <dt>{t(TEXT.accuracy)}</dt>
                        <dd>{accuracy}%</dd>
                    </div>
                    <div>
                        <dt>{t(TEXT.shots)}</dt>
                        <dd>{stats.shots}</dd>
                    </div>
                </dl>
                <div className="battle-route">
                    <button type="button" className="armor-fire" onClick={() => restart(false)}>
                        {t(TEXT.again)}
                    </button>
                    <ChangeWorld world={replay?.world} />
                </div>
                <div className="battle-modal-actions">
                    <button type="button" className="armor-key" onClick={() => restart(true)}>
                        <Icon name="replay" size={18} />
                        {t(TEXT.rematch)}
                    </button>
                    <Link className="armor-key" href="/?look=wow">
                        {t(TEXT.home)}
                    </Link>
                </div>
                {playback && (
                    <div className="battle-invite-links">
                        <Link
                            href={playback}
                            prefetch={false}
                            className={armorButtonClass('ghost', 'sm')}
                        >
                            <Icon name="play" size={18} />
                            {t(TEXT.watch)}
                        </Link>
                        <ArmorButton
                            size="sm"
                            data-metal="gold"
                            variant="accent"
                            onClick={challenge}
                            aria-live="polite"
                        >
                            <Icon name={copied ? 'check' : 'share'} size={18} />
                            {t(copied ? TEXT.copied : TEXT.share)}
                        </ArmorButton>
                    </div>
                )}
                {copy && (
                    <label className="battle-invite-copy">
                        <span role="status">{t(TEXT.copyHint)}</span>
                        <input
                            readOnly
                            value={copy}
                            aria-label={t(TEXT.share)}
                            onFocus={(event) => event.target.select()}
                            onClick={(event) => event.currentTarget.select()}
                        />
                    </label>
                )}
            </div>
        </Dialog>
    );
}

export function BattlePage({
    game,
    room,
}: {
    game: ComponentPropsWithoutRef<typeof GameCanvas>;
    room?: TRoomView;
}) {
    const paused = game.paused ?? false;
    const [risk, setRisk] = useState(false);
    const [best, setBest] = useState<TShotStrip>();
    const [rightBest, setRightBest] = useState<TShotStrip>();
    const [highFive, setHighFive] = useState(false);
    const pilot = useGameStore((s) => s.pilot);
    const handoff = useGameStore((s) => s.handoff);
    const versus = game.versus;
    const calm = usePlayerSettings((s) => s.calmHud);
    const [result, setResult] = useState<TShotResult>();
    const ref = useRef<TGameCanvasHandle>(null);
    const current = useGameStore((s) => s.battleSeed);
    const turn = useGameStore((s) => s.turn);
    const networkLock = !room
        ? undefined
        : room.snapshot.seat === null
          ? 'watching'
          : !room.connection.connected || room.connection.sending
            ? 'syncing'
            : room.snapshot.seat !== pilot || room.snapshot.game.turn !== pilot
              ? 'partner'
              : undefined;
    // У просмотра нет собственной записи. Его итог не должен открывать финал новой арены.
    const over = useGameStore((s) => s.isGameOver && s.replayV6?.rulesVersion === 2);
    const sky = pickSkyPreset(current ?? game.seed ?? '42').id;
    const restart = (same: boolean) =>
        ref.current?.dispatch({ type: 'rematch', map: same ? 'same' : 'new' });

    return (
        <SpaceCrew value={game.world === 'moon'}>
            <main
                className={
                    'battle safe-area-inset relative h-dvh overflow-hidden' +
                    (room ? ' ' + online.board : '')
                }
                data-sky={sky}
                data-turn={turn}
                data-mode={versus?.mode}
                data-world={game.world}
                data-pilot={pilot}
                data-seat={room ? (room.snapshot.seat ?? 'spectator') : undefined}
                data-match={room?.snapshot.game.no}
                data-seq={room?.snapshot.game.moves.length}
                data-intensity={calm ? 'calm' : undefined}
            >
                <div className="relative h-full" inert={paused || over || handoff}>
                    {game.field && <BattleBackdrop field={game.field} />}
                    <BattleLoading />
                    <GameCanvas
                        {...game}
                        wow
                        ref={ref}
                        onResult={setResult}
                        onBestShot={(shot) =>
                            shot.result.side === 'enemy' ? setRightBest(shot) : setBest(shot)
                        }
                        onRisk={setRisk}
                    />
                    <BattleHud
                        versus={versus}
                        music={<MusicPlayer compact />}
                        onPause={() => ref.current?.dispatch({ type: 'pause' })}
                    />
                    <BattleDeck
                        gameApiRef={ref}
                        risk={risk}
                        versus={versus}
                        networkLock={networkLock}
                    />
                    {result && (
                        <ImpactNote
                            key={`impact-${result.shot}`}
                            result={result}
                            duel={versus?.mode === 'duel'}
                        />
                    )}
                    {room && !over && <RoomControls {...room} />}
                </div>
                {handoff && !paused && versus && pilot !== undefined && (
                    <PassTurn
                        pilot={pilot}
                        versus={versus}
                        onContinue={() => ref.current?.dispatch({ type: 'takeTurn' })}
                        onHighFive={() => setHighFive(true)}
                    />
                )}
                <BattlePause
                    open={paused}
                    versus={versus}
                    onResume={() => ref.current?.dispatch({ type: 'resume' })}
                    onRestart={room ? undefined : () => restart(true)}
                    soundControls={<PauseSound />}
                />
                {over &&
                    (versus ? (
                        <VersusEnd
                            versus={versus}
                            best={best}
                            rightBest={rightBest}
                            room={room}
                            restart={restart}
                            highFive={highFive || !!room?.snapshot.highFive}
                        />
                    ) : (
                        <RoundEnd restart={restart} best={best} />
                    ))}
            </main>
        </SpaceCrew>
    );
}
