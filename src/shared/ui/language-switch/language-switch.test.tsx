import { fireEvent, render, screen } from '@testing-library/react';
import { LocaleProvider } from '@/shared/lib/i18n';
import {
    getPlayerSettings,
    patchPlayerSettings,
    PLAYER_SETTINGS_KEY,
    restorePlayerSettings,
} from '@/shared/lib/player-settings';
import { LanguageSwitch } from './language-switch';

afterEach(() => {
    document.cookie = 'pt-locale=; path=/; max-age=0';
    localStorage.removeItem(PLAYER_SETTINGS_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: PLAYER_SETTINGS_KEY }));
    vi.restoreAllMocks();
});

it('на английском устройстве сохраняет русский для всех экранов, не трогает звук, мир и сложность', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    patchPlayerSettings({ world: 'winter', botLevel: 3, choice: 'acid', soundOn: false });
    const settings = getPlayerSettings();
    const view = render(
        <LocaleProvider locale="en">
            <LanguageSwitch />
        </LocaleProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Switch to Russian/ }));
    expect(
        restorePlayerSettings(JSON.parse(localStorage.getItem(PLAYER_SETTINGS_KEY) ?? 'null')),
    ).toEqual({ ...settings, locale: 'ru' });
    expect(document.documentElement.lang).toBe('ru');
    expect(document.cookie).toContain('pt-locale=ru');
    view.unmount();

    const next = render(
        <LocaleProvider locale="ru">
            <LanguageSwitch variant="kids" />
        </LocaleProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Переключить на английский/ }));
    expect(document.documentElement.lang).toBe('en');
    expect(getPlayerSettings()).toEqual({ ...settings, locale: 'en' });
    next.unmount();
});

it('при запрете записи в браузере меняет язык на время сеанса', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage disabled');
    });
    const view = render(<LanguageSwitch />);
    fireEvent.click(screen.getByRole('button', { name: /Переключить на английский/ }));
    expect(screen.getByRole('button', { name: /Switch to Russian/ })).toBeVisible();
    expect(localStorage.getItem(PLAYER_SETTINGS_KEY)).toBeNull();
    view.unmount();
});
