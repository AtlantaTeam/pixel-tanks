import { useRef, useState } from 'react';
import Link from 'next/link';
import { PILOTS, PilotTank, PixelHeart } from '@/features/game-engine';
import { DEFAULT_WORLD, type TLocale, type TVersusMode, type TWorld } from '@/shared/model';
import { Icon, LanguageSwitch } from '@/shared/ui';
import { TEXT } from './menu.messages';
import ridge from './ridge.module.css';
import styles from './versus-menu.module.css';

type TProps = { language: TLocale; world: TWorld; onDepart: () => void };

export function VersusMenu({ language: lang, world, onDepart }: TProps) {
    const chooser = useRef<HTMLDialogElement>(null);
    const [opened, setOpened] = useState(false);
    const [mode, setMode] = useState<TVersusMode>('team');
    const [assist, setAssist] = useState([false, true]);
    const flags = assist.map(Number).join('');
    const href =
        '/game?mode=' +
        mode +
        (flags === '01' ? '' : '&assist=' + flags) +
        (world === DEFAULT_WORLD ? '' : '&world=' + world);
    return (
        <>
            <button
                type="button"
                className={ridge.plate + ' ' + ridge.play + ' ' + ridge.pair}
                aria-haspopup="dialog"
                onClick={() => {
                    setOpened(true);
                    chooser.current?.showModal();
                }}
            >
                <svg viewBox="0 0 29 18" aria-hidden="true" shapeRendering="crispEdges">
                    <path fill="#160c39" d="M1 18V9h3V2h10v7h2V1h10v9h3v8z" />
                    <path fill="#bafa50" d="M5 2h7v7H5zM2 12h3v-2h7v2h2v5H2z" />
                    <path fill="#ffcc47" d="M17 2h7v7h-7zM15 12h2v-2h7v2h3v5H15z" />
                    <path fill="#130f2c" d="M8 5h1v2H8zM11 5h1v2h-1zM17 5h1v2h-1zM20 5h1v2h-1z" />
                </svg>
                {TEXT.together[lang]}
            </button>
            <dialog
                ref={chooser}
                className={styles.chooser}
                aria-label={TEXT.together[lang]}
                onClick={(e) => {
                    if (e.target === e.currentTarget) chooser.current?.close();
                }}
            >
                {opened && (
                    <div className={ridge.plate + ' ' + styles.plate}>
                        <header className={styles.header}>
                            <LanguageSwitch className={styles.language} />
                            <h2>{TEXT.oneScreen[lang]}</h2>
                            <button
                                type="button"
                                aria-label={TEXT.close[lang]}
                                onClick={() => chooser.current?.close()}
                            >
                                <Icon name="close" size={22} />
                            </button>
                        </header>
                        <div className={styles.modes}>
                            {(['team', 'duel'] as const).map((item) => (
                                <button
                                    type="button"
                                    key={item}
                                    onClick={() => setMode(item)}
                                    aria-pressed={mode === item}
                                >
                                    <span aria-hidden="true">
                                        {item === 'team' ? '+' : TEXT.against[lang]}
                                    </span>
                                    {TEXT[item][lang]}
                                </button>
                            ))}
                        </div>
                        <p className={styles.rule}>
                            {TEXT[mode === 'team' ? 'togetherTeam' : 'togetherDuel'][lang]}
                        </p>
                        <div className={styles.pilots}>
                            {([0, 1] as const).map((i) => (
                                <button
                                    key={i}
                                    type="button"
                                    className={styles.pilot}
                                    aria-pressed={assist[i]}
                                    style={{ color: PILOTS[i].color }}
                                    onClick={() =>
                                        setAssist((current) =>
                                            current.map((enabled, n) =>
                                                n === i ? !enabled : enabled,
                                            ),
                                        )
                                    }
                                >
                                    <PilotTank
                                        pilot={i}
                                        mirror={!!i}
                                        mood={assist[i] ? 'wink' : 'ready'}
                                        className={styles.tank}
                                    />
                                    <strong>{PILOTS[i].name[lang]}</strong>
                                    <span>
                                        <i aria-hidden="true" />
                                        {TEXT.assist[lang]}
                                    </span>
                                </button>
                            ))}
                            <div className={styles.symbol} aria-hidden="true">
                                {mode === 'team' ? <PixelHeart /> : TEXT.against[lang]}
                            </div>
                        </div>
                        <p className={styles.tip}>{TEXT.assisted[lang]}</p>
                        <Link
                            className={ridge.plate + ' ' + ridge.play + ' ' + styles.launch}
                            href={href}
                            prefetch={false}
                            onNavigate={() => {
                                chooser.current?.close();
                                onDepart();
                            }}
                        >
                            {TEXT.togetherPlay[lang]}
                        </Link>
                    </div>
                )}
            </dialog>
        </>
    );
}
