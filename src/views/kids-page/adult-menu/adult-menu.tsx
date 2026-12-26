import { useEffect, useRef, type Ref } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { ArmorButton, ArmorWindow, Icon, LanguageSwitch, armorButtonClass } from '@/shared/ui';
import { TEXT } from '../kids.messages';
import { HOLD_MS } from '../lib/kids-controls';
import { PlayFlower, TinyFriend } from '../world-choice/world-choice';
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
            className={armorButtonClass('ghost', 'sm', styles.door)}
            type="button"
            ref={button}
            aria-haspopup="dialog"
            aria-keyshortcuts="Escape"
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
            {t(TEXT.lock)}
            <span className={styles.hold}>{t(TEXT.hold)}</span>
            <kbd>Esc</kbd>
        </button>
    );
}

export function AdultMenu({
    current,
    space,
    sleeping,
    back,
    restart,
    choose,
    home,
}: TActions & { current: string; space: boolean; sleeping: boolean }) {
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
            className={'armor-dialog ' + styles.dialog}
            aria-labelledby="adult-title"
            onCancel={back}
        >
            <ArmorWindow
                header={
                    <header className={styles.heading}>
                        <PlayFlower />
                        <h2 id="adult-title" className="armor-title">
                            {t(TEXT.parent)}
                        </h2>
                        <LanguageSwitch className={styles.language} />
                    </header>
                }
            >
                <p className={styles.current}>
                    <TinyFriend space={space} />
                    {current}
                    <TinyFriend space={space} right />
                </p>
                <div className={styles.actions}>
                    <ArmorButton variant="primary" onClick={back}>
                        <Icon name={sleeping ? 'close' : 'play'} size={18} />
                        {t(sleeping ? TEXT.close : TEXT.continue)}
                    </ArmorButton>
                    <ArmorButton onClick={restart}>
                        <Icon name="replay" size={18} />
                        {t(TEXT.restart)}
                    </ArmorButton>
                    <ArmorButton onClick={choose}>
                        <Icon name="star" size={18} />
                        {t(TEXT.change)}
                    </ArmorButton>
                    <ArmorButton onClick={home}>
                        <Icon name="arrow-l" size={18} />
                        {t(TEXT.home)}
                    </ArmorButton>
                </div>
                <small className={styles.note}>
                    <Icon name="clock" size={16} />
                    {t(sleeping ? TEXT.asleep : TEXT.timer)}
                </small>
            </ArmorWindow>
        </dialog>
    );
}
