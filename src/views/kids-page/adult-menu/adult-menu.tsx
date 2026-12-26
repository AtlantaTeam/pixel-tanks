import { useEffect, useRef, type Ref } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { LanguageSwitch } from '@/shared/ui';
import { TEXT } from '../kids.messages';
import { HOLD_MS } from '../lib/kids-controls';
import styles from './adult-menu.module.css';

type TActions = {
    back: () => void;
    restart: () => void;
    choose: () => void;
    home: () => void;
};

export function MenuButton({ button, open }: { button: Ref<HTMLButtonElement>; open: () => void }) {
    const { t } = useI18n();
    return (
        <button
            className={styles.door}
            type="button"
            ref={button}
            aria-haspopup="dialog"
            aria-keyshortcuts="Escape"
            aria-label={t(TEXT.lock) + '. ' + t(TEXT.exitTip)}
            title={t(TEXT.lock) + ' · Esc'}
            onClick={(event) => {
                // Указатели принимает общий обработчик игры. Здесь остаётся
                // клавиатура и активация средствами доступности.
                if (event.detail === 0) open();
            }}
        >
            <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                width="32"
                height="32"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
            >
                <circle cx="18" cy="18" r="15" opacity=".25" />
                <circle
                    className={styles.progress}
                    cx="18"
                    cy="18"
                    r="15"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset="100"
                    style={{ animationDuration: HOLD_MS + 'ms' }}
                />
                <path d="M14 16v-3a4 4 0 1 1 8 0v3" />
                <rect
                    x="11.5"
                    y="16"
                    width="13"
                    height="10"
                    rx="3"
                    fill="currentColor"
                    stroke="none"
                />
                <path d="M18 20v2" stroke="#1b365a" strokeLinecap="round" />
            </svg>
        </button>
    );
}

export function AdultMenu({
    current,
    sleeping,
    back,
    restart,
    choose,
    home,
}: TActions & { current: string; sleeping: boolean }) {
    const { t } = useI18n();
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const el = dialog.current;
        el?.showModal();
        return () => el?.close();
    }, []);
    return (
        <dialog
            ref={dialog}
            className={styles.dialog}
            aria-labelledby="adult-title"
            onCancel={back}
        >
            <LanguageSwitch variant="kids" className={styles.language} />
            <h2 id="adult-title">{t(TEXT.parent)}</h2>
            <p>{current}</p>
            <div className={styles.actions}>
                <button type="button" onClick={back}>
                    {t(sleeping ? TEXT.close : TEXT.continue)}
                </button>
                <button type="button" onClick={restart}>
                    {t(TEXT.restart)}
                </button>
                <button type="button" onClick={choose}>
                    {t(TEXT.change)}
                </button>
                <button type="button" onClick={home}>
                    {t(TEXT.home)}
                </button>
            </div>
            <small>{t(sleeping ? TEXT.asleep : TEXT.timer)}</small>
        </dialog>
    );
}
