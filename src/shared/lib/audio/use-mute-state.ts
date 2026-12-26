'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { musicSet } from './music-set';
import type { TMusicSettingsPort } from './music-settings';
import { getAudioEngine } from './audio-engine';
import { DEFAULT_SETTINGS } from './music';

const MUTE_STORAGE_KEY = 'audio-mute';
const listeners = new Set<() => void>();

let port: TMusicSettingsPort | undefined;

function silent(settings: TMusicSettingsPort) {
    const { soundOn, volume, musicOn, fxOn } = settings.getPlayerSettings();
    return !soundOn || !volume || (!musicOn && !fxOn);
}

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
    if (port) return silent(port);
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
    if (port) {
        const { volume, musicOn, fxOn } = port.getPlayerSettings();
        return port.patchPlayerSettings({
            soundOn: !muted,
            ...(!muted && !volume && { volume: DEFAULT_SETTINGS.volume }),
            ...(!muted && !musicOn && !fxOn && { musicOn: true, fxOn: true }),
        });
    }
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
        // Профиль уже синхронизирован в bindMusicSettings. У автономного
        // пульта есть только общий выключатель из localStorage.
        if (!port) getAudioEngine().setMuted(isMuted);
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

/** До первого жеста нет звука даже при положительной громкости профиля. */
export function useSoundButton() {
    const { isMuted, setMuted } = useMuteState();
    const connected = useSyncExternalStore(
        musicSet.panel.subscribe,
        () => {
            const { connected, scene } = musicSet.panel.getState();
            return connected || scene.classic;
        },
        () => false,
    );
    const enabled = connected && !isMuted;
    function press() {
        if (isMuted || enabled) setMuted(enabled);
        if (!enabled) void getAudioEngine().resume();
    }
    return { enabled, press };
}
