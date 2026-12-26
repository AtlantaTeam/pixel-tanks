'use client';

import { useEffect, type ReactNode } from 'react';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import type { TLocale } from '@/shared/model';
import { LOCALE_COOKIE } from './i18n';
import { InitialLocale, useI18n } from './use-i18n';

function DocumentLanguage() {
    const { locale } = useI18n();
    const choice = usePlayerSettings((settings) => settings.locale);
    useEffect(() => {
        document.documentElement.lang = locale;
        try {
            document.cookie =
                choice === 'auto'
                    ? `${LOCALE_COOKIE}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`
                    : `${LOCALE_COOKIE}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax`;
        } catch {
            // Запрет cookie не должен прерывать смену языка.
        }
    }, [locale, choice]);
    return null;
}

export function LocaleProvider({ locale, children }: { locale: TLocale; children: ReactNode }) {
    return (
        <InitialLocale value={locale}>
            <DocumentLanguage />
            {children}
        </InitialLocale>
    );
}
