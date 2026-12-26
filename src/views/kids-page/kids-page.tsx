'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SkyBackground } from '@/features/game-engine';
import { getAudioEngine, useMuteState } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { TEXT } from './kids.messages';
import { Icon } from '@/shared/ui';
import { MINUTES, type TMinutes, type TPlayers } from './model/kids-game';
import { attachKidsControls, HOLD_MS } from './lib/kids-controls';
import { KidsScene } from './lib/kids-scene';
import type { TKidsVolume } from './lib/kids-sound';
import styles from './kids-page.module.css';

function TinyTank({ right = false }: { right?: boolean }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 42 30" width="36" height="26">
            <g transform={right ? 'translate(42) scale(-1 1)' : undefined}>
                <path d="M25 12 39 5" stroke="#173451" strokeWidth="5" strokeLinecap="round" />
                <rect x="3" y="16" width="32" height="12" rx="6" fill="#173451" />
                <path
                    d="M4 17h30l-5-7-5-4H13l-6 5Z"
                    fill={right ? '#ff7256' : '#7bda57'}
                    stroke="#173451"
                    strokeWidth="2"
                />
                <circle cx="10" cy="22" r="3" fill="#c6dfed" />
                <circle cx="19" cy="22" r="3" fill="#c6dfed" />
                <circle cx="28" cy="22" r="3" fill="#c6dfed" />
                <circle cx="17" cy="11" r="1.5" fill="#173451" />
                <circle cx="24" cy="11" r="1.5" fill="#173451" />
                <path
                    d="M18 13.5q2.5 3 5 0"
                    fill="none"
                    stroke="#173451"
                    strokeLinecap="round"
                    strokeWidth="1.4"
                />
            </g>
        </svg>
    );
}

export function KidsPage() {
    const { t } = useI18n();
    const router = useRouter();
    const [players, setPlayers] = useState<TPlayers>(1);
    const [minutes, setMinutes] = useState<TMinutes>(5);
    const { isMuted, setMuted } = useMuteState();
    const [volume, setVolume] = useState<TKidsVolume>('on');
    const sound = isMuted ? 'off' : volume;
    const [phase, setPhase] = useState<'setup' | 'play' | 'sleep' | 'asleep'>('setup');
    const canvas = useRef<HTMLCanvasElement>(null);
    const scene = useRef<KidsScene | null>(null);
    const active = phase !== 'setup';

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
        if (!active || !canvas.current || !scene.current) return;
        return attachKidsControls(
            canvas.current,
            scene.current.tap,
            () => router.replace('/'),
            scene.current.together,
        );
    }, [active, router]);

    function chooseSound(mode: TKidsVolume) {
        if (mode !== 'off' && isMuted) setMuted(false);
        setVolume(mode);
        scene.current?.previewSound(mode);
    }

    function start() {
        if (!scene.current) return;
        scene.current.start(minutes, sound, players);
        setPhase('play');
    }

    return (
        <main className={styles.page} data-kids-state={phase}>
            <div className={styles.sky}>
                {phase !== 'asleep' && <SkyBackground seed="1776" preset="day" />}
            </div>
            <canvas
                ref={canvas}
                data-testid="kids-arena"
                className={styles.arena}
                aria-label={t(players === 2 ? TEXT.arenaTogether : TEXT.arena)}
            />
            <svg aria-hidden="true" className={styles.hold} viewBox="0 0 48 48">
                <circle cx="24" cy="24" r="20" fill="#06284e80" stroke="#fff9" strokeWidth="3" />
                <circle
                    cx="24"
                    cy="24"
                    r="20"
                    fill="none"
                    stroke="#ffdc51"
                    strokeWidth="4"
                    strokeDasharray="126"
                    strokeDashoffset="126"
                    style={{ animationDuration: HOLD_MS + 'ms' }}
                />
            </svg>
            {phase === 'setup' && (
                <div className={styles.setup}>
                    <section className={styles.card}>
                        <h1>{t(TEXT.title)}</h1>
                        <div className={styles.modes} role="group" aria-label={t(TEXT.players)}>
                            <button
                                type="button"
                                aria-pressed={players === 1}
                                onClick={() => setPlayers(1)}
                            >
                                <TinyTank /> {t(TEXT.one)}
                            </button>
                            <button
                                type="button"
                                aria-pressed={players === 2}
                                onClick={() => setPlayers(2)}
                            >
                                <span>
                                    <TinyTank />
                                    <TinyTank right />
                                </span>{' '}
                                {t(TEXT.two)}
                            </button>
                        </div>
                        <p>{t(players === 1 ? TEXT.hint : TEXT.hintTogether)}</p>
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
                        <button className={styles.start} type="button" onClick={start}>
                            <Icon name="play" size={18} />
                            {t(TEXT.start)}
                        </button>
                        <div className={styles.hint}>
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 28 28"
                                width="28"
                                height="28"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                            >
                                <path d="M3 20V3h17M9 17V9h8M9 9l15 15" />
                            </svg>
                            <span>{t(TEXT.exit)}</span>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}
