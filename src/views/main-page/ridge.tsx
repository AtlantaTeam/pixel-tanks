'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import {
    mountMenuScene,
    paintedWorld,
    type TPaintedWorld,
    type MenuScene,
} from '@/features/game-engine';
import { WorldDial } from './world-dial';
import { MusicPlayer } from '@/features/music-player';
import { TANK_SKINS, useTankSkinPreference } from '@/entities/tank-skins';
import { APP_NAME } from '@/shared/config';
import { markSoundHintSeen } from '@/shared/lib/audio';
import { ArmorButton, ArmorDialog, ArmorSelect, Icon } from '@/shared/ui';
import { TEXT } from './menu.messages';
import { DEFAULT_WORLD, type TLocale, type TWorld } from '@/shared/model';
import { VersusMenu } from './versus-menu';
import { useMenuLanguage } from './use-menu-language';
import {
    resolveBattleLook,
    usePlayerSettings,
    patchPlayerSettings,
} from '@/shared/lib/player-settings';
import { MAIN_TEXT } from './main.messages';
import styles from './ridge.module.css';
import fallback from './first-frame.module.css';

const DESTINATIONS = [
    ['battles', '/battles'],
    ['leaders', '/leaders'],
    ['workshop', '/workshop'],
    ['profile', '/profile'],
] as const;

export function Ridge({
    language,
    daily,
    world: linked,
}: {
    language?: TLocale;
    daily: string;
    world?: TWorld;
}) {
    const { locale: lang, changeLanguage, t } = useMenuLanguage(language);
    const look = usePlayerSettings((s) => s.look);
    const level = usePlayerSettings((s) => s.botLevel);
    const view = resolveBattleLook(look);
    const stored = usePlayerSettings((s) => s.world);
    const [override, setOverride] = useState<TPaintedWorld>();
    const world = view === 'classic' ? DEFAULT_WORLD : paintedWorld(override ?? linked ?? stored);
    const space = world === 'moon';
    const garage = TEXT[space ? 'rocket' : 'garage'][lang];
    const nextSkin = TEXT[space ? 'nextRocket' : 'next'][lang];
    const game =
        '/game?look=' + view + (view === 'wow' && world !== DEFAULT_WORLD ? '&world=' + world : '');
    const { skinId, setSkinId } = useTankSkinPreference();
    const index = Math.max(
        0,
        TANK_SKINS.findIndex((s) => s.id === skinId),
    );
    const skin = TANK_SKINS[index];
    const host = useRef<HTMLDivElement>(null);
    const [menu, setMenu] = useState(false);
    const scene = useRef<MenuScene | null>(null);
    const aim = useRef<[number, number]>([0.5, 0.63]);
    const drag = useRef<number | null>(null);
    const selected = useRef(skinId);
    const requested = useRef(world);
    useEffect(() => {
        requested.current = world;
        void scene.current?.selectWorld(world);
    }, [world]);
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
                void result.selectWorld(requested.current);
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
    function chooseWorld(next: TPaintedWorld) {
        if (linked !== undefined) {
            // При первом входе сильнее ссылка. Дальше меняются и выбор,
            // и сам адрес, чтобы перезагрузка не вернула прежнюю планету.
            setOverride(next);
            const url = new URL(window.location.href);
            url.searchParams.set('world', next);
            window.history.replaceState(null, '', url);
        }
        patchPlayerSettings({ world: next });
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
        <main
            className={`battle-theme ${styles.ridge}`}
            data-sky="night"
            lang={lang}
            data-world={world}
        >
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
                    onClick={() => setMenu(true)}
                >
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M1 3h18v3H1zM1 9h18v3H1zM1 15h18v3H1z" />
                    </svg>
                    <span>{TEXT.menu[lang]}</span>
                </button>
            </header>
            {view === 'wow' && <WorldDial lang={lang} world={world} choose={chooseWorld} />}
            <Link
                href={game}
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
                aria-label={garage}
                title={nextSkin}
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
            <section className={`${styles.plate} ${styles.picker}`} aria-label={garage}>
                <button
                    type="button"
                    aria-label={TEXT[space ? 'prevRocket' : 'prev'][lang]}
                    onClick={() => cycle(-1)}
                >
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
                <button type="button" aria-label={nextSkin} onClick={() => cycle(1)}>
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
                    href={game}
                    prefetch
                    className={`${styles.plate} ${styles.play}`}
                    onNavigate={() => scene.current?.depart()}
                >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M4 1h4v2h3v2h3v2h3v2h3v2h2v3h-3v2h-3v2h-3v2h-3v2H7v1H4z" />
                    </svg>
                    {TEXT.play[lang]}
                </Link>
                <VersusMenu
                    world={world}
                    language={lang}
                    onDepart={() => scene.current?.depart()}
                />
                <Link
                    href={`/game?look=${view}&seed=${daily}`}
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
            <ArmorDialog
                open={menu}
                title={TEXT.menu[lang]}
                closeLabel={TEXT.close[lang]}
                onDismiss={() => setMenu(false)}
                className={styles.drawer}
                tools={<Icon name="settings" size={23} />}
            >
                <div className={styles.lang}>
                    {TEXT.language[lang]}
                    {(['ru', 'en'] as const).map((item) => (
                        <ArmorButton
                            size="icon"
                            type="button"
                            key={item}
                            aria-pressed={lang === item}
                            onClick={() => changeLanguage(item)}
                        >
                            {item.toUpperCase()}
                        </ArmorButton>
                    ))}
                </div>
                <div className={styles.setting}>
                    <span>{t(MAIN_TEXT.view)}</span>
                    <ArmorSelect
                        label={t(MAIN_TEXT.view)}
                        value={look}
                        options={[
                            { value: 'auto', label: t(MAIN_TEXT.auto) },
                            { value: 'wow', label: t(MAIN_TEXT.wow) },
                            { value: 'classic', label: t(MAIN_TEXT.classic) },
                        ]}
                        onChange={(look) => patchPlayerSettings({ look })}
                    />
                </div>
                {view === 'wow' && (
                    <div className={styles.setting} data-metal="enemy">
                        <span>{t(MAIN_TEXT.difficulty)}</span>
                        <ArmorSelect
                            label={t(MAIN_TEXT.difficulty)}
                            value={String(level)}
                            options={[
                                { value: '1', label: t(MAIN_TEXT.rookie) },
                                { value: '3', label: t(MAIN_TEXT.shooter) },
                                { value: '5', label: t(MAIN_TEXT.expert) },
                            ]}
                            onChange={(id) =>
                                patchPlayerSettings({
                                    botLevel: id === '5' ? 5 : id === '3' ? 3 : 1,
                                })
                            }
                        />
                    </div>
                )}
                <Link className="armor-key" href="/game?look=classic">
                    {TEXT.classicGame[lang]}
                    <Icon name="arrow-r" size={14} />
                </Link>
                <Link className="armor-key" href="/?look=classic">
                    {TEXT.classicMenu[lang]}
                    <Icon name="arrow-r" size={14} />
                </Link>
                <h3>{TEXT.upcoming[lang]}</h3>
                <ul>
                    {DESTINATIONS.map(([name, url]) => (
                        <li key={url}>{TEXT[name][lang]}</li>
                    ))}
                </ul>
            </ArmorDialog>
        </main>
    );
}
