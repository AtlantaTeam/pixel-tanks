import { describe, expect, it, vi } from 'vitest';
import { WORLD_UNITS, computeWorldScale } from '../world-scale';
import { contactShadow, hullWidth, muzzleExtension } from './tank-art';
import type { Tank } from '../tank';

describe('Габариты машины с обложки', () => {
    it.each([390, 768, 1280, 1920])(
        'центры катков и глаз остаются над целью на ширине %i',
        (width) => {
            const scale = computeWorldScale(width);
            const box = WORLD_UNITS.tankWidth * scale;
            const drawing = hullWidth(box);

            // Основные опорные катки и глаза в пределах 35% от центра корпуса.
            expect(drawing * 0.35).toBeLessThan(box / 2);
            expect(drawing).toBeGreaterThanOrEqual(box);
            expect(WORLD_UNITS.gunpointWidth * scale + muzzleExtension(scale)).toBeGreaterThan(
                drawing / 2,
            );
        },
    );

    it('тень у края сцены не читает отсутствующие столбцы и исчезает в прыжке', () => {
        const tank = { x: -3, y: 90, tankWidth: 30, dy: 0, innerHeight: 100, scale: 0.5 };
        const heights = new Array(32).fill(10);
        const fillRect = vi.fn();
        const ctx = { save() {}, restore() {}, fillRect } as unknown as CanvasRenderingContext2D;
        contactShadow(ctx, tank as Tank, heights);
        expect(fillRect).toHaveBeenCalled();
        for (const [x, y] of fillRect.mock.calls) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(y).toBe(88);
        }
        fillRect.mockClear();
        contactShadow(ctx, { ...tank, y: 30, dy: -4 } as Tank, heights);
        expect(fillRect).not.toHaveBeenCalled();
    });
});
