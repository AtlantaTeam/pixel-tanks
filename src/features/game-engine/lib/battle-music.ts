import { musicSet, type TMusicEventSink } from '@/shared/lib/audio';
import { deriveOutcome, useGameStore } from '../model/game.store';
import { Bullet } from './bullet';
import type { GamePlay } from './game-play';
import type { Ground } from './ground';
import type { Tank } from './tank';
import { pickPrecipPreset } from './precipitation';
import { MAX_WIND } from './wind';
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
        weather: pickPrecipPreset(seed).id,
        maxWind: MAX_WIND,
        low: false,
    });
    const off =
        send &&
        useGameStore.subscribe((state, before) => {
            if (state.wind !== before.wind) send({ type: 'wind', wind: state.wind });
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
    return () => {
        off?.();
        musicSet.world.leave();
    };
}

function slope(tank: Tank) {
    const m = tank.currentTransformer;
    return m && m.a ? m.b / m.a : 0;
}

export function scoreMove(tank: Tank, delta: number, send?: TMusicEventSink) {
    send?.({ type: 'move', delta, slope: slope(tank) });
}

export function scoreSlopes(game: GamePlay) {
    const send = game.callbacks.onBattleEvent;
    if (!send || !game.leftTank || !game.rightTank) return;
    const left = slope(game.leftTank),
        right = slope(game.rightTank);
    const player = Math.abs(left) >= Math.abs(right);
    send({ type: 'settle', slope: player ? left : right, pan: player ? -0.5 : 0.5 });
}

/** Только оценка длительности. Копия проходит штатные шаги и рикошеты,
 * не рисует взрыв, не расходует оружие и не меняет ни танки, ни землю.
 * Реальная детонация завершает звук, в том числе при просадке FPS. */
export function scoreShot(game: GamePlay, shooter: Tank, ground: Ground) {
    if (!game.bullet || !game.ctx || (!musicSet.hasLayers() && !musicSet.world.active)) return;
    const send = game.callbacks.onBattleEvent;
    if (!send) return;
    const { innerWidth, innerHeight, targetTank, spec } = game.bullet;
    const probe = new Bullet(innerWidth, innerHeight, ground, shooter, targetTank, game.wind, spec);
    let ticks = 0;
    do {
        probe.move();
        ticks++;
    } while (ticks < 1200 && !probe.isHit(game.ctx));
    send({
        type: 'shot',
        weapon: spec.kind,
        flightMs: (ticks * 1000) / 60,
        x: game.bullet.x,
        width: innerWidth,
    });
}

export function scoreImpact(bullet: Bullet, send?: TMusicEventSink) {
    send?.({
        type: 'explosion',
        weapon: bullet.spec.kind,
        focus: bullet.focusIndex,
        x: bullet.explosionCenterX,
        width: bullet.innerWidth,
    });
}
