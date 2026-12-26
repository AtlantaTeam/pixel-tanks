import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { battleMusic, bindMusicSettings, getAudioEngine, musicSet } from '@/shared/lib/audio';
import {
    getPlayerSettings,
    patchPlayerSettings,
    subscribePlayerSettings,
} from '@/shared/lib/player-settings';
import { useBattleAudio } from './use-battle-audio';

afterEach(() => {
    vi.restoreAllMocks();
    patchPlayerSettings({ soundOn: true, musicOn: true });
    musicSet.panel.setState(musicSet.panel.getInitialState(), true);
});

it('пауза и продолжение сохраняют выбор пульта и ручное отключение звука без повторного запуска трека', () => {
    const unbind = bindMusicSettings({
        getPlayerSettings,
        patchPlayerSettings,
        subscribePlayerSettings,
    });
    const audio = getAudioEngine();
    const legacy = vi.spyOn(audio, 'playMusic');
    const locate = vi.spyOn(musicSet, 'locate');
    const { rerender, unmount } = renderHook(() => useBattleAudio('42', true));
    try {
        act(() => battleMusic({ type: 'pause', paused: true }));
        expect(musicSet.panel.getState().paused).toBe(true);
        act(() => {
            patchPlayerSettings({ soundOn: false });
            musicSet.configure({ musicOn: false });
        });
        expect(getPlayerSettings().musicOn).toBe(false);
        act(() => battleMusic({ type: 'pause', paused: false }));
        rerender();
        expect(musicSet.panel.getState().paused).toBe(false);
        expect(audio.isMuted()).toBe(true);
        expect(locate).toHaveBeenCalledOnce();
        expect(legacy).not.toHaveBeenCalled();
        act(() => patchPlayerSettings({ soundOn: true }));
        expect(audio.isMuted()).toBe(false);
    } finally {
        unmount();
        unbind();
    }
});
