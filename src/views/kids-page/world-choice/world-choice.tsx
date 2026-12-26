import { useI18n } from '@/shared/lib/i18n';
import { ArmorButton, Icon } from '@/shared/ui';
import { TEXT } from '../kids.messages';
import type { TKidsWorld } from '../model/kids-game';
import styles from '../kids-page.module.css';

/** Цветок с кнопки «Для малышей» распускается на карточке. */
export function PlayFlower() {
    return (
        <svg aria-hidden viewBox="0 0 24 24" width="32" height="32" shapeRendering="crispEdges">
            <path fill="#40863a" d="M11 13h3v10h-3zM4 17h5v2h2v3H7v-2H4zm10 0h3v-2h5v4h-3v2h-5z" />
            <path fill="#b9f35d" d="M11 15h1v7h-1zM4 16h4v1h2v2H6v-1H4zm11 1h2v-2h5v2h-3v1h-4z" />
            <path fill="#dc4862" d="M8 3h7v3h4v7h-3v4H8v-3H4V7h4z" />
            <path fill="#ff91b3" d="M8 1h7v4h4v6h-4v4H8v-3H4V6h4z" />
            <path fill="#ffded6" d="M9 2h5v2H9zm-4 5h2v2H5z" />
            <path fill="#ffb138" d="M8 6h7v6H8z" />
            <path fill="#ffec6e" d="M8 5h7v5H8z" />
            <path fill="#4a2042" d="M9 6h1v2H9zm4 0h1v2h-1zm-3 3h3v1h-3z" />
        </svg>
    );
}

export function TinyFriend({ space, right = false }: { space: boolean; right?: boolean }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 42 30" width="36" height="26">
            <g transform={right ? 'translate(42) scale(-1 1)' : undefined}>
                {space ? (
                    <g transform="translate(21 14) rotate(33) scale(.44)">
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
            <path
                d="M-4-23l3-.2 1-3 1 3 3 .2-2.5 2 1 3-2.5-2-2.5 2 1-3Z"
                fill="#ffed6b"
                stroke="none"
            />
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
            <defs>
                <linearGradient id="kids-orbit" x1="0" x2=".45" y1=".1" y2=".95">
                    <stop stopColor="#1c165b" />
                    <stop offset=".48" stopColor="#5635ad" />
                    <stop offset=".68" stopColor="#a07cec" />
                    <stop offset="1" stopColor="#382f99" />
                </linearGradient>
            </defs>
            <path fill="url(#kids-orbit)" d="M0 0h152v80H0z" />
            <path fill="#f3b2ff" opacity=".22" d="M0 60Q86 64 152 0V10Q76 73 0 66Z" />
            <path fill="#e1ddff" d="M0 74q35-9 63 0 40-15 89-11v17H0Z" />
            <path fill="#968df0" d="M0 78q34-9 65 0 38-15 87-10v12H0Z" />
            <ellipse cx="124" cy="73" rx="9" ry="2" fill="#5b50b0" />
            <g transform="translate(29 40) rotate(-25)">
                <circle r="13" fill="#ff866b" />
                <path d="M-13-2Q-9-18 6-11L12-5Q3-8-13-2M-10 6H9Q1 13-10 6" fill="#ffd275" />
                <path d="M-13-4C-51 8 51 8 13-4" stroke="#ffdf95" strokeWidth="3" fill="none" />
            </g>
            <g transform="translate(107 37)" strokeLinejoin="round">
                <path
                    d="M7 5Q-1 6-1-2Q5-3 8 2Q10-6 17-4Q17 4 9 6C18-1 22-4 29-3C44 0 39 15 27 16Q12 17 7 5Z"
                    fill="#57d8ff"
                    stroke="#243579"
                    strokeWidth="1.5"
                />
                <path d="M12 9Q22 14 37 8Q34 16 24 15Q15 14 12 9" fill="#fff5c3" />
                <path d="M24 2Q27 0 30 1" stroke="#bafaff" strokeWidth="2" strokeLinecap="round" />
                <circle cx="30" cy="5" r="1.4" fill="#1e1b4e" />
                <ellipse cx="27" cy="7" rx="2" ry="1" fill="#ff8ca8" />
            </g>
            <path
                fill="#fff1a2"
                className={styles.twinkle}
                d="m117 6 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM44 57l1.5 5 5 1-5 2-1.5 5-2-5-5-2 5-1Z"
            />
            <g fill="#c6faff">
                <circle cx="55" cy="21" r="2" />
                <circle cx="113" cy="42" r="1.5" />
                <circle cx="137" cy="29" r="1.7" />
                <circle cx="93" cy="64" r="2" />
                <circle cx="18" cy="64" r="1.5" />
                <circle cx="125" cy="57" r="2" />
            </g>
            <path fill="#ffeda7" opacity=".65" d="m57 66-39 14h10l32-9-18 9h12l10-13z" />
            <g className={styles.ship}>
                <g transform="translate(77 37) rotate(31) scale(1.05)">
                    <Ship right />
                </g>
            </g>
        </svg>
    );
}

function Dunes() {
    return (
        <svg viewBox="0 0 152 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
                <linearGradient id="kids-sky" x2="0" y2="1">
                    <stop stopColor="#409dee" />
                    <stop offset=".46" stopColor="#84e0ff" />
                    <stop offset=".78" stopColor="#fff6bb" />
                </linearGradient>
            </defs>
            <path fill="url(#kids-sky)" d="M0 0h152v80H0z" />
            <circle cx="120" cy="23" r="22" fill="#fff9a3" opacity=".32" />
            <circle cx="120" cy="23" r="15" fill="#ffe477" stroke="#fff9c1" strokeWidth="2" />
            <path
                fill="#fffdeb"
                d="M18 32q0-7 7-6q1-11 11-6q6-10 12 4q8-1 8 8ZM120 39q0-5 5-5q3-10 11-3q9-2 9 8Z"
            />
            <path fill="#aa96cb" d="M0 55L22 36 42 57 65 44 106 54 130 40 158 57V76H0z" />
            <path fill="#ffda73" d="M0 46Q45 61 74 53Q111 42 152 49V80H0Z" />
            <path fill="#f3a043" d="M0 78Q87 47 152 67V80H0Z" />
            <path fill="#ffd677" d="M0 79Q69 61 152 71V80H0Z" />
            <g fill="#fff6c2">
                <circle cx="65" cy="72" r="1.5" />
                <circle cx="69" cy="74" r="1" />
                <circle cx="34" cy="59" r="1.5" />
                <circle cx="116" cy="67" r="1.5" />
            </g>
            <g transform="translate(10 47) scale(.8)">
                <PlayFlower />
            </g>
            <ellipse cx="75" cy="64" rx="43" ry="4" fill="#a564386b" />
            <g className={styles.tank}>
                <g stroke="#173451" strokeWidth="2.4" strokeLinejoin="round">
                    <path fill="#31aa65" d="m81 30 31-10 2 5-31 13Z" />
                    <path fill="#164651" d="m108 19 10-3 2 8-10 3Z" />
                    <rect x="38" y="42" width="72" height="21" rx="10" fill="#275274" />
                    <path fill="#73bcff" d="M38 43H110V52H38Z" />
                    <path fill="#65cc45" d="m46 35 13-13h24l12 13-9 10H56Z" />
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
                <path
                    stroke="#ffaba0"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    d="M57 37h3m22 0h3"
                />
            </g>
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
                <ArmorButton
                    key={value}
                    className={styles.world}
                    aria-pressed={world === value}
                    onClick={() => choose(value)}
                >
                    <span className={styles.postcard}>
                        {value === 'rockets' ? <Skies /> : <Dunes />}
                    </span>
                    {world === value && (
                        <i className={styles.check} aria-hidden>
                            <Icon name="check" size={18} />
                        </i>
                    )}
                    {t(TEXT[value])}
                </ArmorButton>
            ))}
        </div>
    );
}
