import { battleMusic, musicSet } from '@/shared/lib/audio';
import { DEFAULT_WORLD, type TBattleEvent, type TWorld } from '@/shared/model';
import { MAX_HP } from '@/shared/config';
import { pickPrecipPreset } from './precipitation';
import { pickSkyPreset } from './sky-preset';
import { MAX_WIND } from './wind';

/** Здесь только окружение. Ходы, полёт, очаги, урон и паузу публикует GamePlay. */
export function bindBattleMusic(
    seed: number | string,
    wow: boolean,
    weather = true,
    world: TWorld = DEFAULT_WORLD,
) {
    const scene = {
        place: 'battle' as const,
        world,
        classic: !wow,
        sky: pickSkyPreset(seed).id,
        weather: weather ? pickPrecipPreset(seed).id : undefined,
        maxWind: MAX_WIND,
        low: false,
    };
    musicSet.locate(scene);
    return () => musicSet.world.leave();
}

/** У обоих пилотов человеческий прицел. Панорама выстрела остаётся физической,
 * а победный финал есть при любой выигравшей стороне. */
export function duelMusic(event: TBattleEvent) {
    if (event.type === 'turn') {
        musicSet.world.setWind(event.wind);
        return musicSet.event({ type: 'aim' });
    }
    if (event.type === 'aim') return musicSet.event({ type: event.active ? 'aim' : 'cancel' });
    if (event.type === 'damage' && event.hpAfter > 0)
        return musicSet.event({ type: 'health', low: event.hpAfter <= MAX_HP * 0.3 });
    if (event.type === 'end')
        return battleMusic({ type: 'end', outcome: event.winner ? 'victory' : 'draw' });
    return battleMusic(event);
}
