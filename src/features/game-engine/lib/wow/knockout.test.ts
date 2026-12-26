import { afterEach, describe, expect, it, vi } from 'vitest';
import { EWeaponKind } from '@/shared/model';
import type { TShotResult } from '../battle-round';
import { Knockout } from './knockout';

const shot: TShotResult = {
    side: 'player',
    weapon: EWeaponKind.Cluster,
    shot: 5,
    x: 700,
    y: 392,
    targetX: 692,
    targetY: 396,
    dealt: 18,
    self: 0,
    direct: false,
    bounces: 0,
    last: false,
    long: false,
    hp: { player: 45, enemy: 0 },
    offset: 8,
};

const makeLoop = () => ({
    paused: false,
    rafTimerId: undefined as number | undefined,
    callbacks: { onKnockout: vi.fn() },
});

afterEach(() => vi.useRealTimers());

describe('Завершение боя после последнего очага', () => {
    it('вызывает итог ровно один раз, не расходуя оставшееся время на паузе', () => {
        vi.useFakeTimers();
        const loop = makeLoop();
        const scene = new Knockout(false);
        const draw = vi.fn();
        scene.begin(shot, 200);
        expect(scene.extend(loop, 600, draw)).toBe(true);
        loop.paused = true;
        vi.advanceTimersByTime(6000);
        expect(draw).not.toHaveBeenCalled();
        expect(loop.callbacks.onKnockout).not.toHaveBeenCalled();
        loop.paused = false;
        vi.advanceTimersByTime(500);
        expect(draw).toHaveBeenCalled();
        expect(loop.callbacks.onKnockout).not.toHaveBeenCalled();
        vi.advanceTimersByTime(6000);
        expect(loop.callbacks.onKnockout).toHaveBeenCalledTimes(1);
        expect(loop.rafTimerId).toBeUndefined();
    });

    it('при реванше отмена кадра старой игры исключает запоздалый итог', () => {
        vi.useFakeTimers();
        const scene = new Knockout(false);
        const loop = makeLoop();
        scene.begin({ ...shot, hp: { player: 0, enemy: 0 } }, 100);
        expect(scene.extend(loop, 400, vi.fn())).toBe(true);
        vi.advanceTimersByTime(100);
        cancelAnimationFrame(loop.rafTimerId!);
        vi.advanceTimersByTime(5000);
        expect(loop.callbacks.onKnockout).not.toHaveBeenCalled();
    });

    it('не откладывает итог при ограничении движения и при закончившейся анимации', () => {
        const loop = makeLoop();
        const calm = new Knockout(true);
        calm.begin(shot, 100);
        expect(calm.extend(loop, 250, vi.fn())).toBe(false);
        const scene = new Knockout(false);
        scene.begin(shot, 100);
        expect(scene.extend(loop, 9000, vi.fn())).toBe(false);
        expect(loop.rafTimerId).toBeUndefined();
    });

    it('попадание без добивания оставляет управление циклом у игры', () => {
        const loop = makeLoop();
        const scene = new Knockout(false);
        scene.begin({ ...shot, hp: { player: 45, enemy: 1 } }, 100);
        expect(scene.extend(loop, 290, vi.fn())).toBe(false);
        expect(loop.rafTimerId).toBeUndefined();
    });
});
