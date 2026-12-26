'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SkyBackground } from '@/features/game-engine';
import { getAudioEngine, useMuteState } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { TEXT } from './kids.messages';
import { Icon, LanguageSwitch } from '@/shared/ui';
import { MINUTES, type TMinutes, type TPlayers, type TKidsWorld } from './model/kids-game';
import { attachKidsControls } from './lib/kids-controls';
import { KidsScene } from './lib/kids-scene';
import type { TKidsVolume } from './lib/kids-sound';
import { AdultMenu, MenuButton } from './adult-menu/adult-menu';
import { TinyFriend, WorldChoice } from './world-choice/world-choice';

import styles from './kids-page.module.css';

export function KidsPage() {
    const { t } = useI18n();
    const router = useRouter();
    const [world, setWorld] = useState<TKidsWorld>('tanks');
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const choice = useRef(0);
    const space = world === 'rockets';
    const [menu, setMenu] = useState(false);
    const menuButton = useRef<HTMLButtonElement>(null);
    const [players, setPlayers] = useState<TPlayers>(1);
    const [minutes, setMinutes] = useState<TMinutes>(5);
    const { isMuted, setMuted } = useMuteState();
    const [volume, setVolume] = useState<TKidsVolume>('on');
    const sound = isMuted ? 'off' : volume;
    const [phase, setPhase] = useState<'setup' | 'play' | 'sleep' | 'asleep'>('setup');
    const canvas = useRef<HTMLCanvasElement>(null);
    const scene = useRef<KidsScene | null>(null);
    const active = phase !== 'setup';
    const arenaName = space ? TEXT.space : TEXT.arena;
    const teamName = space ? TEXT.spaceTogether : TEXT.arenaTogether;
    const hint = space ? TEXT.hintSpace : TEXT.hint;

    useEffect(() => {
        if (!canvas.current) return;
        // Музыка главной иначе продолжает играть при клиентском переходе.
        getAudioEngine().stopMusic();
        const arena = new KidsScene(
            canvas.current,
            () => setPhase('sleep'),
            () => setPhase('asleep'),
        );
        scene.current = arena;
        return () => {
            scene.current = null;
            arena.destroy();
        };
    }, []);

    useEffect(() => {
        if (menu) return;
        function key(event: KeyboardEvent) {
            if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) return;
            event.preventDefault();
            if (active) setMenu(true);
            else router.replace('/');
        }
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [active, menu, router]);

    useEffect(() => {
        scene.current?.adultMenu(menu);
        if (menu || !active || !canvas.current || !scene.current) return;
        return attachKidsControls(
            canvas.current,
            scene.current.tap,
            () => setMenu(true),
            scene.current.together,
            menuButton.current,
        );
    }, [active, menu]);

    async function choose(next: TKidsWorld) {
        const arena = scene.current;
        if (!arena || active) return;
        const request = ++choice.current;
        setWorld(next);
        setFailed(false);
        setLoading(next === 'rockets');
        if (next === 'tanks') {
            arena.showWorld();
            return;
        }
        try {
            const { SpaceScene } = await import('./lib/space/space-scene');
            // Быстрое переключение и выход во время загрузки отменяют выбор.
            if (request !== choice.current || scene.current !== arena) return;
            arena.showWorld(new SpaceScene());
        } catch {
            if (request !== choice.current || scene.current !== arena) return;
            arena.showWorld();
            setWorld('tanks');
            setFailed(true);
        }
        setLoading(false);
    }

    function chooseSound(mode: TKidsVolume) {
        if (mode !== 'off' && isMuted) setMuted(false);
        setVolume(mode);
        scene.current?.previewSound(mode);
    }

    function start() {
        if (!scene.current || loading) return;
        scene.current.start(minutes, sound, players);
        setPhase('play');
    }

    function reset(restart: boolean) {
        const arena = scene.current;
        if (!arena) return;
        arena.reset();
        if (restart) arena.start(minutes, sound, players);
        setPhase(restart ? 'play' : 'setup');
        setMenu(false);
    }

    return (
        <main className={styles.page} data-kids-state={phase} data-world={world}>
            <div className={styles.sky}>
                {(!space || loading) && phase !== 'asleep' && (
                    <SkyBackground seed="1776" preset="day" />
                )}
            </div>
            <canvas
                ref={canvas}
                data-testid="kids-arena"
                className={styles.arena}
                aria-label={t(players === 2 ? teamName : arenaName)}
            />
            {active && <MenuButton button={menuButton} open={() => setMenu(true)} />}
            {menu && (
                <AdultMenu
                    current={
                        t(TEXT[world]) +
                        ' · ' +
                        t(players === 2 ? TEXT.two : TEXT.one) +
                        ' · ' +
                        t(TEXT.minutes, { n: minutes })
                    }
                    sleeping={phase !== 'play'}
                    back={() => setMenu(false)}
                    restart={() => reset(true)}
                    choose={() => reset(false)}
                    home={() => router.replace('/')}
                />
            )}
            {phase === 'setup' && (
                <div className={styles.setup}>
                    <section className={styles.card}>
                        <div className={styles.title}>
                            <h1>{t(TEXT.title)}</h1>
                            <LanguageSwitch variant="kids" />
                        </div>
                        <WorldChoice world={world} choose={choose} />
                        <div className={styles.modes} role="group" aria-label={t(TEXT.players)}>
                            <button
                                type="button"
                                aria-pressed={players === 1}
                                onClick={() => setPlayers(1)}
                            >
                                <TinyFriend space={space} /> {t(TEXT.one)}
                            </button>
                            <button
                                type="button"
                                aria-pressed={players === 2}
                                onClick={() => setPlayers(2)}
                            >
                                <span>
                                    <TinyFriend space={space} />
                                    <TinyFriend space={space} right />
                                </span>{' '}
                                {t(TEXT.two)}
                            </button>
                        </div>
                        <p aria-live="polite">
                            {t(failed ? TEXT.retry : players === 2 ? TEXT.hintTogether : hint)}
                        </p>
                        <fieldset>
                            <legend>{t(TEXT.duration)}</legend>
                            <div className={styles.options}>
                                {MINUTES.map((n) => (
                                    <button
                                        key={n}
                                        type="button"
                                        aria-pressed={minutes === n}
                                        onClick={() => setMinutes(n)}
                                    >
                                        {t(TEXT.minutes, { n })}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                        <div className={styles.sound} role="group" aria-label={t(TEXT.volume)}>
                            <span aria-live="polite">{t(isMuted ? TEXT.muted : TEXT.sample)}</span>
                            <div className={styles.options}>
                                {(['on', 'soft', 'off'] as const).map((mode) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        aria-pressed={sound === mode}
                                        onClick={() => chooseSound(mode)}
                                    >
                                        <Icon
                                            name={mode === 'off' ? 'mute' : 'sound'}
                                            size={mode === 'soft' ? 14 : 19}
                                        />
                                        {t(TEXT[mode])}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button
                            className={styles.start}
                            type="button"
                            disabled={loading}
                            onClick={start}
                        >
                            <Icon name="play" size={18} />
                            {t(loading ? TEXT.loading : TEXT.start)}
                        </button>
                        <button
                            className={styles.hint}
                            type="button"
                            onClick={() => router.replace('/')}
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                width="21"
                                height="21"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M10 5 3 12l7 7M3 12h18" />
                            </svg>
                            {t(TEXT.home)}
                        </button>
                        <small className={styles.exitTip}>{t(TEXT.exitTip)}</small>
                    </section>
                </div>
            )}
        </main>
    );
}
