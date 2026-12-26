'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { musicSet } from './music-set';
import type { TMusicSettingsPort } from './music-settings';
import { getAudioEngine } from './audio-engine';

const MUTE_STORAGE_KEY = 'audio-mute';
const listeners = new Set<() => void>();

let port: TMusicSettingsPort | undefined;

export function bindMusicSettings(settings: TMusicSettingsPort) {
    port = settings;
    const sync = () => {
        getAudioEngine().setMuted(!settings.getPlayerSettings().soundOn);
        for (const listener of listeners) listener();
    };
    const stop = musicSet.bindSettings(settings);
    const off = settings.subscribePlayerSettings(sync);
    sync();
    return () => {
        stop();
        off();
        port = undefined;
    };
}

let fallback: boolean | undefined;
function readMuted(): boolean {
    if (port) return !port.getPlayerSettings().soundOn;
    if (fallback !== undefined) return fallback;
    try {
        return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

// Сервер не знает mute-состояние клиента — до гидратации считаем звук включённым.
function readServerMuted(): boolean {
    return false;
}

function subscribe(onStoreChange: () => void): () => void {
    listeners.add(onStoreChange);
    // Событие 'storage' прилетает только из других вкладок — подхватываем их mute,
    // чтобы состояние не разъезжалось между открытыми вкладками игры.
    const onStorage = (e: StorageEvent) => {
        if (e.key === MUTE_STORAGE_KEY) onStoreChange();
    };
    window.addEventListener('storage', onStorage);
    return () => {
        listeners.delete(onStoreChange);
        window.removeEventListener('storage', onStorage);
    };
}

function writeMuted(muted: boolean): void {
    if (port) return port.patchPlayerSettings({ soundOn: !muted });
    try {
        localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
        fallback = undefined;
    } catch {
        fallback = muted;
    }
    for (const listener of listeners) listener();
}

export function useMuteState() {
    const isMuted = useSyncExternalStore(subscribe, readMuted, readServerMuted);

    // Синхронизация внешней системы (движок) с прочитанным React-состоянием —
    // разрешённый паттерн эффекта, в отличие от setState внутри эффекта.
    useEffect(() => {
        getAudioEngine().setMuted(isMuted);
    }, [isMuted]);

    const setMuted = (muted: boolean) => {
        writeMuted(muted);
    };

    const toggle = () => {
        setMuted(!isMuted);
    };

    return {
        isMuted,
        setMuted,
        toggle,
    };
}
