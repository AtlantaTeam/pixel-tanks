import { EWeaponKind } from '@/shared/model';

type TEffect = 'drone' | 'cover' | EWeaponKind;

// Частоты соскальзывания, время спада, амплитуда и число ударов.
const VOICES: Record<TEffect, [number, number, number, number, number]> = {
    [EWeaponKind.HighExplosive]: [164, 47, 0.46, 0.115, 1],
    [EWeaponKind.Heavy]: [115, 34, 1.05, 0.165, 1],
    [EWeaponKind.Cluster]: [390, 82, 0.24, 0.078, 1],
    [EWeaponKind.Digger]: [65, 155, 0.3, 0.083, 1],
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
    level.gain.linearRampToValueAtTime(0.012, start + 0.016);
    level.gain.exponentialRampToValueAtTime(0.059, end);
    voice.connect(filter).connect(level).connect(release).connect(output);
    voice.start(start);
    release.gain.setTargetAtTime(0, end + 0.12, 0.03);
    voice.stop(end + 0.38);
    return (at: number) => {
        release.gain.setTargetAtTime(0, at, 0.004);
        voice.stop(at + 0.03);
    };
}

/** Два такта струн с эхом в три шестнадцатых. Один источник звучит
 * с первого касания, пока браузер получает четыре дорожки. В победной
 * версии открывается большая терция, а звон уходит на октаву вверх. */
export function opening(ctx: BaseAudioContext, beat: number, root: number, victory: boolean) {
    const rate = 16000;
    const length = Math.round(8 * beat * rate);
    const buffer = ctx.createBuffer(1, length, rate);
    const pcm = buffer.getChannelData(0);

    function note(when: number, hz: number, seconds: number, level: number, kick = false) {
        const offset = Math.round(when * beat * rate);
        const step = (2 * Math.PI * hz) / rate;
        const count = Math.round(seconds * rate);
        const decay = Math.exp(-6 / count);
        let phase = 0;
        let amplitude = level;
        let sweep = kick ? 2.45 : 0;
        for (let i = 0; i < count; i++) {
            phase += step * (1 + sweep);
            sweep *= 0.995;
            const attack = Math.min(1, i / 52, (count - i) / 80);
            // Третий обертон читается и на телефоне.
            const wave = Math.sin(phase);
            pcm[(offset + i) % length] += wave * (0.78 + 0.35 * wave * wave) * amplitude * attack;
            amplitude *= decay;
        }
    }

    for (let i = 0; i < 8; i++) {
        note(i, 55, 0.34, i % 2 ? 0.29 : 0.42, true);
        note(i + 0.5, 3280, 0.048, 0.049);
        note(i, root * (i === 6 ? 1.5 : 1), beat * 0.94, 0.28);
    }
    const calls = victory ? [4, 6, 8, 10, 12, 8, 6, 5] : [2, 3, 4, 3, 2, 4, 3, 6];
    calls.forEach((harmonic, i) => {
        const start = i + (i % 2 ? 0.25 : 0);
        note(start, root * harmonic, 0.58, 0.218);
        note(start + 0.75, root * harmonic, 0.36, 0.069);
    });
    return buffer;
}
