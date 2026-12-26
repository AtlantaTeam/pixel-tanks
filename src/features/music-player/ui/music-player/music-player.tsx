'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { TEXT, TITLES, MOODS } from './music-player.messages';
import { usePathname, useSearchParams } from 'next/navigation';
import { useStore } from 'zustand';
import { clsx } from 'clsx';
import {
    DJ_TRACKS,
    HOME,
    TRACKS,
    getAudioEngine,
    musicSet,
    pickTrack,
    useMuteState,
    useSoundButton,
    bindMusicSettings,
    type TMusicChoice,
    type TMusicPlace,
    type TTrack,
} from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import {
    getPlayerSettings,
    patchPlayerSettings,
    subscribePlayerSettings,
} from '@/shared/lib/player-settings';
import {
    ArmorButton,
    ArmorList,
    ArmorSlider,
    ArmorWindow,
    ArmorSwitch,
    Button as ClassicButton,
    Icon,
    LanguageSwitch,
    Toggle as ClassicToggle,
} from '@/shared/ui';
import { Meter, TrackArt, SoundBooth } from './track-art';
import styles from './console.module.css';

const PLACES: Record<string, TMusicPlace> = {
    '/': 'hero',
    '/workshop': 'workshop',
    '/leaders': 'leaders',
    '/leaderboard': 'leaders',
};

function useRecord() {
    const { t } = useI18n();
    const { settings, files, scene, playing, pending, paused, error } = useStore(musicSet.panel);
    const { isMuted } = useMuteState();
    const active = !paused && settings.musicOn && !isMuted;
    const key = active && playing ? playing : pickTrack(settings.choice, scene);
    let label: string | undefined;
    if (error) label = t(TEXT.error);
    else if (isMuted) label = t(TEXT.muted);
    else if (!settings.musicOn) label = t(TEXT.musicOff);
    else if (paused) label = t(TEXT.pause);
    else if (pending) label = t(playing === pending ? TEXT.intro : TEXT.loading);
    else if (!playing) label = t(scene.classic ? TEXT.choose : TEXT.tap);
    if (key !== 'local')
        return {
            title: t(TITLES[key]),
            author: key === 'menu' || key === 'battle' ? t(TEXT.andrey) : TRACKS[key].author,
            label,
        };
    return {
        title: files[settings.localIndex % files.length]?.name ?? t(TEXT.local),
        author: t(TEXT.device),
        label,
    };
}

function Volume({ steel }: { steel: boolean }) {
    const Range = steel ? ArmorSlider : 'input';
    const { t } = useI18n();
    const { enabled, press } = useSoundButton();
    const settings = useStore(musicSet.panel, (s) => s.settings);
    return (
        <>
            <Range
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(settings.volume * 100)}
                aria-label={t(TEXT.volume)}
                className="h-11 w-16 cursor-pointer accent-primary @min-[320px]:w-24"
                onChange={(event) =>
                    musicSet.configure({ volume: event.currentTarget.valueAsNumber / 100 })
                }
            />
            <button
                type="button"
                className="grid size-11 shrink-0 cursor-pointer place-items-center text-text hover:text-primary"
                data-audio-start={!enabled || undefined}
                aria-pressed={enabled}
                aria-label={t(enabled ? TEXT.mute : TEXT.unmute)}
                title={t(enabled ? TEXT.mute : TEXT.unmute)}
                onClick={press}
            >
                <Icon name={enabled ? 'sound' : 'mute'} size={18} />
            </button>
        </>
    );
}

function RecordRow({ id, choice, steel }: { id: TTrack; choice: TMusicChoice; steel: boolean }) {
    const { t } = useI18n();
    const { settings, paused, scene } = useStore(musicSet.panel);
    const track = TRACKS[id];
    const Button = steel ? ArmorButton : ClassicButton;
    const selected =
        choice === settings.choice ||
        (scene.classic && choice === 'andrey' && settings.choice === 'auto');
    const title = t(choice === 'andrey' ? TEXT.andrey : TITLES[id]);
    const action = t(paused ? TEXT.choose : TEXT.listen);
    const { isMuted, setMuted } = useMuteState();
    return (
        <li
            data-track={id}
            className={clsx(
                'flex items-center justify-between gap-2 border-l-4 px-3 py-2',
                selected ? 'border-accent bg-panel-raised' : 'border-transparent bg-panel',
            )}
        >
            {steel && <TrackArt id={id} />}
            <div className="min-w-0">
                <h3 className="text-sm font-bold text-text">
                    {title}
                    <span className="ml-2 inline-block text-[10px] font-normal text-primary">
                        {track.bpm} {t(TEXT.tempo)}
                    </span>
                </h3>
                <p className="font-sans mt-1 text-xs text-text-muted">{t(MOODS[id])}</p>
            </div>
            <Button
                size="sm"
                variant={selected ? 'accent' : 'ghost'}
                className="m-0 shrink-0"
                aria-pressed={selected}
                aria-label={`${action} · ${title}`}
                onClick={() => {
                    musicSet.choose(choice);
                    if (isMuted && !paused) setMuted(false);
                }}
            >
                {selected && settings.musicOn && !isMuted ? t(TEXT.selected) : action}
            </Button>
        </li>
    );
}

function LocalMusic({ steel }: { steel: boolean }) {
    const { t } = useI18n();
    const { settings, files, scene, paused } = useStore(musicSet.panel);
    const input = useRef<HTMLInputElement>(null);
    const Button = steel ? ArmorButton : ClassicButton;
    const { setMuted } = useMuteState();
    return (
        <section className="border-2 border-border bg-surface p-4">
            <h3 className="text-sm font-bold">{t(TEXT.local)}</h3>
            <p className="font-sans mt-2 text-xs leading-relaxed text-text-muted">
                {t(scene.classic ? TEXT.privateFiles : TEXT.privacy)}
            </p>
            <input
                ref={input}
                hidden
                type="file"
                multiple
                accept="audio/*"
                aria-label={t(TEXT.files)}
                onChange={(event) => {
                    const selected = Array.from(event.currentTarget.files ?? []);
                    if (selected.length) {
                        void musicSet.replaceFiles(selected);
                        if (!paused) setMuted(false);
                    }
                    event.currentTarget.value = '';
                }}
            />
            <div className="mt-3 flex flex-wrap gap-2">
                <Button
                    className="m-0"
                    variant="ghost"
                    size="sm"
                    onClick={() => input.current?.click()}
                >
                    {t(files.length ? TEXT.replaceFiles : TEXT.selectFiles)}
                </Button>
                {files.length > 0 && (
                    <Button
                        className="m-0"
                        variant="ghost"
                        size="sm"
                        onClick={() => void musicSet.replaceFiles([])}
                    >
                        {t(TEXT.clear)}
                    </Button>
                )}
            </div>
            {files.length > 0 && (
                <ul className="mt-2 max-h-44 overflow-auto">
                    {files.map((file, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className="w-full cursor-pointer truncate py-3 text-left text-xs text-text-muted hover:text-primary aria-pressed:text-accent"
                                aria-pressed={
                                    settings.choice === 'local' && i === settings.localIndex
                                }
                                onClick={() => {
                                    musicSet.configure({
                                        choice: 'local',
                                        localIndex: i,
                                        musicOn: true,
                                    });
                                    if (!paused) setMuted(false);
                                }}
                            >
                                {i + 1}. {file.name}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export function MusicScreen({ close, classic = false }: { close?: () => void; classic?: boolean }) {
    const { t, locale } = useI18n();
    const ref = useRef<HTMLDialogElement>(null);
    const { scene, settings, paused, error } = useStore(musicSet.panel);
    const { isMuted, setMuted } = useMuteState();
    const record = useRecord();
    const steel = !classic && !scene.classic;
    const Button = steel ? ArmorButton : ClassicButton;
    const List = steel ? ArmorList : 'ul';
    const sky = scene.place === 'battle' ? scene.sky : 'night';
    function choose(choice: TMusicChoice) {
        musicSet.choose(choice);
        if (isMuted && !paused) setMuted(false);
    }
    useEffect(() => {
        const dialog = ref.current;
        // Обработчики паузы на document и клавиши боя на window не должны
        // получить ни Escape этого окна, ни стрелки его регулятора.
        const isolate = (event: KeyboardEvent) => event.stopPropagation();
        dialog?.addEventListener('keydown', isolate);
        dialog?.showModal();
        return () => {
            dialog?.removeEventListener('keydown', isolate);
            dialog?.close();
        };
    }, []);
    const header = (
        <header
            className={clsx(
                'sticky top-0 z-10 flex items-center justify-between gap-2 border-b-2 border-border bg-surface px-3 py-3 sm:px-6',
                !steel && 'max-[410px]:flex-wrap max-[410px]:py-2',
            )}
        >
            <div
                className={clsx(
                    'min-w-0',
                    !steel &&
                        'max-[410px]:flex max-[410px]:w-full max-[410px]:items-baseline max-[410px]:justify-between max-[410px]:gap-3',
                )}
            >
                {steel && (
                    <Meter active={!isMuted && !paused && settings.musicOn && !record.label} />
                )}
                <h2 className="font-display text-xl uppercase text-primary max-[359px]:text-base">
                    {t(TEXT.playerTitle)}
                </h2>
                <p className="truncate text-[11px] text-text-muted" aria-live="polite">
                    {record.label ?? record.author} · {record.title}
                </p>
            </div>
            <div
                className={clsx(
                    'flex items-center',
                    !steel &&
                        'max-[410px]:w-full max-[410px]:justify-between max-[410px]:[&_input]:w-1/3',
                )}
            >
                {!steel && (
                    <Button
                        size="icon"
                        variant="ghost"
                        className="m-0"
                        aria-label={t(TEXT.next)}
                        onClick={() => musicSet.next()}
                    >
                        <Icon name="arrow-r" size={16} />
                    </Button>
                )}
                <LanguageSwitch variant={steel ? 'steel' : 'classic'} />
                <Volume steel={steel} />
                {close ? (
                    <Button
                        aria-label={t(TEXT.close)}
                        variant="ghost"
                        size="icon"
                        className="m-0"
                        onClick={close}
                    >
                        <Icon name="close" size={16} />
                    </Button>
                ) : (
                    <Link
                        className={
                            steel
                                ? 'armor-key armor-button armor-icon'
                                : 'grid size-11 place-items-center border-2 border-border-strong'
                        }
                        href="/"
                        aria-label={t(TEXT.home)}
                    >
                        <Icon name="arrow-l" size={16} />
                    </Link>
                )}
            </div>
        </header>
    );
    const catalog = (
        <>
            <div className="grid gap-4 p-4 sm:grid-cols-[1.65fr_1fr] sm:p-6">
                <div className="min-w-0">
                    <h3 className="mb-2 text-xs tracking-widest text-text-muted uppercase">
                        {t(TEXT.original)}
                    </h3>
                    <List>
                        <RecordRow
                            steel={steel}
                            id={scene.place === 'battle' && !scene.outcome ? 'battle' : 'menu'}
                            choice="andrey"
                        />
                    </List>
                    <h3 className="mt-5 mb-2 text-xs tracking-widest text-text-muted uppercase">
                        {t(TEXT.dj)} · Astra
                    </h3>
                    <List className="space-y-1">
                        {DJ_TRACKS.map((id) => (
                            <RecordRow steel={steel} key={id} id={id} choice={id} />
                        ))}
                    </List>
                    <h3 className="mt-5 mb-2 text-xs tracking-widest text-text-muted uppercase">
                        {t(TEXT.cover)} · {TRACKS.hero.author}
                    </h3>
                    <List>
                        <RecordRow steel={steel} id="hero" choice="hero" />
                    </List>
                </div>
                <aside className="flex min-w-0 flex-col gap-4 max-sm:contents">
                    <section
                        className={clsx(
                            'border-2 border-border bg-surface p-4 sm:order-none',
                            steel && 'order-first',
                        )}
                    >
                        <h3 className="text-sm font-bold">{t(TEXT.auto)}</h3>
                        <p className="font-sans my-2 text-xs leading-relaxed text-text-muted">
                            {t(!steel ? TEXT.classic : TEXT.about)}
                        </p>
                        <div className="flex gap-2 sm:flex-col">
                            <Button
                                size="sm"
                                variant={settings.choice === 'auto' ? 'accent' : 'ghost'}
                                className="m-0 flex-1"
                                aria-pressed={settings.choice === 'auto'}
                                onClick={() => choose('auto')}
                            >
                                {t(TEXT.byScene)}
                            </Button>
                            <Button
                                size="sm"
                                variant={settings.choice === 'dj' ? 'accent' : 'ghost'}
                                className="m-0 flex-1"
                                aria-pressed={settings.choice === 'dj'}
                                onClick={() => choose('dj')}
                            >
                                {t(TEXT.djOnly)}
                            </Button>
                        </div>
                        {paused && settings.musicOn && !isMuted && (
                            <p className="mt-3 text-xs text-primary">{t(TEXT.resume)}</p>
                        )}
                    </section>
                    <LocalMusic steel={steel} />
                    {steel && (
                        <SoundBooth
                            active={!isMuted && !paused && settings.musicOn && !record.label}
                        />
                    )}
                </aside>
            </div>
            {error && (
                <p role="alert" className="sticky bottom-0 bg-surface p-4 text-xs text-primary">
                    {t(error)}
                </p>
            )}
        </>
    );
    const controls = steel ? (
        <ArmorWindow className={styles.console} header={header}>
            {catalog}
        </ArmorWindow>
    ) : (
        <>
            {header}
            {catalog}
        </>
    );
    if (!close)
        return (
            <main
                lang={locale}
                data-sky={steel ? sky : undefined}
                className={
                    steel
                        ? clsx('battle-theme', styles.page)
                        : 'font-ui mx-auto min-h-dvh max-w-3xl bg-bg text-text'
                }
            >
                {controls}
            </main>
        );
    return (
        <dialog
            ref={ref}
            lang={locale}
            aria-label={t(TEXT.dialog)}
            onCancel={close}
            onClick={(event) => {
                if (event.target === event.currentTarget) close();
            }}
            data-sky={steel ? sky : undefined}
            className={
                steel
                    ? clsx('battle-theme armor-dialog', styles.overlay)
                    : clsx(
                          'font-ui m-auto max-w-3xl overflow-y-auto overscroll-contain border-2 border-border-strong bg-bg text-text backdrop:bg-bg/85 sm:max-h-[92dvh]',
                          !steel
                              ? 'max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] shadow-drop'
                              : 'max-h-dvh w-full',
                      )
            }
        >
            {controls}
        </dialog>
    );
}

function MusicButton({ children }: { children?: ReactNode }) {
    const { t } = useI18n();
    const classic = useStore(musicSet.panel, (s) => s.scene.classic);
    const [open, setOpen] = useState(false);
    const pressed = useRef(false);
    // После удержания пальца на уходящем экране браузер может отправить
    // click уже новой ссылке под пальцем. Клавиатуру и скринридер пропускаем.
    const pointer = {
        onPointerDown: () => {
            pressed.current = true;
        },
        onPointerCancel: () => {
            pressed.current = false;
        },
        onClick: (event: MouseEvent) => {
            const native = event.nativeEvent;
            if (
                !pressed.current &&
                event.detail &&
                'pointerType' in native &&
                native.pointerType === 'touch'
            ) {
                event.preventDefault();
            } else if (classic) setOpen(true);
            pressed.current = false;
        },
    };
    if (classic) {
        return (
            <>
                <button
                    type="button"
                    aria-label={t(TEXT.chooseMusic)}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    className={clsx(
                        'flex min-h-11 cursor-pointer items-center justify-center gap-1 font-ui text-xs font-bold uppercase text-primary hover:bg-panel-raised',
                        children
                            ? 'min-w-0 flex-1 @max-[128px]:flex-col @max-[128px]:gap-0'
                            : 'w-full border-2 border-primary',
                    )}
                    {...pointer}
                >
                    {children ?? t(TEXT.chooseMusic)}
                    <Icon name="arrow-d" size={14} className="shrink-0" />
                </button>
                {open && createPortal(<MusicScreen close={() => setOpen(false)} />, document.body)}
            </>
        );
    }
    return (
        <Link
            {...pointer}
            href="/music"
            scroll={false}
            aria-haspopup="dialog"
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
            }}
            aria-label={t(TEXT.chooseMusic)}
            className={clsx(
                'flex min-h-11 min-w-0 cursor-pointer flex-col justify-center hover:text-primary',
                children
                    ? 'flex-1 text-left'
                    : 'w-full border-2 border-border-strong px-3 text-center text-xs uppercase',
            )}
        >
            {children ?? t(TEXT.chooseMusic)}
        </Link>
    );
}

export function PauseSound() {
    const Toggle = useStore(musicSet.panel, (s) => s.scene.classic) ? ClassicToggle : ArmorSwitch;
    const { t } = useI18n();
    const { isMuted, setMuted } = useMuteState();
    const settings = useStore(musicSet.panel, (s) => s.settings);
    const record = useRecord();
    return (
        <>
            <Toggle label={t(TEXT.sound)} checked={!isMuted} onChange={(on) => setMuted(!on)} />
            <div className="flex flex-col gap-3.5 border-l-[length:var(--border-w)] border-border pl-3.5">
                <Toggle
                    label={t(TEXT.heading)}
                    sublabel={
                        record.title.length > 26 ? record.title.slice(0, 25) + '…' : record.title
                    }
                    checked={settings.musicOn}
                    disabled={isMuted}
                    onChange={(musicOn) => musicSet.configure({ musicOn })}
                />
                <MusicButton />
                <Toggle
                    label={t(TEXT.effects)}
                    sublabel={t(TEXT.shots)}
                    checked={settings.fxOn}
                    disabled={isMuted}
                    onChange={(fxOn) => musicSet.configure({ fxOn })}
                />
            </div>
        </>
    );
}

export function MusicSession() {
    const path = usePathname();
    const params = useSearchParams();
    const kids = params.get('mode') === 'kids' && path === '/game';
    const classic = path === '/' && params.get('look') === 'classic';
    useEffect(() => {
        const unbind = bindMusicSettings({
            getPlayerSettings,
            patchPlayerSettings,
            subscribePlayerSettings,
        });
        const engine = getAudioEngine();
        const visibility = () => engine.setHidden(document.hidden);
        const language = () => musicSet.languageChanged();
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const preference = () => musicSet.setReducedMotion(motion.matches);
        visibility();
        preference();
        void musicSet.restore();
        window.addEventListener('languagechange', language);
        motion.addEventListener('change', preference);
        document.addEventListener('visibilitychange', visibility);
        return () => {
            unbind();
            window.removeEventListener('languagechange', language);
            motion.removeEventListener('change', preference);
            document.removeEventListener('visibilitychange', visibility);
        };
    }, []);
    useEffect(() => {
        musicSet.setKids(kids);
        if (
            path === '/music' ||
            path === '/game' ||
            path.startsWith('/replay/') ||
            path.startsWith('/rooms/')
        )
            return;
        const place = path.startsWith('/workshop/') ? 'workshop' : (PLACES[path] ?? 'menu');
        const scene = musicSet.panel.getState().scene;
        if (scene.place !== place || scene.classic !== classic)
            musicSet.locate({ ...HOME, place, classic });
    }, [path, kids, classic]);
    if (
        kids ||
        path === '/music' ||
        path === '/game' ||
        path === '/' ||
        path.startsWith('/rooms/') ||
        path.startsWith('/replay/')
    )
        return null;
    return (
        <div
            className="battle-theme site-radio mx-auto my-3 w-[min(22rem,calc(100vw-2rem))]"
            data-sky="night"
        >
            <MusicPlayer />
        </div>
    );
}

/** Ширина зависит от свободного места в конкретном ряду HUD. */
export function MusicPlayer({ compact = false }: { compact?: boolean }) {
    const { t, locale } = useI18n();
    const record = useRecord();
    const classic = useStore(musicSet.panel, (s) => s.scene.classic);
    const caption = record.label ?? record.author;
    return (
        <aside
            lang={locale}
            aria-label={t(TEXT.panel)}
            title={`${t(TEXT.chooseMusic)} · ${caption} · ${record.title}`}
            onKeyDown={(event) => event.stopPropagation()}
            className={clsx(
                '@container font-ui flex items-center border-2 border-border-strong bg-surface text-text',
                classic && 'border-primary/75 bg-panel',
                compact
                    ? 'h-11 min-w-11 max-w-[272px] flex-1'
                    : 'w-[min(22rem,100%,calc(100vw-2rem))]',
            )}
        >
            <span className="sr-only" aria-live="polite">
                {caption} · {record.title}
            </span>
            <MusicButton>
                {classic ? (
                    <span className="min-w-0 px-0.5">
                        <span className="flex items-center justify-center gap-1">
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 16 16"
                                className="size-4 shrink-0 fill-current @min-[42px]:hidden @min-[142px]:block"
                            >
                                <path d="M5 2h10v10h-2v2H9v-2H8v-2h1V9h4V5H7v8H5v2H1v-1H0v-3h1v-1h4z" />
                            </svg>
                            <span className="hidden text-[10px] @min-[42px]:block @min-[128px]:text-xs">
                                {t(TEXT.heading)}
                            </span>
                        </span>
                        <span className="hidden truncate text-[10px] font-normal text-text normal-case @min-[142px]:block">
                            {record.label ?? record.title}
                        </span>
                    </span>
                ) : (
                    <span className="flex items-center justify-center gap-2 px-1 @min-[130px]:justify-start @min-[130px]:px-2">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            className="size-4 shrink-0 fill-primary @min-[64px]:hidden @min-[130px]:block"
                        >
                            <path d="M1 6h2v5H1zM5 2h2v12H5zM9 5h2v7H9zM13 4h2v9h-2z" />
                        </svg>
                        <span className="hidden min-w-0 @min-[64px]:block">
                            <span className="block truncate text-[10px] text-primary">
                                {caption}
                            </span>
                            <span className="block truncate text-[11px] font-bold @min-[280px]:text-xs">
                                {record.title}
                            </span>
                        </span>
                    </span>
                )}
            </MusicButton>
            <button
                type="button"
                className={clsx(
                    'hidden size-11 shrink-0 cursor-pointer place-items-center hover:text-primary',
                    classic
                        ? 'border-l-2 border-primary/50 text-primary @min-[88px]:grid'
                        : '@min-[174px]:grid',
                )}
                aria-label={t(TEXT.next)}
                title={t(TEXT.next)}
                onClick={() => musicSet.next()}
            >
                {classic ? (
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 fill-current">
                        <path d="M2 2h2v2h3v2h3v4H7v2H4v2H2zM12 2h2v12h-2z" />
                    </svg>
                ) : (
                    <Icon name="arrow-r" size={16} />
                )}
            </button>
            <div className="hidden items-center @min-[252px]:flex">
                <Volume steel={!classic} />
            </div>
        </aside>
    );
}
