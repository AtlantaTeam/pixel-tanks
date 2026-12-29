import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeBlastArt } from './blast-art';

afterEach(() => vi.restoreAllMocks());

describe('Атлас взрыва', () => {
    it('у первого кадра яркое ядро и прозрачные углы, к концу огонь распадается', () => {
        const drawings = new Map<HTMLCanvasElement, Map<string, string>>();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
            this: HTMLCanvasElement,
        ) {
            const dots = new Map<string, string>();
            drawings.set(this, dots);
            const context = {
                canvas: this,
                fillStyle: '',
                fillRect(x: number, y: number) {
                    dots.set(x + ',' + y, this.fillStyle);
                },
                createRadialGradient: () => ({ addColorStop() {} }),
            };
            return context as unknown as CanvasRenderingContext2D;
        });
        const { fire, smoke } = makeBlastArt(new Image());
        const hot = drawings.get(fire[0])!;
        const cold = drawings.get(fire[fire.length - 1])!;
        expect(['#ffffff', '#fffec4', '#fff589']).toContain(hot.get('48,52'));
        expect(hot.has('0,0')).toBe(false);
        expect(cold.size).toBeLessThan(hot.size / 2);
        for (const puff of smoke) expect(drawings.get(puff)!.size).toBeGreaterThan(100);
    });
});
