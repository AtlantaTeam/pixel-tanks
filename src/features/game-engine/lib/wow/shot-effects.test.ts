import { describe, expect, it, vi } from 'vitest';
import type { Tank } from '../tank';
import type { Bullet } from '../bullet';
import { ShotEffects, Wake } from './shot-effects';
import { makeBlastArt } from './blast-art';

vi.mock('./blast-art', () => ({
    makeBlastArt: () => ({ fire: new Array(10), smoke: new Array(3), charges: { burst: {} } }),
}));

describe('След снаряда', () => {
    it('отбрасывает дубли при повторной отрисовке и ограничивает память длинного полёта', () => {
        const wake = new Wake();
        wake.add(NaN, 0);
        wake.add(0, 0);
        wake.add(0, 0);
        expect(wake.count).toBe(1);
        for (let i = 1; i < 500; i++) wake.add(i, 120);
        const capacity = wake.count;
        expect(capacity).toBeLessThan(500);
        wake.add(500, 120);
        expect(wake.count).toBe(capacity);
        wake.reset();
        expect(wake.count).toBe(0);
    });

    it('рисует золотые отметки только по пройденному пути даже на большом шаге', () => {
        const wake = new Wake();
        const translate = vi.fn();
        const ctx = {
            save() {},
            restore() {},
            rotate() {},
            drawImage() {},
            fillRect() {},
            translate,
        } as unknown as CanvasRenderingContext2D;
        wake.add(10, 30);
        wake.add(50, 30);
        wake.draw(ctx, makeBlastArt(new Image()), 1, 1, false);
        const positions = translate.mock.calls.map(([x]) => x);
        expect(positions.length).toBeGreaterThan(1);
        for (const x of positions) {
            expect(x).toBeGreaterThanOrEqual(10);
            expect(x).toBeLessThan(50);
        }
        expect(positions[0] - positions[1]).toBeCloseTo(10);

        translate.mockClear();
        wake.resize(2, 0.5);
        wake.draw(ctx, makeBlastArt(new Image()), 1, 1, false);
        for (const [x, y] of translate.mock.calls) {
            expect(x).toBeGreaterThanOrEqual(20);
            expect(x).toBeLessThan(100);
            expect(y).toBe(15);
        }
    });
});

describe('Отклик выстрела', () => {
    const player = Object.freeze({ scale: 1, gunpointAngle: 0 }) as Tank;
    const target = Object.freeze({ scale: 1, gunpointAngle: Math.PI }) as Tank;
    const bullet = Object.freeze({
        x: 135,
        y: 100,
        explosionCenterX: 600,
        explosionCenterY: 250,
        focusIndex: 0,
        spec: { foci: [{ radiusFactor: 1 }] },
        hittedTank: target,
    }) as unknown as Bullet;

    it('отдача только у стрелка, реакция только у цели, затем оба эффекта гаснут', () => {
        const fx = new ShotEffects(42, false, new Image());
        expect(fx.active(0)).toBe(false);
        fx.fire(player, bullet, 0);
        expect(fx.recoil(player, 40)).toBeGreaterThan(0);
        expect(fx.recoil(target, 40)).toBe(0);
        expect(fx.recoil(player, 500)).toBe(0);
        fx.impact(bullet, 650);
        expect(fx.hit(player, 700)).toBe(0);
        expect(fx.hit(target, 700)).toBeGreaterThan(0);
        expect(fx.active(1200)).toBe(true);
        expect(fx.hit(target, 2900)).toBe(0);
        expect(fx.active(2900)).toBe(false);
    });

    it('вспышка освещает ближнюю броню и затухает', () => {
        const fx = new ShotEffects(42, false, new Image());
        const near = { ...target, gunpointX: 620, gunpointY: 246 } as Tank;
        const far = { ...target, gunpointX: 120, gunpointY: 246 } as Tank;
        fx.impact(bullet, 200);
        expect(fx.illumination(near, 240)).toBeGreaterThan(0.6);
        expect(fx.illumination(far, 240)).toBe(0);
        expect(fx.illumination(near, 980)).toBe(0);
    });

    it('промах не вызывает реакцию танка', () => {
        const fx = new ShotEffects(42, false, new Image());
        fx.impact({ ...bullet, hittedTank: undefined } as Bullet, 100);
        expect(fx.hit(target, 105)).toBe(0);
        expect(fx.hit(player, 105)).toBe(0);
    });

    it('при reduced-motion нет отдачи и наклона башни от попадания', () => {
        const fx = new ShotEffects(42, true, new Image());
        fx.fire(player, bullet, 0);
        fx.impact(bullet, 30);
        expect(fx.recoil(player, 40)).toBe(0);
        expect(fx.hit(target, 40)).toBe(0);
        expect(fx.illumination(target, 40)).toBe(0);
    });
});
