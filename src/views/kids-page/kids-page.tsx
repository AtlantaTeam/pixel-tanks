'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SkyBackground } from '@/features/game-engine';
import { getAudioEngine } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { TEXT } from './kids.messages';
import { Icon } from '@/shared/ui';
import { MINUTES, type TMinutes } from './model/kids-game';
import { attachKidsControls, HOLD_MS } from './lib/kids-controls';
import { KidsScene } from './lib/kids-scene';
import styles from './kids-page.module.css';

export function KidsPage() {
    const { t } = useI18n();
    const router = useRouter();
    const [minutes, setMinutes] = useState<TMinutes>(5);
    const sound = useRef<HTMLInputElement>(null);
    const [phase, setPhase] = useState<'setup' | 'play' | 'sleep' | 'asleep'>('setup');
    const canvas = useRef<HTMLCanvasElement>(null);
    const scene = useRef<KidsScene | null>(null);
    const active = phase !== 'setup';

    useEffect(() => {
        if (!canvas.current) return;
        // Музыка главной иначе продолжает играть при клиентском переходе.
        getAudioEngine().stopMusic();
        if (sound.current) sound.current.checked = !getAudioEngine().isMuted();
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
        return attachKidsControls(canvas.current, scene.current.tap, () => router.replace('/'));
    }, [active, router]);

    function start() {
        if (!scene.current) return;
        scene.current.start(minutes, !!sound.current?.checked);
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
                aria-label={t(TEXT.arena)}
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
                        <p>{t(TEXT.hint)}</p>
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
                        <label className={styles.sound}>
                            <input type="checkbox" ref={sound} defaultChecked />
                            {t(TEXT.soft)}
                        </label>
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
