import Link from 'next/link';
import { ArmorGauge } from '@/widgets/top-hud';
import { MusicPlayer } from '@/features/music-player';
import {
    useGameStore,
    formatAngle,
    WeaponGlyph,
    PILOTS,
    type TBattleResult,
} from '@/features/game-engine';
import { TankEmblem } from '@/entities/tank-skins';
import { useI18n } from '@/shared/lib/i18n';
import { ArmorButton, armorButtonClass, Icon, LanguageSwitch } from '@/shared/ui';
import { otherPilot, type TVersus, type TBattleEvent } from '@/shared/model';
import { REPLAY_TEXT as TEXT } from './replay.messages';
import styles from './replay.module.css';

export type TPlayShot = Extract<TBattleEvent, { type: 'shot' }>;

type TDeskProps = {
    paused: boolean;
    over: boolean;
    versus?: TVersus;
    verified?: TBattleResult | null;
    challenge?: string;
    onToggle?: () => void;
    href: string;
    seed?: string | number;
    shot?: TPlayShot;
    reply?: string;
    left: number;
    right: number;
};

export function ReplayDesk({
    paused,
    over,
    versus,
    verified,
    challenge,
    onToggle,
    href,
    seed,
    shot,
    reply,
    left,
    right,
}: TDeskProps) {
    const { t } = useI18n();
    const pilot = useGameStore((s) => s.pilot);
    const turn = useGameStore((s) => s.turn);
    const hp = useGameStore((s) => s.hp);
    const duel = versus?.mode === 'duel';
    const team = versus?.mode === 'team';
    const pilotLeft = duel ? versus.first : pilot;
    const pilotRight = duel ? otherPilot(versus.first) : undefined;
    const checked = verified && hp.player === verified.hp.player && hp.enemy === verified.hp.enemy;
    return (
        <>
            <div className={styles.banner + ' armor-plate'} data-hold={paused || over}>
                <strong className="armor-title" role="status">
                    <i aria-hidden />
                    {t(over ? TEXT.over : TEXT.replay)}
                </strong>
                <small>
                    {pilot !== undefined && !over
                        ? t(PILOTS[pilot].name)
                        : t(TEXT.field) + ' #' + String(seed).slice(0, 22)}
                </small>
            </div>
            <div className={styles.players}>
                <ArmorGauge
                    hp={left}
                    active={!over && !paused && turn === 'player'}
                    pilot={pilotLeft}
                    team={team}
                    compactValue
                />
                <ArmorGauge
                    hp={right}
                    active={!over && !paused && turn === 'enemy'}
                    pilot={pilotRight}
                    enemy
                    compactValue
                />
            </div>
            <nav className={styles.tools} aria-label={t(TEXT.record)}>
                <Link
                    href="/"
                    className={armorButtonClass('ghost', 'sm')}
                    aria-label={t(TEXT.home)}
                >
                    <Icon name="arrow-l" size={18} />
                    <span>{t(TEXT.home)}</span>
                </Link>
                <LanguageSwitch className={styles.language} />
                <div className={styles.music + ' armor-plate'}>
                    <MusicPlayer compact />
                </div>
            </nav>
            <div className={styles.readout + ' armor-plate'} data-shot={shot?.side}>
                {over && verified ? (
                    <strong data-testid="verified-result" className={styles.checked}>
                        <Icon name={checked ? 'star' : 'warning'} size={20} />
                        {checked ? t(TEXT.verified, { points: verified.points }) : t(TEXT.mismatch)}
                    </strong>
                ) : reply && !over ? (
                    <span className={styles.reply} role="status">
                        <TankEmblem enemy />
                        <b>{reply}</b>
                    </span>
                ) : shot ? (
                    <>
                        <span className={styles.shell}>
                            <WeaponGlyph kind={shot.weapon} />
                        </span>
                        <span>
                            {t(TEXT.shot)}
                            <b>#{shot.shotId}</b>
                        </span>
                        <span>
                            {t(TEXT.angle)}
                            <b>{formatAngle(shot.angle, shot.side === 'enemy')}°</b>
                        </span>
                        <span>
                            {t(TEXT.power)}
                            <b>{shot.power}</b>
                        </span>
                    </>
                ) : (
                    <span className={styles.idle}>
                        <Icon name="target" />
                        {t(over ? TEXT.result : TEXT.ready)}
                    </span>
                )}
            </div>
            <div className={styles.actions}>
                <ArmorButton onClick={onToggle} size="sm">
                    <Icon name={over ? 'replay' : paused ? 'play' : 'pause'} size={18} />
                    {t(over ? TEXT.restart : paused ? TEXT.resume : TEXT.pause)}
                </ArmorButton>
                <Link href={href} prefetch={false} className={armorButtonClass('primary')}>
                    {t(versus ? TEXT.pair : challenge ? TEXT.challenge : TEXT.start)}
                </Link>
            </div>
        </>
    );
}
