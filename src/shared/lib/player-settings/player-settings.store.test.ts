import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PLAYER_SETTINGS_KEY, readPlayerSettings } from './player-settings';
import { getPlayerSettings, patchPlayerSettings, usePlayerSettings } from './player-settings.store';

afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
});

it('помнит язык при повторном чтении и не затирает музыку при выключении звука', () => {
    patchPlayerSettings({ locale: 'en', choice: 'night' });
    patchPlayerSettings({ soundOn: false });

    expect(localStorage.length).toBe(1);
    expect(readPlayerSettings(localStorage)).toEqual(getPlayerSettings());
    expect(getPlayerSettings()).toMatchObject({
        locale: 'en',
        soundOn: false,
        musicOn: true,
        choice: 'night',
    });
});

it('получает выбор из соседней вкладки без обратной записи', () => {
    const { result, unmount } = renderHook(() => usePlayerSettings((s) => s.locale));
    const next = JSON.stringify({ ...getPlayerSettings(), locale: 'en' });
    localStorage.setItem(PLAYER_SETTINGS_KEY, next);
    const write = vi.spyOn(localStorage, 'setItem');

    act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: PLAYER_SETTINGS_KEY }));
    });

    expect(result.current).toBe('en');
    expect(write).not.toHaveBeenCalled();
    unmount();
});

it('применяет выбор в памяти и при запрете записи', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new Error('Нет места');
    });
    patchPlayerSettings({ locale: 'en' });

    expect(getPlayerSettings().locale).toBe('en');
    expect(localStorage.getItem(PLAYER_SETTINGS_KEY)).toBeNull();
});
