'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import type { TLocale } from '@/shared/model';
import { getI18n, resolveLocale } from './i18n';

function subscribe(onChange: () => void) {
    window.addEventListener('languagechange', onChange);
    return () => window.removeEventListener('languagechange', onChange);
}

function browserLocale(): TLocale {
    return resolveLocale(
        'auto',
        navigator.languages?.length
            ? navigator.languages
            : navigator.language
              ? [navigator.language]
              : [],
    );
}

// Один снимок на запрос, общий для серверного HTML и первого рендера в браузере.
export const InitialLocale = createContext<TLocale>('en');

export function useI18n() {
    const initial = useContext(InitialLocale);
    const choice = usePlayerSettings((settings) => settings.locale);
    const browser = useSyncExternalStore(subscribe, browserLocale, () => initial);
    return getI18n(choice === 'auto' ? browser : choice);
}
