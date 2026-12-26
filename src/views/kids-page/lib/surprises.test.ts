import { describe, expect, it, vi } from 'vitest';
import { KidsGame, SURPRISES } from '../model/kids-game';
import { paintShot, paintTap } from './surprises';

function drawing() {
    const ellipse = vi.fn();
    const ctx = {
        beginPath() {},
        closePath() {},
        translate() {},
        rotate() {},
        scale() {},
        save() {},
        restore() {},
        fill() {},
        stroke() {},
        lineTo() {},
        moveTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        ellipse,
    } as unknown as CanvasRenderingContext2D;
    return { ctx, ellipse };
}

describe('Касания и сюрпризы', () => {
    it('у пальца сразу есть отклик, до приземления шарика', () => {
        const game = new KidsGame();
        game.start(5, 0);
        const shot = game.fire(100, 300, 390, 844, 5)!;
        const { ctx, ellipse } = drawing();
        paintTap(ctx, shot, 5, 390, 844, 80, false);
        expect(ellipse).toHaveBeenCalled();
        ellipse.mockClear();
        paintTap(ctx, shot, 1200, 390, 844, 80, false);
        expect(ellipse).not.toHaveBeenCalled();
    });
    it.each(SURPRISES)('рисует %s у края, затем освобождает экран', (surprise) => {
        const game = new KidsGame();
        game.start(5, 0);
        const shot = { ...game.fire(0, 0, 390, 844, 5)!, surprise };
        const { ctx, ellipse } = drawing();
        paintShot(ctx, shot, 1020, 390, 844, 80, false, 1);
        expect(ellipse).toHaveBeenCalled();
        for (const call of ellipse.mock.calls) expect(call.every(Number.isFinite)).toBe(true);
        ellipse.mockClear();
        paintShot(ctx, shot, 6000, 390, 844, 80, false, 1);
        expect(ellipse).not.toHaveBeenCalled();
    });
});
