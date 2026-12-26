import { EWeaponKind } from '@/shared/model';
import { accent } from './music-fx';

it.each([
    [EWeaponKind.HighExplosive, 1, 47],
    [EWeaponKind.Heavy, 1, 34],
    [EWeaponKind.Cluster, 1, 82],
    [EWeaponKind.Digger, 1, 155],
    ['drone', 2, 660],
    ['cover', 2, 440],
] as const)('отличает тембр и число атак для %s', (effect, count, hz) => {
    const tone = vi.fn();
    const env = {
        gain: {
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
    };
    const createOscillator = vi.fn(() => ({
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: tone },
        connect: () => env,
        start: vi.fn(),
        stop: vi.fn(),
    }));
    accent(
        { context: { createOscillator, createGain: () => env } } as unknown as AudioNode,
        effect,
        1,
        0.48,
    );
    expect(createOscillator).toHaveBeenCalledTimes(count);
    expect(tone).toHaveBeenCalledWith(hz, expect.any(Number));
    expect(createOscillator.mock.results[0].value.start).toHaveBeenCalledWith(1);
});
