'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BattleBackdrop } from '@/widgets/battle-status';
import { SkyBackground } from '@/features/game-engine';
import { getAudioEngine, useMuteState } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { TEXT } from './kids.messages';
import { ArmorButton, ArmorWindow, Icon, LanguageSwitch } from '@/shared/ui';
import { MINUTES, type TMinutes, type TPlayers, type TKidsWorld } from './model/kids-game';
import { attachKidsControls } from './lib/kids-controls';
import { KidsScene } from './lib/kids-scene';
import type { TKidsVolume } from './lib/kids-sound';
import { AdultMenu, MenuButton } from './adult-menu/adult-menu';
import { PlayFlower, TinyFriend, WorldChoice } from './world-choice/world-choice';

import styles from './kids-page.module.css';

function Lights() {
    return (
        <svg className={styles.lights} viewBox="0 0 220 70">
            <path d="M-4 6Q96 64 220 11" fill="none" stroke="#1b1234" />
            {['#ffac72', '#ffec85', '#66ffd6', '#ff88bf', '#ffec85', '#9de3ff', '#ffac72'].map(
                (color, i) => {
                    const t = (i + 1) / 8;
                    const x = -4 + 200 * t + 24 * t * t;
                    const y = 6 + 116 * t - 111 * t * t;
                    return (
                        <g key={i} transform={`translate(${x} ${y})`} fill={color}>
                            <path d="M-1 0h2v4h-2z" fill="#1b1234" />
                            <circle cy="7" r="11" opacity=".09" />
                            <circle cy="7" r="7" opacity=".16" />
                            <path
                                d={
                                    i % 3 === 1
                                        ? 'M0 1 2 5 7 6 3 9 4 14 0 11-4 14-3 9-7 6-2 5Z'
                                        : 'M-2 3h4v2h1v4H2v1h-4V9h-1V5h1Z'
                                }
                            />
                            <path d="M-1 5h1v3h-1z" fill="#fff" />
                        </g>
                    );
                },
            )}
        </svg>
    );
}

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
        <main
            className={'battle-theme ' + styles.page}
            data-sky="night"
            data-kids-state={phase}
            data-world={world}
        >
            <div className={styles.sky}>
                {(!space || loading) && phase !== 'asleep' && (
                    <SkyBackground seed="1776" preset="day" />
                )}
            </div>
            {!active && (
                <div className={styles.evening} aria-hidden>
                    <BattleBackdrop />
                    <Lights />
                    <Lights />
                </div>
            )}
            <canvas
                ref={canvas}
                data-testid="kids-arena"
                className={styles.arena}
                aria-label={t(players === 2 ? teamName : arenaName)}
            />
            {active && <MenuButton button={menuButton} open={() => setMenu(true)} />}
            {menu && (
                <AdultMenu
                    space={space}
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
                <section className={styles.setup} aria-labelledby="kids-title">
                    <ArmorWindow
                        className={styles.card}
                        header={
                            <header className={styles.heading}>
                                <PlayFlower />
                                <h1 id="kids-title" className="armor-title">
                                    {t(TEXT.title)}
                                </h1>
                                <LanguageSwitch className={styles.language} />
                            </header>
                        }
                    >
                        <WorldChoice world={world} choose={choose} />
                        <div className={styles.modes} role="group" aria-label={t(TEXT.players)}>
                            <ArmorButton aria-pressed={players === 1} onClick={() => setPlayers(1)}>
                                <TinyFriend space={space} /> {t(TEXT.one)}
                            </ArmorButton>
                            <ArmorButton aria-pressed={players === 2} onClick={() => setPlayers(2)}>
                                <span>
                                    <TinyFriend space={space} />
                                    <TinyFriend space={space} right />
                                </span>{' '}
                                {t(TEXT.two)}
                            </ArmorButton>
                        </div>
                        <p className={styles.hint} aria-live="polite">
                            {t(failed ? TEXT.retry : players === 2 ? TEXT.hintTogether : hint)}
                        </p>
                        <fieldset className={styles.duration} data-metal="gold">
                            <legend>
                                <Icon name="clock" size={16} />
                                {t(TEXT.duration)}
                            </legend>
                            <div className={styles.options}>
                                {MINUTES.map((n) => (
                                    <ArmorButton
                                        key={n}
                                        aria-pressed={minutes === n}
                                        onClick={() => setMinutes(n)}
                                    >
                                        {t(TEXT.minutes, { n })}
                                    </ArmorButton>
                                ))}
                            </div>
                        </fieldset>
                        <div
                            className={styles.sound}
                            role="group"
                            data-metal="gold"
                            aria-label={t(TEXT.volume)}
                        >
                            <span aria-live="polite">
                                <Icon name={isMuted ? 'mute' : 'sound'} size={16} />
                                {t(isMuted ? TEXT.muted : TEXT.sample)}
                            </span>
                            <div className={styles.options}>
                                {(['on', 'soft', 'off'] as const).map((mode) => (
                                    <ArmorButton
                                        key={mode}
                                        aria-pressed={sound === mode}
                                        onClick={() => chooseSound(mode)}
                                    >
                                        <Icon
                                            name={mode === 'off' ? 'mute' : 'sound'}
                                            size={mode === 'soft' ? 14 : 19}
                                        />
                                        {t(TEXT[mode])}
                                    </ArmorButton>
                                ))}
                            </div>
                        </div>
                        <ArmorButton
                            className={styles.start}
                            variant="primary"
                            loading={loading}
                            onClick={start}
                        >
                            {!loading && <Icon name="play" fill="currentColor" size={21} />}
                            {t(loading ? TEXT.loading : TEXT.start)}
                        </ArmorButton>
                        <ArmorButton className={styles.home} onClick={() => router.replace('/')}>
                            <Icon name="arrow-l" size={18} />
                            {t(TEXT.home)}
                        </ArmorButton>
                    </ArmorWindow>
                </section>
            )}
        </main>
    );
}
