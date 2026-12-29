import { EWeaponKind } from '@/shared/model';
import { HOME } from './music';
import { WorldSound } from './world-sound';

it('классика и выключенные эффекты не создают синтезаторы, после выхода звук не возвращается', () => {
    const createBuffer = vi.fn((_channels: number, length: number) => ({
        getChannelData: () => new Float32Array(length),
    }));
    const createOscillator = vi.fn();
    const context = {
        currentTime: 0,
        createBuffer,
        createOscillator,
        createGain: () => ({
            context,
            connect: vi.fn(),
            gain: { cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() },
        }),
    };
    const world = new WorldSound();
    world.connect({ context } as unknown as AudioNode);
    const shot = () => world.shot(EWeaponKind.Heavy, 1, -0.5);
    world.enter({ ...HOME, place: 'battle', classic: true });
    shot();
    world.setEnabled(false);
    world.enter({ ...HOME, place: 'battle' });
    shot();
    expect(createBuffer).not.toHaveBeenCalled();

    world.setEnabled(true);
    expect(world.active).toBe(true);
    world.finish();
    world.setEnabled(false);
    world.setEnabled(true);
    shot();
    expect(createOscillator).not.toHaveBeenCalled();
    expect(world.active).toBe(false);
});
