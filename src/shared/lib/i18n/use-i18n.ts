'use client';

import { useSyncExternalStore } from 'react';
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
        navigator.languages.length ? navigator.languages : [navigator.language],
    );
}

// До гидратации используем тот же язык, что и у серверного html.
const serverLocale = (): TLocale => 'ru';

export function useI18n() {
    const choice = usePlayerSettings((settings) => settings.locale);
    const browser = useSyncExternalStore(subscribe, browserLocale, serverLocale);
    return getI18n(choice === 'auto' ? browser : choice);
}
