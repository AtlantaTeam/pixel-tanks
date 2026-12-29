import { afterEach, describe, expect, it, vi } from 'vitest';
import { KidsScene } from './kids-scene';

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('Конец сеанса', () => {
    it('зарезервированное время идёт и без отрисовки фоновой вкладки', () => {
        vi.useFakeTimers();
        let frame: FrameRequestCallback = () => {};
        vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
            frame = fn;
            return 15;
        });
        const onSleep = vi.fn(),
            onSettled = vi.fn();
        const scene = new KidsScene(document.createElement('canvas'), onSleep, onSettled);
        scene.start(5, 'off');
        vi.advanceTimersByTime(5 * 60_000 - 1);
        expect(onSleep).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onSleep).toHaveBeenCalledOnce();
        expect(onSettled).not.toHaveBeenCalled();
        vi.advanceTimersByTime(6000);
        frame(0);
        expect(onSettled).toHaveBeenCalledOnce();
        expect(onSleep).toHaveBeenCalledOnce();
        scene.destroy();
    });
    it('перезапуск сбрасывает старый таймер, оба пальца и сон. Новое время считается от запуска', () => {
        vi.useFakeTimers();
        vi.stubGlobal('requestAnimationFrame', () => 1);
        const sleep = vi.fn();
        const scene = new KidsScene(document.createElement('canvas'), sleep, vi.fn());
        scene.start(5, 'off', 2);
        const first = scene.together!;
        first.press(2, 20, 110, 390, 844, Date.now());
        vi.advanceTimersByTime(299_990);
        scene.reset();
        expect(first.players[0].finger).toBeUndefined();
        expect(scene.together).toBeUndefined();
        scene.start(10, 'off', 1);
        vi.advanceTimersByTime(599_999);
        expect(sleep).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(sleep).toHaveBeenCalledOnce();
        scene.reset();
        scene.start(5, 'off', 2);
        expect(scene.together).not.toBe(first);
        expect(scene.together?.players[0].firedAt).toBe(-Infinity);
        vi.advanceTimersByTime(300_000);
        expect(sleep).toHaveBeenCalledTimes(2);
        scene.destroy();
    });
    it('не сообщает о завершении после выхода взрослого', () => {
        vi.useFakeTimers();
        const sleep = vi.fn();
        const scene = new KidsScene(document.createElement('canvas'), sleep, vi.fn());
        scene.start(15, 'off');
        scene.destroy();
        vi.advanceTimersByTime(18 * 60_000);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(sleep).not.toHaveBeenCalled();
    });
});
