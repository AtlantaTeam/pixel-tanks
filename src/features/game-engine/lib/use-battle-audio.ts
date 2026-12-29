'use client';

import { useEffect } from 'react';
import { bindBattleMusic } from './battle-music';
import type { TWorld } from '@/shared/model';

/** Пауза не пересоздаёт транспорт. Одна привязка на весь бой или просмотр. */
export function useBattleAudio(seed: string | number, wow = false, weather = true, world?: TWorld) {
    useEffect(() => bindBattleMusic(seed, wow, weather, world), [seed, wow, weather, world]);
}
