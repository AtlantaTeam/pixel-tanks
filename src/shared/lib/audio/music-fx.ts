import { EWeaponKind } from '@/shared/model';

type TEffect = 'drone' | 'cover' | EWeaponKind;

// Частоты соскальзывания, время спада, амплитуда и число ударов.
const VOICES: Record<TEffect, [number, number, number, number, number]> = {
    [EWeaponKind.HighExplosive]: [164, 47, 0.46, 0.32, 1],
    [EWeaponKind.Heavy]: [115, 34, 1.05, 0.43, 1],
    [EWeaponKind.Cluster]: [390, 82, 0.24, 0.26, 3],
    [EWeaponKind.Digger]: [65, 155, 0.14, 0.2, 5],
    drone: [330, 660, 0.41, 0.07, 2],
    cover: [870, 440, 0.3, 0.075, 2],
};

export function accent(output: AudioNode, effect: TEffect, at: number, beat: number) {
    const [from, to, length, level, hits] = VOICES[effect];
    const ctx = output.context;
    for (let i = 0; i < hits; i++) {
        const start = at + (i * beat) / (hits + 1);
        const voice = ctx.createOscillator();
        const env = ctx.createGain();
        voice.type = effect === 'cover' || effect === EWeaponKind.Digger ? 'triangle' : 'sine';
        voice.frequency.setValueAtTime(from * (1 + i * 0.12), start);
        voice.frequency.exponentialRampToValueAtTime(to, start + length * 0.35);
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(level, start + 0.006);
        env.gain.exponentialRampToValueAtTime(0.0001, start + length);
        voice.connect(env).connect(output);
        voice.start(start);
        voice.stop(start + length);
    }
}

// Первая генерация таблицы треугольной волны особенно дорога на слабом CPU.
// Готовим один узел при разблокировке, до загрузки дорожек. Он ещё не звучит.
const prepared = new WeakMap<BaseAudioContext, OscillatorNode>();

export function prepareRise(ctx: BaseAudioContext) {
    const voice = ctx.createOscillator();
    voice.type = 'triangle';
    prepared.set(ctx, voice);
}

/** Конец нарастания задаёт сама детонация. Если кадры замедлятся, верх
 * останется звучать до попадания. При раннем ударе короткий релиз срежет хвост. */
export function rise(output: AudioNode, start: number, duration: number) {
    const ctx = output.context;
    const voice = prepared.get(ctx) ?? ctx.createOscillator();
    prepared.delete(ctx);
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    const release = ctx.createGain();
    const end = start + Math.max(0.03, Math.min(20, duration));
    if (voice.type !== 'triangle') voice.type = 'triangle';
    voice.frequency.setValueAtTime(146.83, start);
    voice.frequency.exponentialRampToValueAtTime(1174.66, end);
    filter.frequency.setValueAtTime(200, start);
    filter.frequency.exponentialRampToValueAtTime(4100, end);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.linearRampToValueAtTime(0.034, start + 0.016);
    level.gain.exponentialRampToValueAtTime(0.148, end);
    voice.connect(filter).connect(level).connect(release).connect(output);
    voice.start(start);
    voice.stop(end + 10);
    return (at: number) => {
        release.gain.setTargetAtTime(0, at, 0.004);
        voice.stop(at + 0.03);
    };
}
