import { useRef } from 'react';
import { changeWorld, PAINTED_WORLDS, type TPaintedWorld } from '@/features/game-engine';
import type { TLocale } from '@/shared/model';
import { Icon } from '@/shared/ui';
import { TEXT } from './menu.messages';
import styles from './ridge.module.css';

type TProps = {
    lang: TLocale;
    world: TPaintedWorld;
    choose: (world: TPaintedWorld) => void;
};

/** Перелистывание как в гараже. Движение пальцем выбирает один мир,
 * следующий синтетический click не должен перелистнуть его снова. */
export function WorldDial({ lang, world, choose }: TProps) {
    const drag = useRef<number | null>(null);
    const step = (direction = 1) => choose(changeWorld(world, direction));
    const label = TEXT[world][lang];
    return (
        <section className={styles.routes} aria-label={TEXT.world[lang]}>
            <div className={styles.plate + ' ' + styles.worldDial}>
                <button type="button" aria-label={TEXT.prevWorld[lang]} onClick={() => step(-1)}>
                    <Icon name="arrow-l" size={16} />
                </button>
                <button
                    type="button"
                    className={styles.worldName}
                    aria-label={TEXT.world[lang] + ' · ' + label}
                    onPointerDown={(e) => {
                        drag.current = e.clientX;
                        e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerUp={(e) => {
                        if (drag.current !== null && Math.abs(e.clientX - drag.current) > 24) {
                            step(e.clientX < drag.current ? 1 : -1);
                            drag.current = null;
                        }
                    }}
                    onPointerCancel={() => {
                        drag.current = null;
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                            e.preventDefault();
                            step(e.key === 'ArrowLeft' ? -1 : 1);
                        }
                    }}
                    onClick={(e) => {
                        if (!e.detail || drag.current !== null) step();
                        drag.current = null;
                    }}
                >
                    <svg viewBox="0 0 32 26" aria-hidden shapeRendering="crispEdges">
                        {world === 'moon' ? (
                            <>
                                <circle cx="16" cy="13" r="10" fill="#ec8052" />
                                <path d="M7 10h3V7h5V5h5v2h3v2h-7v2h-6v2H7Z" fill="#ffd47a" />
                                <path d="M10 19h8v-2h6v-3h2v3h-2v3h-4v3h-8Z" fill="#b53a63" />
                                <path
                                    d="M5 12 1 17v3h6l6-2 10-4 8-6V6h-5"
                                    fill="none"
                                    stroke="#fff4b1"
                                    strokeWidth="2"
                                />
                            </>
                        ) : world === 'city' ? (
                            <>
                                <path
                                    fill="#796cf4"
                                    d="M2 23V12h7v11zm10 0V6h8v17zm10 0V9h8v14zM15 7V2h2v5z"
                                />
                                <path
                                    fill="#6feaff"
                                    d="M4 13h3v2H4zm0 5h3v3H4zm10-9h4v2h-4zm0 7h3v4h-3z"
                                />
                                <path fill="#ff70b6" d="M22 8h7v3h-7zm2 6h4v3h-4zm-9-13h2v3h-2z" />
                            </>
                        ) : (
                            <>
                                <path fill="#3ba87a" d="M0 22L10 6l12 16z" />
                                <path fill="#aafb5e" d="M6 22 20 2l12 20z" />
                                <path fill="#47845b" d="m20 2 12 20h-8z" />
                                <path fill="#fffada" d="m20 2 7 11-6-3-3 3-2-2-4 2z" />
                            </>
                        )}
                    </svg>
                    <span aria-live="polite">
                        <small>
                            {TEXT.world[lang]} {PAINTED_WORLDS.indexOf(world) + 1}/
                            {PAINTED_WORLDS.length}
                        </small>
                        <strong>{label}</strong>
                    </span>
                </button>
                <button type="button" aria-label={TEXT.nextWorld[lang]} onClick={() => step()}>
                    <Icon name="arrow-r" size={16} />
                </button>
            </div>
            <button
                type="button"
                aria-label={TEXT.randomWorld[lang]}
                title={TEXT.randomWorld[lang]}
                className={styles.plate + ' ' + styles.randomWorld}
                onClick={() => step(1 + Math.floor(Math.random() * (PAINTED_WORLDS.length - 1)))}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden
                    shapeRendering="crispEdges"
                >
                    <path
                        fillRule="evenodd"
                        d="M5 2h14v2h3v16h-3v2H5v-2H2V4h3zm1 4v3h3V6zm9 0v3h3V6zm-5 4v4h4v-4zm-4 5v3h3v-3zm9 0v3h3v-3z"
                    />
                </svg>
                <span>{TEXT.randomWorld[lang]}</span>
            </button>
        </section>
    );
}
