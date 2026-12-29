import type { TLocale, TPlayerSettings } from '@/shared/model';

/** У каждой строки сразу два перевода. Ключи словаря остаются известны TypeScript. */
export type TMessage = Readonly<Record<TLocale, string>>;
export type TDictionary = Readonly<Record<string, TMessage>>;

export function resolveLocale(
    choice: TPlayerSettings['locale'],
    languages: readonly string[],
): TLocale {
    if (choice !== 'auto') return choice;
    for (const tag of languages) {
        const language = tag.trim().split('-')[0].toLowerCase();
        if (language === 'ru' || language === 'en') return language;
    }
    return 'en';
}

/** Подсказка первому HTML. В куке только явный выбор языка, настройки живут в общем сторе. */
export const LOCALE_COOKIE = 'pt-locale';

export function requestLocale(choice: string | undefined, acceptLanguage: string | null): TLocale {
    if (choice === 'ru' || choice === 'en') return choice;
    const languages = (acceptLanguage ?? '')
        .split(',')
        .map((entry) => {
            const [tag, weight] = entry.trim().split(/\s*;\s*q=/i);
            return { tag, q: weight === undefined ? 1 : Number(weight) };
        })
        .filter(({ q }) => q > 0 && q <= 1)
        .sort((a, b) => b.q - a.q);
    return resolveLocale(
        'auto',
        languages.map(({ tag }) => tag),
    );
}

function createI18n(locale: TLocale) {
    const number = new Intl.NumberFormat(locale).format;
    // У дня боя одна дата для всех часовых поясов, включая просмотр на сервере.
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format;
    const pluralRules = new Intl.PluralRules(locale);

    function t(message: TMessage, values?: Readonly<Record<string, string | number>>): string {
        const text = message[locale];
        if (!values) return text;
        return text.replace(/\{(\w+)\}/g, (token, key: string) => {
            if (!Object.hasOwn(values, key)) return token;
            const value = values[key];
            return typeof value === 'number' ? number(value) : value;
        });
    }

    /** Формы для целых игровых счётчиков, например числа побед и дней серии. */
    function plural(
        count: number,
        forms: {
            ru: { one: string; few: string; many: string };
            en: { one: string; other: string };
        },
    ): string {
        const form = pluralRules.select(count);
        if (locale === 'en') return form === 'one' ? forms.en.one : forms.en.other;
        return form === 'one' ? forms.ru.one : form === 'many' ? forms.ru.many : forms.ru.few;
    }

    return { locale, t, number, date, plural };
}

const FORMATTERS = { ru: createI18n('ru'), en: createI18n('en') };

/** Вне React язык передаётся явно. Глобального переключателя на сервере нет. */
export const getI18n = (locale: TLocale) => FORMATTERS[locale];
