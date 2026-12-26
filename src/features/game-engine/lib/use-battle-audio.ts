'use client';

import { useEffect } from 'react';
import { getAudioEngine } from '@/shared/lib/audio';
import { getPlayerSettings, usePlayerSettings } from '@/shared/lib/player-settings';

/** Временная привязка текущего AudioEngine. В общей сборке событие pause получает пульт music. */
export function useBattleAudio(paused: boolean) {
    const soundOn = usePlayerSettings((settings) => settings.soundOn);
    const musicOn = usePlayerSettings((settings) => settings.musicOn);
    useEffect(() => {
        const audio = getAudioEngine();
        audio.setMuted(paused || !soundOn);
        if (paused || !musicOn) audio.stopMusic();
        else void audio.playMusic('battle');
    }, [paused, soundOn, musicOn]);

    useEffect(
        () => () => {
            getAudioEngine().setMuted(!getPlayerSettings().soundOn);
        },
        [],
    );
}
