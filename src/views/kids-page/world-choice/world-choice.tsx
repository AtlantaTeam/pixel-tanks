import { useI18n } from '@/shared/lib/i18n';
import { TEXT } from '../kids.messages';
import type { TKidsWorld } from '../model/kids-game';
import styles from '../kids-page.module.css';

export function TinyFriend({ space, right = false }: { space: boolean; right?: boolean }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 42 30" width="36" height="26">
            <g transform={right ? 'translate(42) scale(-1 1)' : undefined}>
                {space ? (
                    <g transform="translate(21 14) rotate(30) scale(.38)">
                        <Ship right={right} />
                    </g>
                ) : (
                    <>
                        <path
                            d="M25 12 39 5"
                            stroke="#173451"
                            strokeWidth="5"
                            strokeLinecap="round"
                        />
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
                    </>
                )}
            </g>
        </svg>
    );
}

function Ship({ right }: { right: boolean }) {
    const color = right ? '#ff5579' : '#19d9bf';
    return (
        <g stroke="#192951" strokeWidth="2.1" strokeLinejoin="round">
            <path d="M-8 20Q-11 30 0 42Q11 30 8 20" fill="#ff9546" />
            <path d="M-4 23Q-6 30 0 36Q6 30 4 23" stroke="none" fill="#fff4a8" />
            <path d="M-13 9Q-25 10-25 25Q-17 20-10 21L10 21Q17 20 25 25Q25 10 13 9" fill={color} />
            <path d="M-9 16H9L11 24H-11Z" fill="#6495c3" />
            <path d="M0-34Q-26-14-13 18Q0 22 13 18Q26-14 0-34" fill="#fff9de" />
            <path d="M-12-18Q-9-26 0-34Q9-26 12-18Q0-21-12-18" fill={color} />
            <path d="M-12 13Q0 16 12 13" fill="none" stroke={color} strokeWidth="4" />
            <circle r="13" cy="-2" fill="#234476" stroke="#5ed5fc" />
            <g fill="#fffbe5" stroke="none">
                <ellipse cx="-5.5" cy="-3.5" rx="2.4" ry="3.6" />
                <ellipse cx="5.5" cy="-3.5" rx="2.4" ry="3.6" />
                <path d="M-3 1.5Q0 6 3 1.5" stroke="#fffbe5" strokeLinecap="round" fill="none" />
                <ellipse cx="-9" cy="1" rx="2.3" ry="1.3" fill="#ff8fa3" />
                <ellipse cx="9" cy="1" rx="2.3" ry="1.3" fill="#ff8fa3" />
            </g>
        </g>
    );
}

function Skies() {
    return (
        <svg viewBox="0 0 152 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <path fill="#292071" d="M0 0h152v80H0z" />
            <path fill="#46379c" d="M0 49Q86 75 152 3V80H0Z" />
            <path fill="#6a5bd3" d="M0 70Q101 78 152 19V80H0Z" />
            <g transform="translate(31 42) rotate(-23)">
                <circle r="14" fill="#ff9867" />
                <path d="M-11-8Q3-6 12-6Q0-23-11-8" fill="#ffe697" />
                <path d="M-15-3C-53 8 53 8 15-3" stroke="#ffda86" strokeWidth="3" fill="none" />
            </g>
            <path
                fill="#fff1a2"
                d="m109 9 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM44 57l1.5 5 5 1-5 2-1.5 5-2-5-5-2 5-1Z"
            />
            <g fill="#c6faff">
                <circle cx="55" cy="21" r="2" />
                <circle cx="113" cy="42" r="1.5" />
                <circle cx="137" cy="30" r="1.7" />
                <circle cx="93" cy="64" r="2" />
                <circle cx="18" cy="64" r="1.5" />
                <circle cx="125" cy="57" r="2" />
            </g>
            <g transform="translate(77 37) rotate(31) scale(1.05)">
                <Ship right />
            </g>
        </svg>
    );
}

function Dunes() {
    return (
        <svg viewBox="0 0 152 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <path fill="#65c8ff" d="M0 0h152v80H0z" />
            <circle cx="111" cy="23" r="15" fill="#ffe37c" />
            <path
                fill="#fffdeb"
                d="M18 32q0-7 7-6q1-11 11-6q6-10 12 4q8-1 8 8ZM120 39q0-5 5-5q3-10 11-3q9-2 9 8Z"
            />
            <path fill="#ffcc58" d="M0 49Q45 61 74 53Q111 46 152 53V80H0Z" />
            <path fill="#f3a043" d="M0 78Q87 47 152 67V80H0Z" />
            <ellipse cx="75" cy="64" rx="43" ry="4" fill="#a564386b" />
            <g stroke="#173451" strokeWidth="2.4" strokeLinejoin="round">
                <path fill="#31aa65" d="m81 30 31-10 2 5-31 13Z" />
                <path fill="#164651" d="m108 19 10-3 2 8-10 3Z" />
                <rect x="38" y="42" width="72" height="21" rx="10" fill="#275274" />
                <path fill="#73bcff" d="M38 43H110V52H38Z" />
                <path fill="#55c942" d="m46 35 13-13h24l12 13-9 10H56Z" />
                <path d="M55 29 60 24H82" stroke="#bdfa6a" fill="none" />
                <g fill="#7fafac">
                    {[49, 63, 77, 91, 102].map((x) => (
                        <circle key={x} r="5" cx={x} cy="55" />
                    ))}
                </g>
            </g>
            <g fill="white">
                <ellipse cx="63" cy="33" rx="4" ry="5" />
                <ellipse cx="79" cy="33" rx="4" ry="5" />
            </g>
            <g fill="#173451">
                <circle cx="64" cy="34" r="2.6" />
                <circle cx="80" cy="34" r="2.6" />
            </g>
            <path
                d="M67 37Q71 43 75 37"
                stroke="#173451"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
            />
        </svg>
    );
}

type TWorldChoiceProps = {
    world: TKidsWorld;
    choose: (world: TKidsWorld) => void;
};

export function WorldChoice({ world, choose }: TWorldChoiceProps) {
    const { t } = useI18n();
    return (
        <div className={styles.worlds} role="group" aria-label={t(TEXT.world)}>
            {(['tanks', 'rockets'] as const).map((value) => (
                <button
                    key={value}
                    type="button"
                    aria-pressed={world === value}
                    onClick={() => choose(value)}
                >
                    {value === 'rockets' ? <Skies /> : <Dunes />}
                    {t(TEXT[value])}
                </button>
            ))}
        </div>
    );
}
