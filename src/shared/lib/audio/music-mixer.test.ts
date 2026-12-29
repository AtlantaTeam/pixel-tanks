import { EWeaponKind } from '@/shared/model';
import { MusicMixer } from './music-mixer';
import { AIM, AIR, FULL } from './music-clock';
import { HOME } from './music';

function parameter() {
    return {
        value: 1,
        cancelScheduledValues: vi.fn(),
        setTargetAtTime: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
    };
}

function graph() {
    const node = () => ({
        context: ctx,
        gain: parameter(),
        frequency: parameter(),
        playbackRate: parameter(),
        start: vi.fn(),
        stop: vi.fn(),
        connect: (destination: AudioNode) => destination,
    });
    const ctx: {
        createGain: ReturnType<typeof vi.fn>;
        createBufferSource: ReturnType<typeof vi.fn>;
        createOscillator: ReturnType<typeof vi.fn>;
        createBiquadFilter: ReturnType<typeof vi.fn>;
    } = {
        createGain: vi.fn(node),
        createBufferSource: vi.fn(node),
        createBiquadFilter: vi.fn(node),
        createOscillator: vi.fn(node),
    };
    const buffers = Array.from(
        { length: 4 },
        () =>
            ({
                length: 65_000,
                sampleRate: 1000,
                numberOfChannels: 1,
                getChannelData: () => new Float32Array(65_000),
            }) as unknown as AudioBuffer,
    );
    const mixer = new MusicMixer(node() as unknown as AudioNode, 1, 125, buffers);
    return {
        ctx,
        mixer,
        parts: ctx.createGain.mock.results.slice(1).map((r) => r.value.gain.setTargetAtTime),
    };
}

describe('Слои боевого микшера', () => {
    it('все четыре слоя входят вместе, подготовлены на 8 и 16 тактов', () => {
        const { ctx } = graph();
        const sources = ctx.createBufferSource.mock.results;
        expect(sources).toHaveLength(4);
        for (const [i, { value }] of sources.entries()) {
            expect(value.start).toHaveBeenCalledWith(1, 0.08);
            expect(value.loopEnd - value.loopStart).toBeCloseTo((i === 0 ? 32 : 64) * 0.48);
        }
    });
    it('прицел собирает слои лишь один раз даже при движении мышью', () => {
        const { mixer, parts } = graph();
        mixer.event({ type: 'aim' }, 1.1);
        expect(parts[0]).toHaveBeenCalledWith(AIM[0], 1.48, 0.12);
        expect(parts[0]).toHaveBeenLastCalledWith(FULL[0], 1.48 + 4 * 0.48, 0.32);
        const count = parts[0].mock.calls.length;
        mixer.event({ type: 'aim' }, 1.52);
        expect(parts[0]).toHaveBeenCalledTimes(count);
    });
    it('заканчивает полёт по реальной детонации, возвращает бас точно в долю', () => {
        const { mixer, parts, ctx } = graph();
        mixer.event({ type: 'shot', seconds: 2 }, 1.7);
        expect(parts[1]).toHaveBeenLastCalledWith(AIR[1], 1.7, 0.07);
        expect(AIR[1]).toBeGreaterThan(0.7);
        const rise = ctx.createOscillator.mock.results[0].value;
        expect(rise.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(1174.66, 3.7);
        mixer.event({ type: 'impact', weapon: EWeaponKind.Heavy }, 3.2);
        expect(rise.stop).toHaveBeenLastCalledWith(3.2 + 0.03);
        expect(parts[1]).toHaveBeenLastCalledWith(FULL[1], 1 + 5 * 0.48, 0.018);
        expect(ctx.createOscillator.mock.results[1].value.start).toHaveBeenCalledWith(1 + 5 * 0.48);
    });
    it('фильтрует низ, сохраняет ритм при ответном ходе и раскрывает его после победы', () => {
        const { mixer, ctx, parts } = graph();
        mixer.event({ type: 'health', low: true }, 2);
        const filter = ctx.createBiquadFilter.mock.results[0].value;
        expect(filter.frequency.setTargetAtTime).toHaveBeenLastCalledWith(190, 1 + 3 * 0.48, 0.09);
        mixer.event({ type: 'bot' }, 3);
        expect(parts[0]).toHaveBeenCalledWith(AIM[0], 1 + 5 * 0.48, 0.12);
        expect(AIM[0]).toBeGreaterThan(0.7);
        mixer.event({ type: 'victory' }, 4);
        expect(parts[0]).toHaveBeenLastCalledWith(FULL[0], 1 + 7 * 0.48, 0.012);
        expect(filter.frequency.setTargetAtTime).toHaveBeenLastCalledWith(
            14000,
            1 + 7 * 0.48,
            0.09,
        );
    });
    it('оставляет паузу в полёте только мощному заряду и снимает её по касанию', () => {
        const { mixer } = graph();
        mixer.scene({ ...HOME, place: 'battle' }, 1);
        const change = vi.mocked(mixer.output.gain.setTargetAtTime);
        mixer.event({ type: 'shot', weapon: EWeaponKind.Cluster, seconds: 1 }, 2);
        mixer.event({ type: 'land' }, 3);
        expect(change.mock.calls.filter(([value]) => value === 0)).toHaveLength(0);
        mixer.event({ type: 'shot', weapon: EWeaponKind.Heavy, seconds: 1 }, 4);
        expect(change).toHaveBeenCalledWith(0, 5 - 0.106, 0.006);
        mixer.event({ type: 'land' }, 4.93);
        expect(change).toHaveBeenLastCalledWith(1, 4.93, 0.004);
    });
    it('проигрывает диджея в классике без свиста, фильтра и срыва плёнки', () => {
        const { mixer, parts, ctx } = graph();
        mixer.scene({ ...HOME, classic: true, place: 'battle' }, 1);
        for (const change of parts) change.mockClear();
        mixer.event({ type: 'aim' }, 2);
        mixer.event({ type: 'shot', seconds: 1, weapon: EWeaponKind.Heavy }, 3);
        mixer.event({ type: 'impact', weapon: EWeaponKind.Heavy }, 4);
        mixer.event({ type: 'defeat' }, 5);
        mixer.fill(60);
        for (const change of parts) expect(change).not.toHaveBeenCalled();
        expect(ctx.createOscillator).not.toHaveBeenCalled();
        for (const { value } of ctx.createBufferSource.mock.results)
            expect(value.playbackRate.setTargetAtTime).not.toHaveBeenCalled();
    });
    it('при поражении одновременно замедляет все партии', () => {
        const { mixer, ctx } = graph();
        mixer.event({ type: 'defeat' }, 1.6);
        for (const { value } of ctx.createBufferSource.mock.results) {
            expect(value.playbackRate.setTargetAtTime).toHaveBeenCalledWith(0.06, 1.96, 0.23);
        }
    });
});
