import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { patchPlayerSettings, PLAYER_SETTINGS_KEY } from '@/shared/lib/player-settings';
import { useI18n } from './use-i18n';

afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(PLAYER_SETTINGS_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: PLAYER_SETTINGS_KEY }));
});

it('реагирует на язык браузера до ручного выбора и после возврата к автоопределению', () => {
    const languages = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    const { result, unmount } = renderHook(() => useI18n());
    expect(result.current.locale).toBe('en');

    languages.mockReturnValue(['ru-RU']);
    act(() => {
        window.dispatchEvent(new Event('languagechange'));
    });
    expect(result.current.locale).toBe('ru');

    act(() => patchPlayerSettings({ locale: 'en' }));
    act(() => {
        window.dispatchEvent(new Event('languagechange'));
    });
    expect(result.current.locale).toBe('en');

    act(() => patchPlayerSettings({ locale: 'auto' }));
    expect(result.current.locale).toBe('ru');
    unmount();
});

it('при серверном рендере не подмешивает выбор из текущей вкладки', () => {
    patchPlayerSettings({ locale: 'en' });
    function Label() {
        return useI18n().t({ ru: 'Огонь', en: 'Fire' });
    }

    expect(renderToString(createElement(Label))).toBe('Огонь');
});
