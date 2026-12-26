import { WorldTextures } from './world-textures';

it('повторные манёвры и взрывы переиспользуют звук без роста банка буферов', () => {
    const createBuffer = vi.fn((_channels: number, length: number) => {
        const samples = new Float32Array(length);
        return { getChannelData: () => samples };
    });
    const bank = new WorldTextures({ createBuffer } as unknown as BaseAudioContext);
    const motor = bank.get('motor');
    const stones = bank.get('stones');
    for (let i = 0; i < 50; i++) {
        expect(bank.get('motor')).toBe(motor);
        expect(bank.get('stones')).toBe(stones);
    }
    expect(createBuffer).toHaveBeenCalledTimes(2);
    expect(stones.getChannelData(0).some((sample) => Math.abs(sample) > 0.01)).toBe(true);
});
