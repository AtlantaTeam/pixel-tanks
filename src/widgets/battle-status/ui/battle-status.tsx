'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { APP_NAME } from '@/shared/config';
import { PilotTank } from '@/features/game-engine';
import { TankEmblem } from '@/entities/tank-skins';
import { ArmorButton, armorButtonClass, ArmorLoader, Icon, LanguageSwitch } from '@/shared/ui';
import { useI18n, type TMessage } from '@/shared/lib/i18n';
import { BattleBackdrop } from './battle-backdrop';
import { STATUS as TEXT } from './status.messages';
import styles from './battle-status.module.css';

type TStatusProps =
    | { kind: 'missing' }
    | { kind: 'error'; retry: () => void }
    | { kind: 'replay'; title: TMessage; description: TMessage; start: TMessage };

function Reel() {
    return (
        <svg viewBox="0 0 240 158" className={styles.reel} aria-hidden>
            <path
                stroke="#050819"
                fill="none"
                strokeWidth="17"
                d="M62 112c-8 66 64 44 66 10s80-38 90 23"
            />
            <path
                stroke="#fdd359"
                fill="none"
                strokeWidth="10"
                strokeDasharray="4 3"
                d="M62 112c-8 66 64 44 66 10s80-38 90 23"
            />
            <path
                stroke="#050819"
                fill="none"
                strokeWidth="6"
                d="M62 112c-8 66 64 44 66 10s80-38 90 23"
            />
            <g transform="translate(78 72)">
                <circle r="65" fill="#14142b" stroke="#080613" strokeWidth="7" />
                <circle r="60" fill="#5563a3" stroke="#e4edff" strokeWidth="5" />
                <circle r="54" fill="none" stroke="#17112f" strokeWidth="4" />
                <path d="M-59 8Q-57-57 9-61Q-46-50-59 8" fill="#f3f5ff" />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <circle
                        key={i}
                        cx="0"
                        cy="-35"
                        r="13"
                        transform={'rotate(' + i * 60 + ')'}
                        fill="#0c0a23"
                        stroke="#9aaee1"
                        strokeWidth="3"
                    />
                ))}
                <circle r="17" fill="#221029" stroke="#ffcc57" strokeWidth="4" />
                <path d="M-3 -8H6V4H-3Z" fill="#ffb534" transform="rotate(32)" />
            </g>
        </svg>
    );
}

export function BattleStatus(props: TStatusProps) {
    const { t } = useI18n();
    const film = props.kind === 'replay';
    const broken = props.kind === 'error';
    const title = t(film ? props.title : broken ? TEXT.repair : TEXT.lost);
    useEffect(() => {
        document.title = APP_NAME + ' — ' + title;
    }, [title]);
    return (
        <main className={'battle-theme battle-fault ' + styles.page} data-sky="night">
            <BattleBackdrop />
            <LanguageSwitch floating />
            <section className={styles.notice}>
                <div className={styles.mishap}>
                    {film ? (
                        <Reel />
                    ) : broken ? (
                        <Icon name="settings" className={styles.cog} />
                    ) : (
                        <div className={styles.number} aria-label="404">
                            4<i />4
                        </div>
                    )}
                    <div className={styles.tank}>
                        <TankEmblem enemy />
                        <div className={styles.quip}>
                            {t(film ? TEXT.film : broken ? TEXT.loose : TEXT.aim)}
                        </div>
                    </div>
                </div>
                <div className={'armor-plate ' + styles.card}>
                    <i className="armor-studs" aria-hidden />
                    <h1 className="armor-title">{title}</h1>
                    <p role={broken || film ? 'alert' : undefined}>
                        {t(film ? props.description : broken ? TEXT.broken : TEXT.lostHint)}
                    </p>
                    <div className={styles.buttons}>
                        {broken ? (
                            <ArmorButton variant="primary" onClick={props.retry}>
                                {t(TEXT.retry)}
                            </ArmorButton>
                        ) : (
                            <Link className={armorButtonClass('primary')} href="/game">
                                <Icon name="play" size={20} />
                                {t(film ? props.start : TEXT.battle)}
                            </Link>
                        )}
                        <Link href="/" className={armorButtonClass()}>
                            <Icon name="arrow-l" size={16} />
                            {t(TEXT.home)}
                        </Link>
                    </div>
                </div>
            </section>
        </main>
    );
}

export function BattleLoading({ film = false }: { film?: boolean }) {
    const { t } = useI18n();
    return (
        <div className={styles.loading} data-loading>
            <PilotTank pilot={0} mood="wink" className={styles.loaderTank} />
            <ArmorLoader>{t(film ? TEXT.loadingFilm : TEXT.loading)}</ArmorLoader>
        </div>
    );
}
