import { createSeededRandom } from '@/shared/lib/random';

const RATE = 24000;
const TAU = Math.PI * 2;
const SECONDS = {
    noise: 2.71,
    wind: 6.71,
    rain: 4.93,
    stream: 5.37,
    crickets: 8.19,
    motor: 0.8,
    stones: 1.68,
    bright: 0.105,
    rough: 0.118,
    nasal: 0.14,
};

export type TTexture = keyof typeof SECONDS;

function fill(samples: Float32Array, kind: TTexture) {
    // Собственный поток шума. Сид и последовательность случайных чисел боя не участвуют.
    const random = createSeededRandom('world/' + kind);
    const noise = () => random() * 2 - 1;
    const length = samples.length;
    const add = (start: number, seconds: number, voice: (t: number, u: number) => number) => {
        const offset = Math.floor(start * RATE);
        const count = Math.floor(seconds * RATE);
        for (let i = 0; i < count; i++) {
            const u = i / count;
            samples[(offset + i) % length] += voice(i / RATE, u) * Math.min(1, u * 18, (1 - u) * 8);
        }
    };
    if (kind === 'noise') {
        for (let i = 0; i < length; i++) samples[i] = noise();
        return;
    }
    if (kind === 'stones') {
        // Камни разной массы докатываются всё короче и тише. Одна
        // дорожка заменяет четырнадцать узлов в горячем кадре взрыва.
        for (let i = 0; i < 7; i++) {
            const start = 0.27 + 1.38 * (1 - 0.69 ** i);
            const f = i % 2 ? 1410 : 674;
            const volume = 0.8 ** i;
            let smooth = 0;
            add(start, 0.082, (t, u) => {
                smooth += (noise() - smooth) * 0.51;
                const ring = Math.sin(TAU * f * t * (1 - 0.25 * u));
                return volume * Math.exp(-6.5 * u) * (0.68 * ring + smooth);
            });
        }
        return;
    }
    if (kind === 'motor') {
        // Восемь звеньев за оборот. Все гармоники замыкаются за 0,8 с.
        for (let i = 0; i < length; i++) {
            const phase = (TAU * i) / length;
            const motor = phase * 43 + 0.75 * Math.sin(phase * 3);
            samples[i] =
                0.38 * Math.sin(motor) +
                0.27 * Math.sin(motor * 2) +
                0.18 * Math.sin(motor * 4) +
                0.065 * noise();
        }
        for (let i = 0; i < 8; i++) {
            add(
                i * 0.1,
                0.058,
                (t, u) =>
                    (0.42 * noise() + 0.31 * Math.sin(TAU * (712 + 80 * (i % 2)) * t)) *
                    Math.exp(-5 * u),
            );
            add(
                i * 0.1 + 0.026,
                0.046,
                (t, u) => 0.34 * Math.sin(TAU * 304 * t) * Math.exp(-4 * u),
            );
        }
        return;
    }
    if (kind === 'crickets') {
        // У двух насекомых разная высота и разная длина трели.
        for (const at of [0.11, 0.38, 1.87, 2.2, 4.61, 6.3, 6.6]) {
            const f = at < 3 ? 3690 : 4260;
            for (let i = 0; i < 4; i++)
                add(
                    at + i * 0.039,
                    0.029,
                    (t, u) => 0.52 * Math.sin(Math.PI * u) * Math.sin(TAU * (f * t + 1900 * t * t)),
                );
        }
        return;
    }
    if (kind === 'bright' || kind === 'rough' || kind === 'nasal') {
        // Короткая звонкая гласная. Огибающая формант открывается и снова смыкается.
        const rough = kind === 'rough';
        const pitch = rough ? 129 : kind === 'bright' ? 266 : 193;
        const formant = rough ? 6 : kind === 'bright' ? 3 : 5;
        add(0, SECONDS[kind], (t, u) => {
            const phase = TAU * pitch * t + (rough ? 0.42 : 0.13) * Math.sin(TAU * 32 * t);
            const vowel = Math.sin(phase + (1.1 - 0.85 * u) * Math.sin(phase * formant));
            const grain = rough ? 0.23 * Math.sin(0.51 * phase) : 0.17 * Math.sin(2 * phase);
            return (0.54 * vowel + grain + 0.17 * Math.sin(phase * (formant + 1))) * (1 - 0.5 * u);
        });
        return;
    }
    // Два однополюсных фильтра формируют полосу слышимого шороха.
    const rain = kind === 'rain';
    const wind = kind === 'wind';
    const fast = rain ? 0.91 : wind ? 0.106 : 0.31;
    const slow = rain ? 0.37 : wind ? 0.023 : 0.076;
    let a = 0,
        b = 0;
    for (let i = 0; i < length; i++) {
        const x = noise();
        a += fast * (x - a);
        b += slow * (x - b);
        const swell = wind
            ? 0.65 +
              0.24 * Math.cos((TAU * 2 * i) / length) +
              0.1 * Math.sin((TAU * 5 * i) / length)
            : 1;
        samples[i] = (a - b) * swell * (wind ? 2.45 : rain ? 0.38 : 0.62);
    }
    if (!wind) {
        const drops = rain ? 156 : 93;
        for (let i = 0; i < drops; i++) {
            const f = rain ? 1700 + random() * 3900 : 330 + random() * 910;
            const level = 0.035 + 0.18 * random() ** 3;
            add(
                random() * SECONDS[kind],
                rain ? 0.033 : 0.096,
                (t, u) =>
                    level *
                    Math.exp(-4 * u) *
                    (Math.sin(TAU * f * t * (1 + 0.36 * u)) + (rain ? noise() : 0)),
            );
        }
    }
    // Переход на соседний период через исходное состояние фильтров без ступеньки.
    for (let i = 0; i < 240; i++) {
        const fade = i / 240;
        samples[i] *= fade;
        samples[length - 1 - i] *= fade;
    }
}

/** Кэш ограничен списком тембров. В нём нет переменных ключей, текстов или сидов карт. */
export class WorldTextures {
    private readonly bank = new Map<TTexture, AudioBuffer>();
    constructor(private readonly context: BaseAudioContext) {}
    get(kind: TTexture) {
        const cached = this.bank.get(kind);
        if (cached) return cached;
        const buffer = this.context.createBuffer(1, Math.round(SECONDS[kind] * RATE), RATE);
        fill(buffer.getChannelData(0), kind);
        this.bank.set(kind, buffer);
        return buffer;
    }
}
