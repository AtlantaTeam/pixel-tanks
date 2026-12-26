'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import { mountMenuScene, type MenuScene } from '@/features/game-engine';
import { MusicPlayer } from '@/features/music-player';
import { TANK_SKINS, useTankSkinPreference } from '@/entities/tank-skins';
import { APP_NAME } from '@/shared/config';
import { musicSet, markSoundHintSeen } from '@/shared/lib/audio';
import { Icon } from '@/shared/ui';
import { TEXT } from './menu.messages';
import { rememberMenuLocale, type TMenuLocale } from './menu-locale';
import styles from './ridge.module.css';
import fallback from './first-frame.module.css';

const GAME = '/game?look=wow';
const DESTINATIONS = [
    ['battles', '/battles'],
    ['leaders', '/leaders'],
    ['workshop', '/workshop'],
    ['profile', '/profile'],
] as const;

export function Ridge({ locale, daily }: { locale: TMenuLocale; daily: string }) {
    const [lang, setLang] = useState(locale);
    const { skinId, setSkinId } = useTankSkinPreference();
    const index = Math.max(
        0,
        TANK_SKINS.findIndex((s) => s.id === skinId),
    );
    const skin = TANK_SKINS[index];
    const host = useRef<HTMLDivElement>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    const scene = useRef<MenuScene | null>(null);
    const aim = useRef<[number, number]>([0.5, 0.63]);
    const drag = useRef<number | null>(null);
    const selected = useRef(skinId);
    useEffect(() => {
        const first = new AbortController();
        const heard = () => {
            markSoundHintSeen();
            first.abort();
        };
        for (const type of ['pointerdown', 'keydown', 'touchstart']) {
            window.addEventListener(type, heard, { signal: first.signal });
        }
        return () => first.abort();
    }, []);
    useEffect(() => {
        selected.current = skinId;
        scene.current?.select(skinId, 1);
    }, [skinId]);
    useEffect(() => {
        const el = host.current;
        if (!el || typeof ResizeObserver === 'undefined' || !window.CanvasRenderingContext2D)
            return;
        const controller = new AbortController();
        void mountMenuScene(el, selected.current, controller.signal)
            .then((result) => {
                if (!result) return;
                if (controller.signal.aborted) {
                    result.release();
                    return;
                }
                scene.current = result;
                result.select(selected.current, 0);
            })
            .catch(() => {
                // Постер и обычные ссылки остаются рабочими при недоступном Canvas или атласе.
            });
        return () => {
            controller.abort();
            scene.current?.release();
            scene.current = null;
        };
    }, []);
    useEffect(() => {
        document.documentElement.lang = lang;
        document.title = `${APP_NAME} — ${TEXT.title[lang]}`;
        musicSet.panel.setState({ locale: lang });
    }, [lang]);

    function changeLanguage(value: TMenuLocale) {
        rememberMenuLocale(value);
        const url = new URL(location.href);
        url.searchParams.set('lang', value);
        window.history.replaceState(null, '', url);
        setLang(value);
    }
    function cycle(dir: number) {
        const next = TANK_SKINS[(index + dir + TANK_SKINS.length) % TANK_SKINS.length];
        scene.current?.select(next.id, dir);
        setSkinId(next.id);
    }
    function releaseTank(event: PointerEvent<HTMLButtonElement>) {
        if (drag.current !== null && Math.abs(event.clientX - drag.current) > 25) {
            cycle(event.clientX < drag.current ? 1 : -1);
            drag.current = null;
        }
    }
    const label = TEXT[skin.palette.id][lang];
    return (
        <main className={`battle-theme ${styles.ridge}`} data-sky="night" lang={lang}>
            <h1 className="sr-only">{APP_NAME}</h1>
            <link rel="preload" href="/game/hero-parts.png" as="image" fetchPriority="low" />
            <link rel="preload" href="/home/wordmark.webp" as="image" fetchPriority="low" />
            <picture className={`${styles.frame} ${fallback.poster}`}>
                <source media="(max-aspect-ratio: 3/5)" srcSet="/home/phone.webp" />
                <source media="(max-aspect-ratio: 49/50)" srcSet="/home/portrait.webp" />
                <source media="(min-aspect-ratio: 2/1)" srcSet="/home/wide.webp" />
                <img src="/home/landscape.webp" alt="" fetchPriority="high" decoding="sync" />
            </picture>
            <div ref={host} aria-hidden="true" className={styles.frame} />
            <header className={styles.header}>
                <MusicPlayer />
                <button
                    type="button"
                    className={`${styles.plate} ${styles.menu}`}
                    aria-label={TEXT.menu[lang]}
                    aria-haspopup="dialog"
                    onClick={() => dialog.current?.showModal()}
                >
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M1 3h18v3H1zM1 9h18v3H1zM1 15h18v3H1z" />
                    </svg>
                    <span>{TEXT.menu[lang]}</span>
                </button>
            </header>
            <Link
                href={GAME}
                className={styles.sign}
                aria-label={TEXT.target[lang]}
                draggable={false}
                onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    aim.current = [
                        (e.clientX - rect.left) / rect.width,
                        (e.clientY - rect.top) / rect.height,
                    ];
                }}
                onNavigate={() => scene.current?.depart(...aim.current)}
            />
            <button
                type="button"
                className={styles.tank}
                aria-label={TEXT.garage[lang]}
                title={TEXT.next[lang]}
                onPointerDown={(e) => {
                    drag.current = e.clientX;
                    e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerUp={releaseTank}
                onPointerCancel={() => {
                    drag.current = null;
                }}
                onClick={(e) => {
                    if (e.detail === 0 || drag.current !== null) cycle(1);
                    drag.current = null;
                }}
            />
            <button
                type="button"
                className={`${styles.tank} ${styles.foe}`}
                title={TEXT.practice[lang]}
                aria-label={TEXT.practice[lang]}
                onClick={() => scene.current?.challenge()}
            />
            <section className={`${styles.plate} ${styles.picker}`} aria-label={TEXT.garage[lang]}>
                <button type="button" aria-label={TEXT.prev[lang]} onClick={() => cycle(-1)}>
                    <Icon name="arrow-l" size={14} />
                </button>
                <button
                    type="button"
                    aria-label={`${TEXT[skin.geometry.id][lang]} · ${label}`}
                    onClick={() => cycle(1)}
                    className={styles.name}
                >
                    <span>{TEXT[skin.geometry.id][lang]}</span>
                    <strong aria-live="polite">{label}</strong>
                    <span aria-hidden className={styles.pips}>
                        {TANK_SKINS.map((s, i) => (
                            <i key={s.id} data-active={index === i} />
                        ))}
                    </span>
                </button>
                <button type="button" aria-label={TEXT.next[lang]} onClick={() => cycle(1)}>
                    <Icon name="arrow-r" size={14} />
                </button>
            </section>
            <div className={`${styles.plate} ${styles.opponent}`}>
                <Icon name="skull" size={26} />
                <div className={styles.name}>
                    <span>{TEXT.opponent[lang]}</span>
                    <strong>{TEXT.enemy[lang]}</strong>
                </div>
            </div>
            <nav className={styles.actions} aria-label={TEXT.play[lang]}>
                <Link
                    href={GAME}
                    prefetch
                    className={`${styles.plate} ${styles.play}`}
                    onNavigate={() => scene.current?.depart()}
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M4 1h4v2h3v2h3v2h3v2h3v2h2v3h-3v2h-3v2h-3v2h-3v2H7v1H4z" />
                    </svg>
                    {TEXT.play[lang]}
                </Link>
                <Link
                    href={`${GAME}&seed=${daily}`}
                    className={`${styles.plate} ${styles.small}`}
                    onNavigate={() => scene.current?.depart()}
                >
                    <Icon name="star" size={20} />
                    {TEXT.day[lang]}
                </Link>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- отдельный viewport режима малыша требует полной загрузки */}
                <a href="/game?mode=kids" className={`${styles.plate} ${styles.small}`}>
                    <svg aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges">
                        <path
                            fill="#8ad959"
                            d="M7 10h2v6H7zM3 12h3v1h1v2H5v-1H3zm6 1h2v-2h3v2h-1v1H9z"
                        />
                        <path fill="#ff96ad" d="M6 0h4v3h3v2h1v3h-3v3H5V8H2V5h1V3h3z" />
                        <path fill="#ffdc54" d="M6 4h4v4H6z" />
                    </svg>
                    {TEXT.kids[lang]}
                </a>
            </nav>
            <dialog
                ref={dialog}
                className={styles.drawer}
                aria-label={TEXT.menu[lang]}
                onClick={(e) => {
                    if (e.target === e.currentTarget) dialog.current?.close();
                }}
            >
                <div>
                    <header>
                        <h2>{TEXT.menu[lang]}</h2>
                        <button
                            type="button"
                            aria-label={TEXT.close[lang]}
                            onClick={() => dialog.current?.close()}
                        >
                            <Icon name="close" />
                        </button>
                    </header>
                    <div className={styles.lang}>
                        {TEXT.language[lang]}
                        {(['ru', 'en'] as const).map((item) => (
                            <button
                                type="button"
                                key={item}
                                aria-pressed={lang === item}
                                onClick={() => changeLanguage(item)}
                            >
                                {item.toUpperCase()}
                            </button>
                        ))}
                    </div>
                    <Link href="/game">
                        {TEXT.classicGame[lang]}
                        <Icon name="arrow-r" size={14} />
                    </Link>
                    <Link href="/?look=classic">
                        {TEXT.classicMenu[lang]}
                        <Icon name="arrow-r" size={14} />
                    </Link>
                    <h3>{TEXT.upcoming[lang]}</h3>
                    <ul>
                        {DESTINATIONS.map(([name, url]) => (
                            <li key={url}>{TEXT[name][lang]}</li>
                        ))}
                    </ul>
                </div>
            </dialog>
        </main>
    );
}
