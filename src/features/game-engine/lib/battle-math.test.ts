import { describe, expect, it } from 'vitest';
import { battleAtan2, battleSqrt } from './battle-math';
import { launchDirection } from './battle-shot';

describe('геометрия правил v2', () => {
    it('держит направление ствола с точностью лучше пикселя на всей окружности', () => {
        let maxError = 0;
        for (let i = -720; i <= 720; i++) {
            const angle = (i * Math.PI) / 180;
            const { cos: x, sin: y } = launchDirection(angle);
            const recovered = battleAtan2(y, x);
            maxError = Math.max(
                maxError,
                Math.abs(x - Math.cos(angle)),
                Math.abs(y - Math.sin(angle)),
                Math.abs(Math.sin(recovered) - y),
                Math.abs(Math.cos(recovered) - x),
            );
        }
        expect(maxError).toBeLessThan(2e-15);
    });

    it('обрабатывает оси, нулевой вектор и знак нуля слева', () => {
        expect(battleAtan2(0, 0)).toBe(0);
        expect(battleAtan2(0, -1)).toBe(Math.PI);
        expect(battleAtan2(-0, -1)).toBe(-Math.PI);
        expect(battleAtan2(1, 0)).toBe(Math.PI / 2);
        expect(battleAtan2(-1, 0)).toBe(-Math.PI / 2);
        expect(launchDirection(0).cos).toBe(1);
        expect(launchDirection(0).sin).toBe(0);
    });

    it('сохраняет целые границы кратеров даже рядом с квадратами', () => {
        for (let i = 1; i < 2048; i++) {
            const square = i * i;
            expect(battleSqrt(square)).toBe(i);
            expect(Math.floor(battleSqrt(square - 1))).toBe(i - 1);
        }
        expect(battleSqrt(0.0625)).toBe(0.25);
        expect(battleSqrt(-1)).toBeNaN();
        expect(battleSqrt(NaN)).toBeNaN();
    });
});
