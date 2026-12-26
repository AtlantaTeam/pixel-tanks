import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { KidsGame } from '../model/kids-game';
import { TogetherGame } from '../model/together-game';
import { attachKidsControls, HOLD_MS } from './kids-controls';

function contact(type: string, id = 1, x = 19, y = 22, size = 2) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerType: 'touch',
        pointerId: id,
        isPrimary: id === 1,
        button: 0,
        clientX: x,
        clientY: y,
        width: size,
        height: size,
    });
}

describe('Выход для взрослого', () => {
    let el: HTMLCanvasElement;
    let cleanup: () => void;
    const exit = vi.fn();
    const tap = vi.fn();

    beforeEach(() => {
        vi.useFakeTimers();
        el = document.createElement('canvas');
        document.body.append(el);
        cleanup = attachKidsControls(el, tap, exit);
    });
    afterEach(() => {
        cleanup();
        el.remove();
        vi.clearAllMocks();
        vi.useRealTimers();
    });

    it('в углу тоже стреляет и выходит только при непрерывном удержании 3 секунды', () => {
        el.dispatchEvent(contact('pointerdown'));
        expect(tap).toHaveBeenCalledWith(19, 22);
        expect(el.dataset.holding).toBe('true');
        vi.advanceTimersByTime(2999);
        expect(exit).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(exit).toHaveBeenCalledOnce();
        expect(el.dataset.holding).toBeUndefined();
    });

    it.each(['pointerup', 'pointercancel', 'lostpointercapture'])(
        'сбрасывает удержание по %s',
        (type) => {
            el.dispatchEvent(contact('pointerdown'));
            vi.advanceTimersByTime(2800);
            el.dispatchEvent(contact(type));
            vi.advanceTimersByTime(HOLD_MS);
            expect(exit).not.toHaveBeenCalled();
        },
    );

    it('выход отменяется при сдвиге, даже если палец вернули назад', () => {
        el.dispatchEvent(contact('pointerdown'));
        el.dispatchEvent(contact('pointermove', 1, 73, 30));
        el.dispatchEvent(contact('pointermove'));
        vi.advanceTimersByTime(HOLD_MS);
        expect(exit).not.toHaveBeenCalled();
    });

    it('два пальца и ладонь не отправляют в меню', () => {
        el.dispatchEvent(contact('pointerdown'));
        el.dispatchEvent(contact('pointerdown', 2, 76, 45));
        el.dispatchEvent(contact('pointerup', 2));
        vi.advanceTimersByTime(HOLD_MS + 1);
        el.dispatchEvent(contact('pointerup'));
        el.dispatchEvent(contact('pointerdown', 1, 26, 32, 58));
        vi.advanceTimersByTime(HOLD_MS + 1);
        expect(tap).toHaveBeenCalledTimes(3);
        expect(exit).not.toHaveBeenCalled();
    });

    it('всю видимую кнопку можно удерживать, но короткие касания на ней не складываются', () => {
        cleanup();
        const menu = document.createElement('button');
        menu.getBoundingClientRect = () => new DOMRect(8, 8, 185, 44);
        cleanup = attachKidsControls(el, tap, exit, undefined, menu);
        for (let i = 0; i < 5; i++) {
            menu.dispatchEvent(contact('pointerdown', 1, 144, 36));
            vi.advanceTimersByTime(810);
            window.dispatchEvent(contact('pointerup', 1, 144, 36));
        }
        expect(exit).not.toHaveBeenCalled();
        menu.dispatchEvent(contact('pointerdown', 1, 144, 36));
        el.dispatchEvent(contact('pointerdown', 2, 195, 400));
        vi.advanceTimersByTime(HOLD_MS);
        expect(exit).not.toHaveBeenCalled();
        window.dispatchEvent(contact('pointerup', 1));
        window.dispatchEvent(contact('pointerup', 2));
        menu.dispatchEvent(contact('pointerdown', 1, 144, 36));
        vi.advanceTimersByTime(HOLD_MS);
        expect(exit).toHaveBeenCalledOnce();
    });

    it.each(['resize', 'blur'])('на событии %s отменяет таймер', (event) => {
        el.dispatchEvent(contact('pointerdown'));
        window.dispatchEvent(new Event(event));
        vi.advanceTimersByTime(HOLD_MS + 1);
        expect(exit).not.toHaveBeenCalled();
    });

    it('не выходит при долгом касании в другом углу', () => {
        el.dispatchEvent(contact('pointerdown', 1, 337, 24));
        vi.advanceTimersByTime(HOLD_MS + 1);
        expect(tap).toHaveBeenCalledOnce();
        expect(exit).not.toHaveBeenCalled();
    });

    it('снимает слушатели и таймер при закрытии сцены', () => {
        el.dispatchEvent(contact('pointerdown'));
        cleanup();
        vi.advanceTimersByTime(HOLD_MS + 1);
        el.dispatchEvent(contact('pointerdown'));
        expect(exit).not.toHaveBeenCalled();
        expect(tap).toHaveBeenCalledOnce();
    });

    it.each(['wheel', 'contextmenu', 'dblclick', 'gesturestart', 'gesturechange', 'touchmove'])(
        'блокирует %s только внутри игры',
        (name) => {
            const blocked = new Event(name, { cancelable: true });
            el.dispatchEvent(blocked);
            expect(blocked.defaultPrevented).toBe(true);
            cleanup();
            const allowed = new Event(name, { cancelable: true });
            el.dispatchEvent(allowed);
            expect(allowed.defaultPrevented).toBe(false);
        },
    );

    it('держит стороны по номерам пальцев и сбрасывает оба указателя при повороте', () => {
        cleanup();
        const game = new KidsGame();
        game.start(5, Date.now());
        const team = new TogetherGame(game);
        el.getBoundingClientRect = () => new DOMRect(0, 0, 390, 844);
        cleanup = attachKidsControls(
            el,
            (x, y, id) => {
                team.press(id!, x, y, 390, 844, Date.now());
            },
            exit,
            team,
        );
        el.dispatchEvent(contact('pointerdown', 1, 21, 24));
        el.dispatchEvent(contact('pointerdown', 2, 371, 226));
        el.dispatchEvent(contact('pointermove', 1, 351, 281));
        const [left, right] = team.players;
        expect(left.finger).toBe(1);
        expect(right.finger).toBe(2);
        expect(left.lightX).toBeGreaterThan(0.5);
        expect(right.lightX).toBeLessThan(0.5);
        expect(game.shots.filter((s) => !s.landed)).toHaveLength(2);
        window.dispatchEvent(new Event('resize'));
        expect(left.finger).toBeUndefined();
        expect(right.finger).toBeUndefined();
        vi.advanceTimersByTime(HOLD_MS + 1);
        expect(exit).not.toHaveBeenCalled();
    });
});
