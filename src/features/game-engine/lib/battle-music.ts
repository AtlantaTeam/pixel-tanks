import { musicSet, type TScene } from '@/shared/lib/audio';
import { pickPrecipPreset } from './precipitation';
import { pickSkyPreset } from './sky-preset';
import { MAX_WIND } from './wind';

/** Здесь только окружение. Ходы, полёт, очаги, урон и паузу публикует GamePlay. */
export function bindBattleMusic(
    seed: number | string,
    wow: boolean,
    weather = true,
    world?: TScene['world'],
) {
    musicSet.locate({
        place: 'battle',
        classic: !wow,
        world,
        sky: pickSkyPreset(seed).id,
        weather: weather ? pickPrecipPreset(seed).id : undefined,
        maxWind: MAX_WIND,
        low: false,
    });
    return () => musicSet.world.leave();
}
