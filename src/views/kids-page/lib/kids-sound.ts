import { getAudioEngine, limitedBus } from '@/shared/lib/audio';
import { clamp, type TKidShot, type TMinutes } from '../model/kids-game';
import { guiding, TOSS_MS, type TogetherGame } from '../model/together-game';
import type { TKidCue } from '../model/playroom';

export type TKidsVolume = 'on' | 'soft' | 'off';
type TSide = 0 | 1;
export type TKidsCue =
    | 'whale'
    | 'crystal'
    | 'wiggle'
    | 'train'
    | 'parade'
    | 'sprout'
    | 'hatch'
    | 'peep'
    | 'sail'
    | 'bee'
    | 'jelly'
    | 'sand'
    | 'shell'
    | 'basket'
    | 'orbit'
    | 'green'
    | 'red'
    | 'ball'
    | 'catch'
    | 'flower'
    | 'firefly'
    | 'rabbit'
    | 'bear'
    | 'kitten'
    | 'rainbow'
    | 'heart'
    | 'balloon'
    | 'fish'
    | 'stars'
    | 'laugh'
    | 'yawn'
    | 'water'
    | 'launch'
    | 'landing'
    | 'comet'
    | 'planet';

// Ре-мажорная пентатоника. Мяч проводит в воздухе две доли,
// задержка ответа пальцу не больше одной восьмой доли (96 мс).
const STEP = TOSS_MS / 16000;
const SCALE = [0, 2, 4, 7, 9];
const MAX_VOICES = 24;
const VOICES = {
    felt: [0, 1, 0.27, 0.11, 0.04, 0.02],
    pipe: [0, 1, 0.08, 0.34, 0.02, 0.06],
    reed: [0, 0.72, 0.64, 0.18, 0.12, 0.03],
    glass: [0, 1, 0.19, 0.035, 0, 0.06],
    hum: [0, 1, 0.43, 0.06],
    puff: [0, 0.93, 0.18, 0.14, 0.22, 0.14, 0.08],
};
type TVoice = keyof typeof VOICES;
type TNote = { source: OscillatorNode; volume: GainNode };

// Две руки дополняют друг друга до терции, кварты или квинты.
// Вопрос идёт вверх, ответ спускается и останавливается на ре.
const CALL = [0, 1, 2, 3, 2, 0, 1, 3];
const REPLY = [3, 3, 4, 5, 4, 3, 3, 5];
const BASS = [-5, -1, -3, -2, -5, -3, -1, -2];
const SONG = [
    [5, 3, 2, 1, 2, 4, 3, 0],
    [3, 4, 6, 5, 4, 2, 1, 3],
    [5, 7, 6, 3, 4, 5, 3, 2],
    [2, 3, 4, 5, 3, 2, 1, 0],
    [3, 2, 0, 1, 2, 0, -2, 0],
];
const GUESTS = ['rabbit', 'bear', 'kitten'] as const;
// Один вход на событие модели. Сторону подставляем отдельно для пуска.
const ROOM = {
    rocketLaunch: 'launch',
    starBurst: 'landing',
    rocketWiggle: 'wiggle',
    sandPuff: 'sand',
    beeBuzz: 'bee',
    jellyDance: 'jelly',
    chickPeep: 'peep',
    flowerOpens: 'flower',
    fishBubbles: 'fish',
    starTwinkle: 'stars',
    balloonLift: 'balloon',
    bubbleKiss: 'water',
    littleHearts: 'heart',
    starOrbit: 'orbit',
    whaleFountain: 'whale',
    comet: 'comet',
    planetSmile: 'planet',
    crystalChime: 'crystal',
    ballToss: 'ball',
    ballCatch: 'catch',
    flowerBloom: 'flower',
    rainbow: 'rainbow',
    fireflyCatch: 'laugh',
    eggCrack: 'hatch',
    chickHatch: 'peep',
    chickBoards: 'launch',
    starDelivery: 'stars',
    potSprout: 'sprout',
    bunnyEars: 'rabbit',
    basketLift: 'basket',
    carrotDelivery: 'flower',
    shellOpen: 'shell',
    kittenPeek: 'kitten',
    boatSail: 'sail',
    fishDelivery: 'fish',
    starTrain: 'train',
    balloonParade: 'parade',
} as const satisfies Record<Exclude<TKidCue, 'sleep' | 'tankLaunch'>, TKidsCue>;

function hz(degree: number) {
    const octave = Math.floor(degree / SCALE.length);
    return 293.665 * 2 ** (octave + SCALE[degree - SCALE.length * octave] / 12);
}

export class KidsSound {
    private readonly waves = new Map<TVoice, PeriodicWave>();
    private readonly notes = new Set<TNote>();
    private readonly last = [new Map<TKidsCue, number>(), new Map<TKidsCue, number>()];
    private readonly variations = new Map<TKidsCue, number>();
    private readonly seen = new Float64Array(6).fill(-Infinity);
    private mix?: GainNode;
    private level?: GainNode;
    private origin = 0;
    private nextBeat = 0;
    private duration = 0;
    private deadline = Infinity;
    private progress = 0;
    private playing = false;
    private hidden = false;
    private phrase = 0;
    private mainGain = 1;
    private rockets = false;

    // Один общий AudioContext. Для проверки тем же инструментом можно
    // играть в OfflineAudioContext без таймеров и без виртуальных касаний.
    constructor(
        private readonly output: () => AudioNode | null = () => getAudioEngine().kidsOutput(),
    ) {}

    private prepare(mode: TKidsVolume) {
        this.cut();
        if (mode === 'off') return false;
        const gain = mode === 'soft' ? 0.38 : 1;
        this.mainGain = gain;
        if (!this.mix || !this.level) {
            const output = this.output();
            if (!output) return false;
            const ctx = output.context;
            const level = ctx.createGain();
            level.gain.value = gain;
            level.connect(output);
            const mix = ctx.createGain();
            // Усиливаем середину перед ограничителем. Даже при общей
            // громкости 100% и игре двумя ладонями потолок остаётся 0,43.
            mix.gain.value = 1.48;
            mix.connect(limitedBus(level, 0.26, 0.43));
            this.mix = mix;
            this.level = level;
        } else {
            this.level.gain.setTargetAtTime(gain, this.mix.context.currentTime, 0.006);
        }
        this.origin = this.mix.context.currentTime + 0.014;
        for (const hand of this.last) hand.clear();
        return true;
    }

    preview(mode: TKidsVolume) {
        if (this.playing || !this.prepare(mode)) return;
        this.note('felt', 0, 0, 0.52, 0.21, -0.22);
        this.note('glass', 2, 2, 0.61, 0.145, 0.24);
    }

    adultMenu(open: boolean) {
        if (!this.level) return;
        const now = this.level.context.currentTime;
        this.level.gain.cancelScheduledValues(now);
        this.level.gain.setTargetAtTime(this.mainGain * (open ? 0.15 : 1), now, 0.045);
    }

    start(mode: TKidsVolume, minutes: TMinutes, now: number, rockets = false) {
        if (this.playing || !this.prepare(mode)) return;
        this.rockets = rockets;
        this.duration = minutes * 60000;
        this.deadline = now + this.duration;
        this.nextBeat = this.progress = 0;
        this.playing = true;
        this.seen.fill(-Infinity);
        this.phrase = Math.floor(Math.random() * BASS.length);
        this.update(now);
    }

    private step(delay = 0) {
        const elapsed = this.mix!.context.currentTime - this.origin;
        return Math.max(0, Math.ceil((elapsed + delay + 0.004) / STEP));
    }

    // Короткое вступление и мягкое затухание есть даже у «лопнувшего»
    // шарика. При плотной игре освобождаем место звучащей фразе.
    private note(
        voice: TVoice,
        key: number,
        step: number,
        length: number,
        gain: number,
        pan: number,
        from = 1,
        to = 1,
        travel = false,
    ) {
        const mix = this.mix;
        if (!mix || this.notes.size >= MAX_VOICES) return;
        const ctx = mix.context;
        const start = this.origin + step * STEP;
        if (start + 0.05 < ctx.currentTime) return;
        const end = start + length;
        const source = ctx.createOscillator();
        let wave = this.waves.get(voice);
        if (!wave) {
            const shape = VOICES[voice];
            wave = ctx.createPeriodicWave(new Float32Array(shape.length), new Float32Array(shape));
            this.waves.set(voice, wave);
        }
        source.setPeriodicWave(wave);
        const pitch = hz(key);
        source.frequency.setValueAtTime(pitch * from, start);
        source.frequency.exponentialRampToValueAtTime(pitch, start + length * 0.34);
        source.frequency.exponentialRampToValueAtTime(pitch * to, end);
        const volume = ctx.createGain();
        volume.gain.value = 0;
        const level = gain * Math.min(1, Math.sqrt(4 / (1 + this.notes.size)));
        const attack = Math.min(length * 0.19, voice === 'hum' ? 0.14 : 0.024);
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(level, start + attack);
        volume.gain.exponentialRampToValueAtTime(level * 0.47, start + length * 0.44);
        volume.gain.exponentialRampToValueAtTime(0.00005, end);
        const place = ctx.createStereoPanner();
        place.pan.setValueAtTime(pan, start);
        if (travel) place.pan.linearRampToValueAtTime(-pan, end);
        source.connect(volume).connect(place).connect(mix);
        const note = { source, volume };
        this.notes.add(note);
        source.onended = () => {
            source.disconnect();
            volume.disconnect();
            place.disconnect();
            this.notes.delete(note);
        };
        source.start(start);
        source.stop(end);
    }

    private cut() {
        for (const { source, volume } of this.notes) {
            const now = volume.context.currentTime;
            if (typeof volume.gain.cancelAndHoldAtTime === 'function')
                volume.gain.cancelAndHoldAtTime(now);
            else volume.gain.cancelScheduledValues(now);
            volume.gain.setTargetAtTime(0, now, 0.004);
            source.stop(now + 0.035);
        }
        this.notes.clear();
    }

    /** У касания и у появления игрушки свои моменты. Данные из кольцевого
     * пула снимем сразу, без ссылок на снаряды и координаты пальца. */
    shot(shot: TKidShot, side: TSide) {
        if (!this.playing || this.hidden) return;
        const fired = this.event(this.rockets ? 'rocketLaunch' : 'tankLaunch', side);
        if (!fired) return;
        const delay = shot.duration / 1000;
        if (shot.hit) {
            this.play('heart', 1, delay);
            this.play('laugh', 1, delay + 0.19);
        }
    }

    event(cue: TKidCue, side: TSide = 0) {
        if (cue === 'sleep') return this.sleep();
        if (cue === 'tankLaunch') return this.play(side ? 'red' : 'green', side);
        return this.play(ROOM[cue], side);
    }

    play(cue: TKidsCue, side: TSide = 0, delay = 0) {
        if (!this.playing || this.hidden || !this.mix) return false;
        const step = this.step(delay);
        // Ладонь открывает один голос на сторону. У соседней руки своя
        // очередь, поэтому два одновременных касания дают созвучие.
        const gap = cue === 'green' || cue === 'red' ? 3 : 4;
        if (step - (this.last[side].get(cue) ?? -Infinity) < gap) return false;
        this.last[side].set(cue, step);
        const turn = this.variations.get(cue) ?? 0;
        this.variations.set(cue, turn + 1);
        const pan = side ? 0.49 : -0.49;
        const i = (this.phrase + Math.floor(step / 4)) % CALL.length;
        const key = (side ? REPLY : CALL)[i];
        const rise = [0, 2, 1, 3, 2, 0, 1][turn % 7];
        const calm = clamp((this.progress - 0.68) / 0.32);
        const level = (1 - 0.36 * calm) * (1 - 0.055 * (turn % 3));
        const sing = (
            voice: TVoice,
            key: number,
            offset: number,
            duration: number,
            volume: number,
            from = 1,
            to = 1,
            pos = pan,
            travel = false,
        ) => this.note(voice, key, step + offset, duration, level * volume, pos, from, to, travel);
        switch (cue) {
            case 'green':
                sing('pipe', key, 0, 0.33, 0.24, 0.68 + 0.03 * rise);
                sing('glass', key + 2, 1, 0.26, 0.088);
                break;
            case 'red':
                sing('reed', key, 0, 0.41, 0.22, 1.28 + 0.05 * rise);
                sing('felt', key - 2, 2, 0.27, 0.115);
                break;
            case 'ball':
                sing('pipe', rise + 4, 0, 1.52, 0.096, 0.48, 0.57, pan, true);
                break;
            case 'catch':
                sing('felt', rise, 0, 0.36, 0.24, 1.63, 0.82);
                sing('pipe', rise + 2, 2, 0.28, 0.12, 0.84);
                break;
            case 'water':
                sing('glass', 4 + rise, 0, 0.23, 0.128, 0.52, 1.21, pan / 3);
                break;
            case 'flower':
                for (let j = 0; j < 3; j++)
                    sing(
                        'felt',
                        rise + 2 * j,
                        2 * j,
                        0.65,
                        0.162 - 0.017 * j,
                        1,
                        1,
                        pan * (1 - 0.32 * j),
                    );
                break;
            case 'firefly':
                sing('glass', 7 + rise, 0, 0.92, 0.115, 1.007, 1, -pan);
                sing('glass', 5 + rise, 2, 0.75, 0.074, 1, 1.006, -pan);
                break;
            case 'rabbit':
                sing('pipe', 5 + rise, 0, 0.22, 0.156, 0.73, 1.06);
                sing('pipe', 7 + rise, 2, 0.24, 0.137, 0.87, 0.97);
                break;
            case 'bear':
                sing('puff', rise - 4, 0, 0.63, 0.23, 0.81, 0.77);
                sing('hum', rise - 2, 4, 0.78, 0.19, 1.06, 0.81);
                break;
            case 'kitten':
                sing('reed', rise + 3, 0, 0.82, 0.2, 0.69, 0.56);
                sing('pipe', rise + 3, 1, 0.56, 0.064, 0.93, 0.86);
                break;
            case 'rainbow':
                for (const [j, degree] of [0, 2, 3, 5].entries())
                    sing(
                        'hum',
                        degree + (turn % 2 ? 0 : -2),
                        j,
                        2.25,
                        0.128,
                        1,
                        1,
                        (j - 1.5) * 0.33,
                    );
                break;
            case 'heart':
                sing('felt', rise, 0, 0.31, 0.163, 1.02, 1, -0.13);
                sing('felt', rise + 3, 2, 0.57, 0.139, 0.97, 1, 0.13);
                break;
            case 'balloon':
                sing('pipe', rise + 3, 0, 0.22, 0.213, 1.5, 0.44);
                sing('glass', rise + 5, 1, 0.43, 0.097, 0.74, 1.23);
                break;
            case 'fish':
                sing('felt', rise + 1, 0, 0.28, 0.19, 0.67, 1.34);
                sing('pipe', rise + 4, 2, 0.35, 0.144, 0.65, 1.18);
                break;
            case 'stars':
                sing('glass', 6 + rise, 0, 0.87, 0.128);
                sing('glass', 3 + rise, 3, 0.94, 0.112, 1, 1, -pan);
                break;
            case 'laugh':
                for (const [j, degree] of [4, 5, 2].entries())
                    sing('reed', rise + degree, j * 2, 0.245, 0.151, 0.93, 0.74);
                break;
            case 'yawn':
                sing('hum', rise - 1, 0, 1.96, 0.145, 0.67, 0.53);
                sing('pipe', rise - 1, 2, 1.31, 0.053, 0.86, 0.63);
                break;
            case 'launch':
                sing(side ? 'reed' : 'puff', key, 0, 0.71, 0.178, 0.43, 1.56, pan, true);
                sing('glass', key + 3, 2, 0.54, 0.112, 0.62, 1.04);
                break;
            case 'landing':
                sing('hum', rise - 2, 0, 0.95, 0.24, 1.84, 0.92);
                sing('felt', rise, 3, 0.46, 0.162, 1.18);
                break;
            case 'comet':
                sing('glass', 6 + rise, 0, 1.38, 0.121, 1.26, 0.54, pan, true);
                sing('glass', 4 + rise, 3, 0.99, 0.079, 1, 0.74, pan, true);
                break;
            case 'planet':
                sing('hum', rise - 3, 0, 2.5, 0.182);
                sing('felt', rise + 2, 1, 1.5, 0.128);
                sing('glass', rise + 5, 6, 1.2, 0.075, 1, 1, -pan);
                break;
            case 'whale':
                // Низкий гласный, сверху — капли фонтана. Этот же
                // восходящий интервал вернётся в ночном созвездии.
                sing('hum', rise - 3, 0, 1.94, 0.24, 0.58, 0.82, pan, true);
                sing('pipe', rise + 2, 1, 1.47, 0.105, 0.58, 0.82, pan, true);
                sing('glass', rise + 5, 4, 0.72, 0.096);
                sing('glass', rise + 7, 6, 0.66, 0.076);
                break;
            case 'crystal':
                sing('glass', 4 + rise, 0, 1.38, 0.17);
                sing('glass', 7 + rise, 1, 1.02, 0.096, 1.004, 1, -pan);
                break;
            case 'wiggle':
                sing('reed', key, 0, 0.25, 0.126, 1.33, 0.8);
                sing('pipe', key + 2, 2, 0.3, 0.147, 0.76, 1.21);
                break;
            case 'train':
                sing('pipe', 1 + rise, 0, 0.83, 0.152, 0.92);
                sing('pipe', 3 + rise, 1, 0.84, 0.113, 0.94);
                for (let j = 0; j < 6; j++)
                    sing(
                        'puff',
                        j % 2 ? -1 : -3,
                        5 + 2 * j,
                        0.24,
                        0.112,
                        1.19,
                        0.79,
                        -0.5 + j * 0.2,
                    );
                break;
            case 'parade':
                for (let j = 0; j < 5; j++)
                    sing('felt', rise + j, 3 * j, 0.69, 0.14, 0.71, 1.15, j % 2 ? 0.36 : -0.36);
                break;
            case 'hatch':
                sing('puff', 4 + rise, 0, 0.127, 0.127, 1.21, 0.81);
                sing('felt', 2 + rise, 2, 0.25, 0.16, 0.79);
                break;
            case 'peep':
                sing('pipe', 6 + rise, 0, 0.171, 0.144, 0.72, 1.08);
                sing('glass', 7 + rise, 2, 0.205, 0.118, 0.81, 1.1);
                break;
            case 'sail':
                sing('hum', rise, 0, 1.6, 0.167, 0.91, 0.93, pan, true);
                sing('felt', 3 + rise, 3, 0.54, 0.116, 0.77, 1.09);
                sing('felt', 2 + rise, 7, 0.57, 0.105, 0.77, 1.09, -pan);
                break;
            case 'bee':
                sing('puff', rise, 0, 0.68, 0.118, 0.86, 0.81, pan, true);
                sing('reed', rise, 0, 0.65, 0.073, 0.88, 0.83, pan, true);
                break;
            case 'jelly':
                sing('hum', rise + 1, 0, 0.93, 0.178, 0.68, 0.74);
                sing('glass', rise + 4, 3, 0.57, 0.104, 0.84, 1.14);
                break;
            case 'sand':
                sing('puff', rise - 2, 0, 0.21, 0.105, 1.23, 0.6);
                break;
            case 'sprout':
                sing('felt', rise, 0, 0.43, 0.146, 0.62, 1.12);
                sing('pipe', rise + 3, 3, 0.38, 0.096);
                break;
            case 'shell':
                sing('glass', rise + 1, 0, 1.18, 0.138);
                sing('hum', rise + 3, 1, 0.86, 0.143, 0.76);
                break;
            case 'basket':
                sing('reed', rise, 0, 0.68, 0.147, 0.68, 1.18);
                sing('felt', rise + 3, 3, 0.74, 0.118, 0.79, 1.09);
                break;
            case 'orbit':
                sing('glass', rise + 4, 0, 0.89, 0.134, 1, 1, pan, true);
                sing('glass', rise + 6, 2, 0.78, 0.1, 1, 1, -pan, true);
                break;
        }
        return true;
    }

    /** Только детали рисунка без собственного события в Playroom. */
    private fresh(index: number, at: number, now: number) {
        if (at > now || at <= this.seen[index]) return false;
        this.seen[index] = at;
        return now - at < 220;
    }

    private together(team: TogetherGame, now: number) {
        const paired = this.fresh(0, team.pairedAt, now);
        if (this.fresh(1, team.magicAt, now)) {
            this.play(GUESTS[team.company], 0, 0.29);
            this.play('heart', 1, 0.69);
        } else if (paired) this.play('heart');
        for (const p of team.players) {
            const index = 2 + p.side * 2;
            if (guiding(p, now) && this.fresh(index, p.lightAt, now)) this.play('firefly', p.side);
            if (this.fresh(index + 1, p.lastWater, now)) this.play('water', p.side);
        }
    }

    update(now: number, team?: TogetherGame) {
        if (!this.playing || this.hidden || !this.mix || now >= this.deadline) return;
        this.progress = clamp(1 - (this.deadline - now) / this.duration);
        if (team) this.together(team, now);

        // Запас в четверть доли. После долгой паузы старые ноты не догоняют игрока.
        const position = (this.mix.context.currentTime - this.origin) / (8 * STEP);
        if (this.nextBeat + 0.06 < position) this.nextBeat = Math.ceil(position);
        if (this.nextBeat > position + 0.25) return;
        const beat = this.nextBeat++;
        const step = beat * 8;
        const bar = Math.floor(beat / 4);
        const line = SONG[Math.min(SONG.length - 1, Math.floor(this.progress * SONG.length))];
        const bass = BASS[(bar + this.phrase) % BASS.length];
        const high = line[(this.phrase + Math.floor(bar / 4) + Math.floor(beat / 2)) % line.length];
        const calm = clamp((this.progress - 0.68) / 0.32);
        const level = 1 - 0.29 * calm;
        if (beat % 4 === 0) {
            this.note('hum', bass, step, 3.4, 0.086 * level, -0.14);
            this.note('hum', bass + 3, step + 1, 2.67, 0.05 * level, 0.21);
        }
        if (beat % 2 === 0) {
            this.note('felt', high, step, 1.6 + calm, 0.083 * level, beat % 4 ? 0.21 : -0.21);
            if (beat % 8 === 2 && calm < 0.5)
                this.note('glass', high + 2, step + 5, 1.2, 0.037 * level, -0.31);
        }
    }

    visibility(hidden: boolean) {
        this.hidden = hidden;
        if (hidden) this.cut();
    }

    sleep() {
        if (!this.playing) return;
        if (!this.hidden) {
            const at = this.step();
            this.progress = 1;
            this.play('yawn');
            this.note('hum', -5, at, 4.4, 0.09, 0);
            this.note('felt', 3, at + 8, 1.9, 0.08, 0.25);
            this.note('felt', 2, at + 16, 2.1, 0.074, -0.23);
            this.note('hum', 0, at + 28, 2.36, 0.085, 0);
            if (this.rockets) {
                // В 32% от 5400 мс начинает проступать силуэт кита.
                this.note('hum', -3, at + 18, 2.74, 0.082, 0, 0.58, 0.82);
                this.note('glass', 5, at + 22, 1.72, 0.049, -0.32);
                this.note('glass', 7, at + 28, 1.69, 0.036, 0.32);
            }
        }
        this.playing = false;
    }

    stop() {
        this.playing = false;
        this.cut();
        this.mix?.disconnect();
        this.level?.disconnect();
        this.level = undefined;
        this.mix = undefined;
        this.waves.clear();
    }
}
