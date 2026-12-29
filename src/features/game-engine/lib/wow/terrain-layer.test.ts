import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeSceneLight } from '../scene-light';
import { resizeScars, TerrainLayer } from './terrain-layer';

afterEach(() => vi.restoreAllMocks());

describe('След воронки', () => {
    it('перекладывает обгоревшие столбцы в соседние точки при увеличении поля', () => {
        const old = Uint16Array.of(0, 4, 0);
        const scaled = resizeScars(old, 5);
        expect([...scaled]).toEqual([0, 4, 4, 0, 0]);
        expect([...old]).toEqual([0, 4, 0]);
    });

    it('не оставляет воронку на новой земле или при пустом поле', () => {
        expect([...resizeScars(new Uint16Array(), 3)]).toEqual([0, 0, 0]);
        expect(resizeScars(Uint16Array.of(8), 0)).toHaveLength(0);
    });

    it('читает высоты, кеширует неподвижный грунт и убирает траву только там, где он осел', () => {
        const rgba = new Uint8ClampedArray(480 * 128 * 4);
        for (let i = 0; i < 480 * 56; i++) {
            rgba[i * 4 + 1] = 200;
            rgba[i * 4 + 3] = 255;
        }
        const putImageData = vi.fn();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
            this: HTMLCanvasElement,
        ) {
            return {
                canvas: this,
                drawImage() {},
                getImageData: () => ({ data: rgba }),
                createImageData: (width: number, height: number) => ({
                    width,
                    height,
                    data: new Uint8ClampedArray(width * height * 4),
                }),
                putImageData,
            } as unknown as CanvasRenderingContext2D;
        });
        const layer = new TerrainLayer(new Image(), computeSceneLight('42'), 0);
        const ground = {
            heights: new Array<number>(40).fill(16),
            fallingFrom: -1,
            fallingTo: -1,
            darkenCraters() {},
        };
        const ctx = document.createElement('canvas').getContext('2d')!;
        layer.draw(ctx, 40, 40, ground);
        layer.draw(ctx, 40, 40, ground);
        expect(putImageData).toHaveBeenCalledTimes(1);

        ground.heights[20] = 10;
        ground.fallingFrom = 19;
        ground.fallingTo = 21;
        layer.draw(ctx, 40, 40, ground);
        const [img, , , left, , width] = putImageData.mock.calls[1];
        const at = (x: number, y: number) => (y * img.width + x + 16) * 4;
        expect(left).toBeGreaterThan(0);
        expect(width).toBeLessThan(40);
        expect(img.data[at(20, 24) + 3]).toBe(0);
        expect(img.data[at(20, 30)]).toBeGreaterThan(img.data[at(20, 30) + 1]);
        expect(img.data[at(19, 24) + 1]).toBeGreaterThan(img.data[at(19, 24)]);
        expect(ground.heights[20]).toBe(10);
    });
});
