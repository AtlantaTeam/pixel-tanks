'use client';

import { useEffect } from 'react';
import type { TScene } from '@/shared/lib/audio';
import { bindBattleMusic } from './battle-music';

/** Пауза не пересоздаёт транспорт. Одна привязка на весь бой или просмотр. */
export function useBattleAudio(
    seed: string | number,
    wow = false,
    weather = true,
    world?: TScene['world'],
) {
    useEffect(() => bindBattleMusic(seed, wow, weather, world), [seed, wow, weather, world]);
}
