import Link from 'next/link';
import {
    PILOTS,
    PilotTank,
    PixelHeart,
    useGameStore,
    type TShotStrip,
} from '@/features/game-engine';
import { encodeReplayV6 } from '@/entities/replays';
import { useI18n } from '@/shared/lib/i18n';
import { otherPilot, type TVersus } from '@/shared/model';
import { Dialog, Icon } from '@/shared/ui';
import { BATTLE_TEXT as TEXT } from './battle.messages';
import { ShotComic } from './shot-comic';
import { ChangeWorld } from './change-world';
import { RoomControls, type TRoomView } from './room-controls';
import styles from './versus.module.css';

type TProps = {
    room?: TRoomView;
    versus: TVersus;
    best?: TShotStrip;
    rightBest?: TShotStrip;
    highFive: boolean;
    restart: (same: boolean) => void;
};

export function VersusEnd({ versus, best, rightBest, highFive, restart, room }: TProps) {
    const { t } = useI18n();
    const hp = useGameStore((s) => s.finalHp);
    const replay = useGameStore((s) => s.replayV6);
    if (!hp || !replay) return null;
    const { first, mode } = versus;
    const team = mode === 'team';
    const second = otherPilot(first);
    const tie = hp.player === hp.enemy;
    const win = hp.player > hp.enemy;
    const winner = win ? first : second;
    const title = tie
        ? t(TEXT.tied)
        : team
          ? t(win ? TEXT.teamWin : TEXT.teamLoss)
          : t(TEXT.duoWin, { name: t(PILOTS[winner].name) });
    const comic = team || win ? best : (rightBest ?? best);
    const playback =
        '/replay/' + (room?.snapshot.game.replay ?? encodeReplayV6(replay)) + '?look=wow';
    return (
        <Dialog
            open
            aria-labelledby="game-over-title"
            className={'battle-result battle-dialog armor-plate ' + styles.result}
        >
            <div className="battle-summary">
                <h2
                    className={'armor-title ' + styles.heading}
                    id="game-over-title"
                    style={{ color: team || tie ? 'var(--armor-gold)' : PILOTS[winner].color }}
                >
                    {title}
                </h2>
                <div className={styles.finish}>
                    {([first, second] as const).map((pilot, index) => {
                        const won = !tie && (team ? win : pilot === winner);
                        return (
                            <div
                                key={pilot}
                                className={styles.finalist}
                                style={{ color: PILOTS[pilot].color }}
                            >
                                <PilotTank
                                    pilot={pilot}
                                    crown={won}
                                    mood={won ? 'cheer' : tie ? 'wink' : 'oops'}
                                    mirror={index === 1}
                                />
                                {!team && !tie && !won && (
                                    <span className={styles.flag}>{t(TEXT.another)}</span>
                                )}
                                <strong>{t(PILOTS[pilot].name)}</strong>
                            </div>
                        );
                    })}
                    <div className={styles.score}>
                        {team && <PixelHeart />}
                        <span>
                            {hp.player} · {hp.enemy}
                        </span>
                        {team && (
                            <small>
                                {t(TEXT.crew)} / {t(TEXT.terminator)}
                            </small>
                        )}
                    </div>
                </div>
                {comic && <ShotComic shot={comic} seed={replay.seed} highFive={highFive} />}
                {room && <RoomControls {...room} final />}
                {room?.snapshot.seat !== null && (
                    <button
                        type="button"
                        disabled={!!room && (room.connection.sending || !room.connection.connected)}
                        className={'armor-fire ' + styles.return}
                        onClick={() => restart(true)}
                    >
                        {t(TEXT.return)}
                        <small>
                            {t(team ? TEXT.first : TEXT.swap, { name: t(PILOTS[second].name) })}
                        </small>
                    </button>
                )}
                <div className="battle-modal-actions">
                    {!room && (
                        <button type="button" className="armor-key" onClick={() => restart(false)}>
                            {t(TEXT.again)}
                        </button>
                    )}
                    {!room && <ChangeWorld world={replay.world} versus={versus} />}
                    <Link className="armor-key" href="/?look=wow">
                        {t(TEXT.home)}
                    </Link>
                </div>
                <Link href={playback} prefetch={false} className="battle-share armor-key">
                    <Icon name="play" size={18} />
                    {t(TEXT.watch)}
                </Link>
            </div>
        </Dialog>
    );
}
