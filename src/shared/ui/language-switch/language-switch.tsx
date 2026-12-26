'use client';

import { clsx } from 'clsx';
import { useI18n } from '@/shared/lib/i18n';
import { patchPlayerSettings } from '@/shared/lib/player-settings';
import { TEXT } from './language-switch.messages';
import styles from './language-switch.module.css';

type TProps = {
    variant?: 'steel' | 'classic' | 'kids';
    floating?: boolean;
    className?: string;
};

/** Одна цель для пальца. Оба кода видны всегда, текущий отмечен цветом и чертой. */
export function LanguageSwitch({ variant = 'steel', floating, className }: TProps) {
    const { locale, t } = useI18n();
    const label = t(TEXT.change);
    const next = locale === 'ru' ? 'en' : 'ru';
    return (
        <button
            type="button"
            className={clsx(styles.key, styles[variant], floating && styles.floating, className)}
            data-language={locale}
            aria-label={label}
            title={label}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => patchPlayerSettings({ locale: next })}
        >
            <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
            >
                <circle cx="10" cy="10" r="8.5" />
                <ellipse cx="10" cy="10" rx="3.6" ry="8.5" />
                <path d="M1.5 10h17" />
            </svg>
            <span aria-hidden="true">
                <b lang="ru">RU</b>
                <b lang="en">EN</b>
            </span>
        </button>
    );
}
