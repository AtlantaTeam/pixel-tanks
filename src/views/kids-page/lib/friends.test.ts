import { describe, expect, it, vi } from 'vitest';
import { KidsGame } from '../model/kids-game';
import { paintFriend } from './friends';

describe('Сон танчиков', () => {
    it.each([false, true])('опускает ствол и закрывает глаза у персонажа справа=%s', (enemy) => {
        const game = new KidsGame();
        const rotate = vi.fn();
        const ellipse = vi.fn();
        const images = { hull: new Image(), barrel: new Image(), wheel: new Image() };
        const ctx = {
            drawImage() {},
            save() {},
            restore() {},
            beginPath() {},
            fill() {},
            moveTo() {},
            quadraticCurveTo() {},
            stroke() {},
            translate() {},
            scale() {},
            rotate,
            ellipse,
        } as unknown as CanvasRenderingContext2D;
        paintFriend(ctx, images, game, enemy, 12000, 390, 844, 85, 0, true);
        const awake = ellipse.mock.calls.length;
        expect(rotate.mock.calls.at(-1)?.[0]).toBeLessThan(0);
        ellipse.mockClear();
        paintFriend(ctx, images, game, enemy, 15000, 390, 844, 85, 1, true);
        expect(ellipse.mock.calls.length).toBeLessThan(awake);
        expect(rotate.mock.calls.at(-1)?.[0]).toBeGreaterThan(0);
    });
});
