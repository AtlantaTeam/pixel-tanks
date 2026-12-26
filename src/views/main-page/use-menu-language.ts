'use client';

import { useEffect } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import { getPlayerSettings, patchPlayerSettings } from '@/shared/lib/player-settings';
import type { TLocale } from '@/shared/model';

export function useMenuLanguage(language?: TLocale) {
    const i18n = useI18n();
    useEffect(() => {
        if (!language) return;
        const url = new URL(location.href);
        if (url.searchParams.get('lang') !== language) return;
        if (language !== getPlayerSettings().locale) patchPlayerSettings({ locale: language });
        // Ссылка на перевод действует при входе. «Назад» из боя не должно
        // возвращать старый язык из закешированных параметров главной.
        url.searchParams.delete('lang');
        window.history.replaceState(window.history.state, '', url);
    }, [language]);

    return { ...i18n, changeLanguage: (locale: TLocale) => patchPlayerSettings({ locale }) };
}
