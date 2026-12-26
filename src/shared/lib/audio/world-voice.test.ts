import { WorldVoice } from './world-voice';
import { WorldTextures } from './world-textures';

it('обрыв реплики гасит и уже звучащий, и отложенный слог, освобождает канал один раз', () => {
    const node = () => ({
        connect: (destination: AudioNode) => destination,
        disconnect: vi.fn(),
        gain: { cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() },
        pan: { value: 0 },
        playbackRate: { value: 1 },
        buffer: null,
        start: vi.fn(),
        stop: vi.fn(),
        onended: () => {},
    });
    const first = node(),
        second = node();
    const context = {
        currentTime: 0,
        createGain: node,
        createStereoPanner: node,
        createBuffer: (_channels: number, length: number) => ({
            getChannelData: () => new Float32Array(length),
        }),
        createBufferSource: vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second),
    };
    const finish = vi.fn();
    const output = { context } as unknown as AudioNode;
    const voice = new WorldVoice(output, new WorldTextures(output.context), 0, finish);
    voice.sample('bright', 0, 1, 0.1);
    voice.sample('bright', 0.6, 1, 0.1);

    context.currentTime = 0.02;
    voice.stop();

    for (const source of [first, second]) {
        expect(source.stop.mock.calls[0][0]).toBeLessThan(0.1);
        source.onended();
        expect(source.disconnect).toHaveBeenCalledOnce();
    }
    expect(finish).toHaveBeenCalledOnce();
});
