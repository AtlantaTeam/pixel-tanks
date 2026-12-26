import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getAudioEngine } from '@/shared/lib/audio';
import { patchPlayerSettings } from '@/shared/lib/player-settings';
import { useBattleAudio } from './use-battle-audio';

afterEach(() => {
    vi.restoreAllMocks();
    patchPlayerSettings({ soundOn: true, musicOn: true });
});

it('пауза останавливает музыку и глушит весь выход, продолжение уважает ручное отключение', () => {
    const audio = getAudioEngine();
    const music = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    const stop = vi.spyOn(audio, 'stopMusic');
    const { rerender, unmount } = renderHook((paused: boolean) => useBattleAudio(paused), {
        initialProps: false,
    });
    expect(music).toHaveBeenCalledWith('battle');
    rerender(true);
    expect(stop).toHaveBeenCalled();
    expect(audio.isMuted()).toBe(true);
    act(() => patchPlayerSettings({ soundOn: false, musicOn: false }));
    rerender(false);
    expect(audio.isMuted()).toBe(true);
    expect(music).toHaveBeenCalledTimes(1);
    act(() => patchPlayerSettings({ soundOn: true }));
    expect(audio.isMuted()).toBe(false);
    unmount();
});
