import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeSky } from './sky-layer';

afterEach(() => vi.restoreAllMocks());

function render(seed: string) {
    const colors: string[] = [];
    const discs: number[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
        this: HTMLCanvasElement,
    ) {
        const gradient = { addColorStop: (_: number, color: string) => colors.push(color) };
        return {
            canvas: this,
            fillRect() {},
            drawImage: (image: HTMLCanvasElement) => {
                if (image.width === 48 && image.height === 48) discs.push(1);
            },
            createLinearGradient: () => gradient,
            createRadialGradient: () => gradient,
        } as unknown as CanvasRenderingContext2D;
    });
    const sky = makeSky(new Image(), seed, 390, 844, { top: 168, height: 522 });
    return { colors, discs: discs.length, width: sky.width, height: sky.height };
}

describe('Небо обложки', () => {
    it('на том же сиде сохраняет палитру и закрывает края при смещении камеры', () => {
        const sky = render('42');
        expect(render('42')).toEqual(sky);
        expect(sky.width).toBeGreaterThanOrEqual(390 + 28);
        expect(sky.height).toBeGreaterThanOrEqual(844 + 28);
        expect(sky.discs).toBe(0);
    });

    it('закат и ночь используют свои цвета и светила', () => {
        const sunset = render('5');
        const night = render('3');
        expect(night.colors).not.toEqual(sunset.colors);
        expect(night.discs).toBe(1);
        expect(sunset.discs).toBe(1);
    });
});
