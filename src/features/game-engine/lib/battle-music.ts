import { musicSet } from '@/shared/lib/audio';
import { pickPrecipPreset } from './precipitation';
import { pickSkyPreset } from './sky-preset';
import { MAX_WIND } from './wind';

/** Здесь только окружение. Ходы, полёт, очаги, урон и паузу публикует GamePlay. */
export function bindBattleMusic(seed: number | string, wow: boolean, weather = true) {
    musicSet.locate({
        place: 'battle',
        classic: !wow,
        sky: pickSkyPreset(seed).id,
        weather: weather ? pickPrecipPreset(seed).id : undefined,
        maxWind: MAX_WIND,
        low: false,
    });
    return () => musicSet.world.leave();
}
