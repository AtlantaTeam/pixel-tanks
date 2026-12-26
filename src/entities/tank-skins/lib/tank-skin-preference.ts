'use client';

import {
    getPlayerSettings,
    patchPlayerSettings,
    PLAYER_SETTINGS_KEY,
    usePlayerSettings,
} from '@/shared/lib/player-settings';
import { isTankSkinId } from '../tank-skins.data';
import type { TTankSkinId } from '../t-tank-skin';

/** До первой общей записи возможен выбор из вкладки с прежней версией. */
export function getStoredTankSkinId(): TTankSkinId {
    try {
        if (typeof window !== 'undefined' && !window.localStorage.getItem(PLAYER_SETTINGS_KEY)) {
            const id = window.localStorage.getItem('tank-skin');
            if (id && isTankSkinId(id)) return id;
        }
    } catch {
        // При блокировке хранилища остаётся выбор в памяти.
    }
    return getPlayerSettings().tankSkinId;
}

export function useTankSkinPreference() {
    const skinId = usePlayerSettings((settings) => settings.tankSkinId);
    return { skinId, setSkinId: (tankSkinId: TTankSkinId) => patchPlayerSettings({ tankSkinId }) };
}
