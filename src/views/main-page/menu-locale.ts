export type TMenuLocale = 'ru' | 'en';

export function menuLocale(choice: string | undefined, languages: string | null): TMenuLocale {
    if (choice === 'ru' || choice === 'en') return choice;
    let locale: TMenuLocale = 'en';
    let highest = 0;
    for (const entry of (languages ?? '').split(',')) {
        const [tag, quality] = entry.trim().toLowerCase().split(';');
        const lang = tag.split('-')[0];
        const q = quality === undefined ? 1 : Number(quality.trim().replace(/^q=/, ''));
        if ((lang === 'ru' || lang === 'en') && q > highest && q <= 1) {
            locale = lang;
            highest = q;
        }
    }
    return locale;
}

// Отказ хранилища во встроенном браузере не мешает сменить язык в текущей вкладке.
export function rememberMenuLocale(locale: TMenuLocale) {
    try {
        document.cookie = `pt-locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
        // Язык также записан в ссылке.
    }
}
