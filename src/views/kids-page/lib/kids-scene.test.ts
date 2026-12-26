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
