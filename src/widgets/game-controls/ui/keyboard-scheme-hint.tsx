'use client';
import { useI18n } from '@/shared/lib/i18n';
import { CONTROL_TEXT as TEXT } from './controls.messages';

import { clsx } from 'clsx';

type TKeyboardSchemeHintProps = {
    className?: string;
};

/**
 * Клавиатурная подсказка нижней полосы (handoff «Клавиатурная подсказка»): реальная
 * схема ввода (`resolveKeyboardIntent`), не приблизительное описание. Видима только на
 * десктопе/широком — гейт `pointer:fine`+`hover:hover` держит её невидимой на
 * тач-устройствах (там кнопка ОГОНЬ/манёвр под пальцем, а не под клавиатурой), CSS
 * решает сам, без JS-детекта устройства (не гадаем по ширине вьюпорта).
 */
export function KeyboardSchemeHint({ className }: TKeyboardSchemeHintProps = {}) {
    const { t } = useI18n();
    return (
        <div
            className={clsx(
                'hidden items-center gap-3.5 font-ui text-[10px] text-text-dim [@media(hover:hover)_and_(pointer:fine)]:flex',
                className,
            )}
        >
            <span>{t(TEXT.angleKeys)}</span>
            <span>{t(TEXT.powerKeys)}</span>
            <span>{t(TEXT.moveKeys)}</span>
            <span>{t(TEXT.fireKeys)}</span>
            <span>{t(TEXT.cancelKeys)}</span>
        </div>
    );
}
