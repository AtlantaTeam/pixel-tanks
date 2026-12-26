import { musicSet, type TMusicEventSink } from '@/shared/lib/audio';
import { deriveOutcome, useGameStore } from '../model/game.store';
import { Bullet } from './bullet';
import type { GamePlay } from './game-play';
import type { Ground } from './ground';
import type { Tank } from './tank';
import { pickSkyPreset } from './sky-preset';

/** Единственный читатель стора для музыки. Отписывается вместе с текущим боем. */
export function bindBattleMusic(
    seed: number | string,
    wow: boolean | undefined,
    send?: TMusicEventSink,
) {
    musicSet.locate({
        place: 'battle',
        classic: !wow,
        sky: pickSkyPreset(seed).id,
        low: false,
    });
    if (!send) return;
    return useGameStore.subscribe((state, before) => {
        if (state.finalHp && !before.finalHp) {
            send({
                type: 'end',
                outcome: deriveOutcome(state.finalHp.player, state.finalHp.enemy),
            });
            return;
        }
        if (state.hp.player !== before.hp.player) {
            send({ type: 'damage', target: 'player', hpAfter: state.hp.player });
        }
        if (state.turn !== before.turn) {
            send({ type: 'turn', side: state.turn });
        } else if (
            state.turn === 'player' &&
            state.phase === 'aiming' &&
            (state.angle !== before.angle || state.power !== before.power)
        ) {
            send({ type: 'aim', side: 'player', active: true });
        }
    });
}

/** Только оценка длительности. Копия проходит штатные шаги и рикошеты,
 * не рисует взрыв, не расходует оружие и не меняет ни танки, ни землю.
 * Реальная детонация завершает звук, в том числе при просадке FPS. */
export function scoreShot(game: GamePlay, shooter: Tank, ground: Ground) {
    if (!game.bullet || !game.ctx || !musicSet.hasLayers()) return;
    const send = game.callbacks.onBattleEvent;
    if (!send) return;
    const { innerWidth, innerHeight, targetTank, spec } = game.bullet;
    const probe = new Bullet(innerWidth, innerHeight, ground, shooter, targetTank, game.wind, spec);
    let ticks = 0;
    do {
        probe.move();
        ticks++;
    } while (ticks < 1200 && !probe.isHit(game.ctx));
    send({ type: 'shot', flightMs: (ticks * 1000) / 60 });
}

export function scoreImpact({ spec, focusIndex }: Bullet, send?: TMusicEventSink) {
    send?.({ type: 'explosion', weapon: spec.kind, focus: focusIndex });
}
