'use client';

import { useEffect } from 'react';
import { APP_NAME } from '@/shared/config';
import { useI18n } from '@/shared/lib/i18n';
import { getPlayerSettings, patchPlayerSettings } from '@/shared/lib/player-settings';
import type { TLocale } from '@/shared/model';
import { TEXT } from './menu.messages';

export function useMenuLanguage(language?: TLocale) {
    const i18n = useI18n();
    useEffect(() => {
        if (language && language !== getPlayerSettings().locale)
            patchPlayerSettings({ locale: language });
    }, [language]);
    useEffect(() => {
        document.title = APP_NAME + ' — ' + i18n.t(TEXT.title);
    }, [i18n]);
    function changeLanguage(locale: TLocale) {
        patchPlayerSettings({ locale });
        const url = new URL(location.href);
        url.searchParams.set('lang', locale);
        window.history.replaceState(window.history.state, '', url);
    }
    return { ...i18n, changeLanguage };
}
