import { useEffect, useState } from 'react';
import {
    ROOM_REACTIONS,
    type TRoomReaction,
    type TRoomSignal,
    type TRoomSnapshot,
} from '@/entities/rooms';
import { PILOTS, PilotTank, PixelHeart, useGameStore } from '@/features/game-engine';
import { otherPilot } from '@/shared/model';
import { useI18n } from '@/shared/lib/i18n';
import { Icon } from '@/shared/ui';
import type { RoomSession, TConnection } from './room-session';
import { ROOM_TEXT as TEXT } from './room.messages';
import styles from './room.module.css';

export type TRoomView = { session: RoomSession; snapshot: TRoomSnapshot; connection: TConnection };

function Palm() {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden shapeRendering="crispEdges">
            <path d="M5 6H8V11H9V3H12V11H13V2H16V11H17V5H20V12H21V8H23V17H21V20H19V22H10V20H8V18H6V16H4V14H2V11H5V12H7V14H8V12H5Z" />
            <path fill="#965125" d="M12 13H18V14H14V16H12ZM10 18H12V20H18V21H11Z" />
            <path d="M1 4H3V6H1ZM3 6H4V8H3ZM20 1H22V3H20Z" fill="#ffffcd" />
        </svg>
    );
}
function ReactionIcon({ kind }: { kind: TRoomReaction }) {
    if (kind === 'five') return <Palm />;
    if (kind === 'heart') return <PixelHeart />;
    if (kind === 'nice') return <Icon name="star" size={20} />;
    if (kind === 'ready') return <Icon name="play" size={16} />;
    return <b aria-hidden>{kind === 'oops' ? '?!' : '!!'}</b>;
}

function Burst({ signal, team }: { signal: TRoomSignal; team: boolean }) {
    const { t } = useI18n();
    const together = signal.kind === 'together';
    const [up, setUp] = useState(true);
    useEffect(() => {
        const timer = window.setTimeout(() => setUp(false), together ? 2800 : 2000);
        return () => window.clearTimeout(timer);
    }, [together]);
    if (!up) return null;
    return (
        <div role="status" className={styles.reaction + ' armor-plate'} data-reaction={signal.kind}>
            {signal.kind === 'together' ? (
                <>
                    <div className={styles.bump}>
                        <PilotTank pilot={0} mood="cheer" />
                        <PixelHeart />
                        <PilotTank pilot={1} mood="cheer" mirror />
                    </div>
                    <strong className="armor-title">{t(TEXT.together)}</strong>
                    {team && (
                        <span>
                            <Icon name="skull" size={16} />
                            {t(TEXT.four)}
                        </span>
                    )}
                </>
            ) : (
                <>
                    <ReactionIcon kind={signal.kind} />
                    <strong style={{ color: PILOTS[signal.pilot].color }}>
                        {t(PILOTS[signal.pilot].name)}
                    </strong>
                    {t(TEXT[signal.kind])}
                </>
            )}
        </div>
    );
}

export function RoomControls({
    session,
    snapshot,
    connection,
    final = false,
}: TRoomView & { final?: boolean }) {
    const { t } = useI18n();
    const { seat, game, presence, reaction } = snapshot;
    const { connected, sending, problem } = connection;
    const [menu, setMenu] = useState(false);
    const [arrival, setArrival] = useState(!final && !game.moves.length);
    const pilot = useGameStore((s) => s.pilot);
    const phase = useGameStore((s) => s.phase);
    const peer = seat === null ? null : otherPilot(seat);
    const status =
        peer === null
            ? TEXT.viewHint
            : presence[peer] === 'away'
              ? TEXT.friendAway
              : presence[peer] === 'aim'
                ? TEXT.friendAim
                : game.turn === peer
                  ? TEXT.friendThink
                  : TEXT.friendReady;
    useEffect(() => {
        if (!arrival) return;
        const timer = window.setTimeout(() => setArrival(false), 2600);
        return () => window.clearTimeout(timer);
    }, [arrival]);
    const respond = reaction?.kind === 'five' && seat !== reaction.pilot;
    const act = (kind: TRoomReaction) => {
        setMenu(false);
        session.react(kind);
    };
    const locked = !connected || sending;
    const title = seat === null ? TEXT.view : seat === 0 ? TEXT.host : TEXT.guest;
    const feedback =
        sending && connected
            ? TEXT.throwing
            : !connected
              ? problem
                  ? TEXT[problem]
                  : TEXT.retry
              : null;
    return (
        <div className={final ? styles.endSignals : styles.air} data-testid="room-controls">
            {!final && (
                <div className={'armor-plate ' + styles.seats}>
                    <span
                        data-owner={seat ?? 'view'}
                        style={{ color: seat === null ? undefined : PILOTS[seat].color }}
                    >
                        {seat !== null ? (
                            <PilotTank pilot={seat} mirror={seat !== game.setup.first} />
                        ) : (
                            <Icon name="eye" size={18} />
                        )}
                        {seat === null ? t(title) : t(TEXT.you) + ' · ' + t(PILOTS[seat].name)}
                    </span>
                    <span
                        className={styles.friend}
                        aria-live="polite"
                        data-presence={peer === null ? 'spectator' : presence[peer]}
                    >
                        <i />
                        {feedback ? (
                            t(feedback)
                        ) : (
                            <>
                                {peer !== null && <b>{t(PILOTS[peer].name)} · </b>}
                                {t(status)}
                            </>
                        )}
                    </span>
                </div>
            )}
            {seat !== null && (
                <div className={styles.emotes}>
                    <button
                        className="armor-key"
                        type="button"
                        onClick={() => act('five')}
                        disabled={locked}
                        aria-label={t(TEXT.five)}
                        title={t(TEXT.fiveHint)}
                        data-answer={respond}
                    >
                        <Palm />
                        <span>{t(respond ? TEXT.respond : TEXT.five)}</span>
                    </button>
                    <button
                        className="armor-key"
                        type="button"
                        onClick={() => setMenu(!menu)}
                        disabled={locked}
                        aria-label={t(TEXT.reactions)}
                        aria-expanded={menu}
                    >
                        <PixelHeart />
                        <span>{t(TEXT.reactions)}</span>
                    </button>
                    {menu && (
                        <div
                            className={'armor-plate ' + styles.phrases}
                            role="group"
                            aria-label={t(TEXT.send)}
                        >
                            {ROOM_REACTIONS.filter((kind) => kind !== 'five').map((kind) => (
                                <button
                                    className="armor-key"
                                    key={kind}
                                    type="button"
                                    onClick={() => act(kind)}
                                >
                                    <ReactionIcon kind={kind} />
                                    {t(TEXT[kind])}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {final && feedback && <span role="status">{t(feedback)}</span>}
            {reaction ? (
                <Burst key={reaction.id} signal={reaction} team={game.setup.mode === 'team'} />
            ) : (
                arrival && (
                    <div className={'armor-plate ' + styles.welcome} role="status">
                        <PilotTank pilot={1} mirror mood="cheer" />
                        <span>
                            <strong>{t(seat === 0 ? TEXT.guestHere : title)}</strong>
                            <small>
                                {seat === null
                                    ? t(TEXT.viewHint)
                                    : t(
                                          seat === pilot && phase === 'aiming'
                                              ? TEXT.yourTurn
                                              : TEXT.waitingTurn,
                                      )}
                            </small>
                        </span>
                    </div>
                )
            )}
        </div>
    );
}
