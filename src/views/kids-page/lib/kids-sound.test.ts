import { afterEach, describe, it, expect, vi } from 'vitest';
import { KidsSound } from './kids-sound';

afterEach(() => vi.unstubAllGlobals());

describe('Тихий звук шарика', () => {
    it('мультитач не складывает громкость и не создаёт пачку источников', () => {
        const ramp = vi.fn();
        const stop = vi.fn();
        const close = vi.fn(async () => {});
        const start = vi.fn();
        const param = {
            value: 0,
            setValueAtTime() {},
            linearRampToValueAtTime: ramp,
            exponentialRampToValueAtTime() {},
        };
        const audio = {
            state: 'running',
            currentTime: 0,
            createOscillator: () => ({ connect() {}, start, stop, frequency: param }),
            createGain: () => ({ connect() {}, disconnect() {}, gain: param }),
            resume: async () => {},
            close,
        };
        vi.stubGlobal(
            'AudioContext',
            vi.fn(function () {
                return audio;
            }),
        );
        const sound = new KidsSound();
        sound.start();
        for (let i = 0; i < 80; i++) sound.pop();
        expect(start).toHaveBeenCalledOnce();
        expect(ramp).toHaveBeenCalledOnce();
        expect(ramp.mock.calls[0][0]).toBeLessThan(0.04);
        audio.currentTime = 0.3;
        sound.pop();
        expect(ramp).toHaveBeenCalledTimes(2);
        sound.stop();
        sound.stop();
        audio.currentTime = 0.7;
        sound.pop();
        expect(stop).toHaveBeenCalledOnce();
        expect(close).toHaveBeenCalledOnce();
        expect(ramp).toHaveBeenCalledTimes(2);
    });

    it('без поддержки звука жесты по-прежнему работают', () => {
        vi.stubGlobal('AudioContext', undefined);
        const sound = new KidsSound();
        expect(() => {
            sound.start();
            sound.pop();
            sound.stop();
        }).not.toThrow();
    });
});
