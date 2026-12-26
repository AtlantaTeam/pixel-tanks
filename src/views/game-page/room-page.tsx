'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { isRoomId, roomPath, type TRoomSnapshot } from '@/entities/rooms';
import { encodeReplayV6 } from '@/entities/replays';
import { duelMusic, PILOTS, PilotTank, PixelHeart, useGameStore } from '@/features/game-engine';
import { battleMusic } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { Icon, LanguageSwitch } from '@/shared/ui';
import { APP_NAME } from '@/shared/config';
import type { TBattleEvent } from '@/shared/model';
import { BattlePage } from './battle-page';
import { RoomSession, type TConnection } from './room-session';
import { ROOM_TEXT as TEXT } from './room.messages';
import styles from './room.module.css';

function Invitation({ id, room }: { id: string; room: TRoomSnapshot }) {
    const { t } = useI18n();
    const [copied, setCopied] = useState(false);
    const [manual, setManual] = useState(false);
    const [stars, setStars] = useState(0);
    const share = typeof navigator.share === 'function';
    const { mode, world } = room.game.setup;
    const url = new URL(roomPath(id), window.location.origin).href;
    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
        } catch {
            setManual(true);
        }
    }
    const invite = () => navigator.share({ url, title: t(TEXT[mode]) }).catch(() => {});
    return (
        <section className={'armor-plate ' + styles.invitation}>
            <i className="armor-studs" aria-hidden />
            <div className={styles.kicker}>
                {t(TEXT[world])}
                <span /> {t(TEXT[mode])}
            </div>
            <h1 className="armor-title">{t(TEXT.waiting)}</h1>
            <div className={styles.practice}>
                <div className={styles.badge} data-pilot={0}>
                    <PilotTank pilot={0} mood={stars ? 'cheer' : 'ready'} />
                    <strong>
                        {t(PILOTS[0].name)} · {t(TEXT.you)}
                    </strong>
                </div>
                <div className={styles.beacons} aria-hidden>
                    <i />
                    <i />
                    <i />
                </div>
                <div className={styles.badge} data-pilot={1}>
                    <PilotTank pilot={1} mirror mood="wink" />
                    <strong>{t(PILOTS[1].name)}</strong>
                </div>
                <button
                    type="button"
                    className={styles.star}
                    key={stars}
                    aria-label={t(TEXT.star)}
                    onClick={() => setStars((n) => n + 1)}
                >
                    {stars % 5 === 4 ? <PixelHeart /> : <Icon name="star" size={30} />}
                </button>
                <span className={styles.catch}>
                    {t(TEXT.warmup)} <b>×{stars}</b>
                </span>
            </div>
            <p>{t(TEXT.pass)}</p>
            <div className={styles.inviteActions}>
                {share && (
                    <button className="armor-fire" type="button" onClick={invite}>
                        <Icon name="share" size={19} />
                        {t(TEXT.share)}
                    </button>
                )}
                <button type="button" className={share ? 'armor-key' : 'armor-fire'} onClick={copy}>
                    {!share && <Icon name="share" size={19} />}
                    {t(copied ? TEXT.copied : TEXT.copy)}
                </button>
                {manual && (
                    <input
                        aria-label={t(TEXT.tapCopy)}
                        autoFocus
                        readOnly
                        value={url}
                        onFocus={(e) => e.target.select()}
                    />
                )}
                <Link href="/" className="armor-key">
                    {t(TEXT.home)}
                </Link>
            </div>
        </section>
    );
}

function LinkedBattle({
    session,
    snapshot,
    connection,
}: {
    session: RoomSession;
    snapshot: TRoomSnapshot;
    connection: TConnection;
}) {
    const [paused, setPaused] = useState(false);
    const { game, seat } = snapshot;
    const { setup, no } = game;
    const music = setup.mode === 'duel' ? duelMusic : battleMusic;
    const port = {
        no,
        seat,
        read: () => session.get().room?.game,
        canPlay: session.canPlay,
        submit: session.submit,
        onFailure: session.fail,
    };
    function event(e: TBattleEvent) {
        music(e);
        if (e.type === 'aim' && e.pilot === seat) session.aim(e.active);
        if (e.type === 'end') {
            const replay = useGameStore.getState().replayV6;
            if (!replay || encodeReplayV6(replay) !== session.get().room?.game.replay) {
                session.fail();
                return;
            }
            session.end(no);
        }
    }
    return (
        <BattlePage
            game={{
                seed: setup.seed,
                world: setup.world,
                field: setup.field,
                versus: { mode: setup.mode, first: setup.first, assist: setup.assist },
                network: port,
                paused,
                onPauseChange: setPaused,
                onBattleEvent: event,
                onRematch: session.rematch,
            }}
            room={{ session, snapshot, connection }}
        />
    );
}

export function RoomPage({ id }: { id: string }) {
    const [session] = useState(() => new RoomSession(id));
    const { t } = useI18n();
    const state = useSyncExternalStore(session.subscribe, session.get, session.get);
    const { room } = state;
    const problem = isRoomId(id) ? state.problem : 'expired';
    useEffect(() => {
        if (!isRoomId(id)) return;
        return session.start();
    }, [session, id]);
    const terminal = problem === 'expired' || problem === 'cookies' || problem === 'invalid';
    const title =
        room && !terminal
            ? t(TEXT.invitation, { world: t(TEXT[room.game.setup.world]), name: APP_NAME })
            : APP_NAME + ' — ' + t(problem ? TEXT[problem] : TEXT.connecting);
    useEffect(() => {
        document.title = title;
    }, [title]);
    if (room?.joined && !terminal)
        return (
            <LinkedBattle
                key={room.game.no + '-' + room.seat}
                session={session}
                snapshot={room}
                connection={state}
            />
        );
    return (
        <main
            className={'battle-theme safe-area-inset ' + styles.lobby}
            data-sky="night"
            data-room="lobby"
        >
            <LanguageSwitch floating />
            {room && !terminal ? (
                <>
                    <Invitation id={id} room={room} />
                    {!state.connected && (
                        <div className={'armor-plate ' + styles.warning} role="status">
                            {t(problem ? TEXT[problem] : TEXT.retry)}
                        </div>
                    )}
                </>
            ) : (
                <section className={'armor-plate ' + styles.offline}>
                    <i className="armor-studs" aria-hidden />
                    <PilotTank pilot={0} mood={terminal ? 'oops' : 'ready'} />
                    <h1 className="armor-title" role="status">
                        {t(problem ? TEXT[problem] : TEXT.connecting)}
                    </h1>
                    {problem === 'expired' && <p>{t(TEXT.expiredHint)}</p>}
                    {problem && problem !== 'expired' && (
                        <button
                            type="button"
                            className="armor-fire"
                            onClick={() => window.location.reload()}
                        >
                            {t(TEXT.reload)}
                        </button>
                    )}
                    <Link href="/" className="armor-key">
                        {t(TEXT.home)}
                    </Link>
                </section>
            )}
        </main>
    );
}
