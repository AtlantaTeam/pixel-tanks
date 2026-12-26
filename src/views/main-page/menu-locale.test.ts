import { menuLocale } from './menu-locale';

it('явный язык ссылки или профиля важнее языка мессенджера', () => {
    expect(menuLocale('ru', 'en-US,en;q=.9')).toBe('ru');
    expect(menuLocale('en', 'ru-RU')).toBe('en');
});

it('учитывает веса и исключения Accept-Language, при отсутствии перевода использует английский', () => {
    expect(menuLocale(undefined, 'fr-FR, en;q=0.1, ru-RU;q=0.9')).toBe('ru');
    expect(menuLocale('unknown', 'ru;q=0')).toBe('en');
    expect(menuLocale(undefined, null)).toBe('en');
});
