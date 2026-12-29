'use client';

import { createStore, useStore } from 'zustand';
import type { TPlayerSettings, TPlayerSettingsPatch } from '@/shared/model';
import {
    DEFAULT_PLAYER_SETTINGS,
    PLAYER_SETTINGS_KEY,
    PLAYER_SETTINGS_SCHEMA,
    readPlayerSettings,
} from './player-settings';

const store = createStore<TPlayerSettings>(() => DEFAULT_PLAYER_SETTINGS);

function restore() {
    try {
        store.setState(readPlayerSettings(window.localStorage), true);
    } catch {
        // Сам геттер localStorage может бросить исключение в приватном режиме.
    }
}

// Начальный снимок Zustand для SSR остаётся прежним при любом выборе в браузере.
if (typeof window !== 'undefined') {
    restore();
    window.addEventListener('storage', (event) => {
        if (event.key === PLAYER_SETTINGS_KEY || event.key === null) restore();
    });
}

export const getPlayerSettings = store.getState;
export const subscribePlayerSettings = store.subscribe;

export function usePlayerSettings<T>(select: (settings: TPlayerSettings) => T): T {
    return useStore(store, select);
}

export function patchPlayerSettings(patch: TPlayerSettingsPatch): void {
    if (typeof window === 'undefined') return;
    const next = PLAYER_SETTINGS_SCHEMA.parse({ ...store.getState(), ...patch });
    store.setState(next, true);
    try {
        window.localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify(next));
    } catch {
        // При запрете записи выбор всё равно действует до закрытия страницы.
    }
}
