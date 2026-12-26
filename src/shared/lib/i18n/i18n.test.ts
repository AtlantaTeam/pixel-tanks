import { describe, expect, expectTypeOf, it } from 'vitest';
import { getI18n, resolveLocale, type TDictionary } from './i18n';

const TEXT = {
    score: { ru: '{name} набирает {points}', en: '{name} scores {points}' },
} satisfies TDictionary;

describe('язык игрока', () => {
    it('в автоматическом режиме берёт первый поддерживаемый язык из списка браузера', () => {
        expect(resolveLocale('auto', ['de-DE', 'EN-GB', 'ru'])).toBe('en');
        expect(resolveLocale('auto', ['ru-KZ', 'en-US'])).toBe('ru');
    });

    it('при неизвестном языке и на сервере выбирает русский', () => {
        expect(resolveLocale('auto', ['english', 'fr-FR'])).toBe('ru');
        expect(resolveLocale('auto', [])).toBe('ru');
    });

    it('учитывает явный выбор раньше языка браузера', () => {
        expect(resolveLocale('en', ['ru-RU'])).toBe('en');
        expect(resolveLocale('ru', ['en'])).toBe('ru');
    });
});

describe('словарь и форматирование', () => {
    it('требует параллельный перевод каждого ключа', () => {
        expectTypeOf<{ fire: { ru: string } }>().not.toMatchTypeOf<TDictionary>();
    });

    it('выводит имя буквально, число форматирует по языку, вызовы независимы', () => {
        const values = { name: '$&{points}', points: 12.5 };
        expect(getI18n('en').t(TEXT.score, values)).toBe('$&{points} scores 12.5');
        expect(getI18n('ru').t(TEXT.score, values)).toBe('$&{points} набирает 12,5');
    });

    it('для одного боя дня показывает ту же дату UTC на двух языках', () => {
        const instant = new Date('2026-12-27T01:00:00+03:00');
        expect(getI18n('en').date(instant)).toBe('Dec 26, 2026');
        expect(getI18n('ru').date(instant)).toMatch(/^26 дек.*2026/);
    });

    it('подбирает формы для счётчика побед', () => {
        const forms = {
            ru: { one: 'победа', few: 'победы', many: 'побед' },
            en: { one: 'win', other: 'wins' },
        };
        expect([1, 2, 11, 21].map((n) => getI18n('ru').plural(n, forms))).toEqual([
            'победа',
            'победы',
            'побед',
            'победа',
        ]);
        expect([1, 2, 21].map((n) => getI18n('en').plural(n, forms))).toEqual([
            'win',
            'wins',
            'wins',
        ]);
    });
});
