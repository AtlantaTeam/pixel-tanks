'use client';

import { useEffect } from 'react';
import { bindBattleMusic } from './battle-music';

/** Пауза не пересоздаёт транспорт. Одна привязка на весь бой или просмотр. */
export function useBattleAudio(seed: string | number, wow = false, weather = true) {
    useEffect(() => bindBattleMusic(seed, wow, weather), [seed, wow, weather]);
}
