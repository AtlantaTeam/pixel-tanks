import { describe, expect, it, vi } from 'vitest';
import { stamp } from './pixel-art';

describe('Пиксельные маски', () => {
    it('переносит блики к якорю и оставляет прозрачные промежутки', () => {
        const dots: string[] = [];
        const ctx = {
            fillStyle: '',
            fillRect(x: number, y: number) {
                dots.push([x, y, this.fillStyle].join(','));
            },
        };
        stamp(ctx as unknown as CanvasRenderingContext2D, { a: 'white', b: 'black' }, 4, 8, [
            ' ab',
            'a',
        ]);
        expect(dots).toEqual(['5,8,white', '6,8,black', '4,9,white']);
    });

    it('пустая строка не закрашивает фон', () => {
        const fillRect = vi.fn();
        stamp({ fillRect } as unknown as CanvasRenderingContext2D, {}, 0, 0, ['  ']);
        expect(fillRect).not.toHaveBeenCalled();
    });
});
