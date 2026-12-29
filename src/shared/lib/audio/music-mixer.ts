import { EWeaponKind } from '@/shared/model';
import type { TMusicEvent, TScene } from './music';
import {
    AIR,
    AIM,
    BUILD,
    FULL,
    LIFT,
    HIT,
    barMix,
    nextBeat,
    prepareLoop,
    type TBeatGrid,
    type TMix,
} from './music-clock';
import { accent, rise } from './music-fx';

export const LAYERS = ['drums', 'bass', 'harmony', 'lead'] as const;

export function glide(param: AudioParam, to: number, at: number, smoothing = 0.025) {
    param.cancelScheduledValues(at);
    param.setTargetAtTime(to, at, smoothing);
}

/** Общий стоп для музыки и мира. Даже при потере кадра он не растянется до следующего хода. */
export function heavyBreak(gain: AudioParam, start: number, seconds: number) {
    if (seconds <= 0.26) return;
    const end = start + Math.min(seconds, 20);
    glide(gain, 0, end - 0.106, 0.006);
    glide(gain, 1, end + 0.025, 0.024);
}

/** Один оборот петель идёт без таймера и без JS на каждом ударе.
 * Пополняем только длинную автоматизацию аранжировки между событиями. */
export class MusicMixer implements TBeatGrid {
    readonly beat: number;
    readonly output: GainNode;
    private readonly bass: BiquadFilterNode;
    private readonly parts: GainNode[];
    private readonly sources: AudioBufferSourceNode[];
    private nextBar = 0;
    private classic = false;
    private previous?: TMix;
    private mode: TMusicEvent['type'] | 'free' = 'free';
    private endRise?: (at: number) => void;

    constructor(
        destination: AudioNode,
        readonly start: number,
        bpm: number,
        buffers: AudioBuffer[],
    ) {
        this.beat = 60 / bpm;
        const ctx = destination.context;
        this.output = ctx.createGain();
        this.output.connect(destination);
        this.bass = ctx.createBiquadFilter();
        this.bass.frequency.value = 14000;
        this.parts = buffers.map(() => ctx.createGain());
        this.sources = buffers.map((buffer, i) => {
            const source = ctx.createBufferSource();
            const loop = prepareLoop(buffer, this.beat * (i === 0 ? 32 : 64));
            source.buffer = buffer;
            source.loop = true;
            source.loopStart = loop.loopStart;
            source.loopEnd = loop.loopEnd;
            source.playbackRate.value = loop.playbackRate;
            const channel = source.connect(this.parts[i]);
            if (i === 1) channel.connect(this.bass).connect(this.output);
            else channel.connect(this.output);
            source.start(start, loop.loopStart);
            return source;
        });
        this.fill(start);
    }

    private mix(levels: TMix, when: number, smoothing = 0.035) {
        this.parts.forEach((part, i) => glide(part.gain, levels[i], when, smoothing));
        this.previous = levels;
    }

    fill(now: number) {
        const bar = this.beat * 4;
        while (this.start + this.nextBar * bar < now + 24) {
            const levels = barMix(this.nextBar);
            if (levels !== this.previous) this.mix(levels, this.start + this.nextBar * bar);
            this.nextBar++;
        }
    }

    scene({ place, classic, low, outcome }: TScene, now: number) {
        this.classic = classic;
        glide(this.output.gain, 1, now, 0.01);
        const at = nextBeat(this, now);
        this.endRise?.(now);
        this.endRise = undefined;
        this.mode = 'free';
        this.filter(!classic && low, at);
        this.nextBar = Math.ceil((at - this.start) / (this.beat * 4)) + 1;
        if (classic || place === 'battle') {
            this.mix(FULL, at);
            this.nextBar = Infinity;
        } else if (place === 'menu' || place === 'leaders' || place === 'workshop') {
            this.mix(place === 'workshop' ? LIFT : BUILD, at, 0.15);
            this.nextBar = Infinity;
        } else {
            this.mix(FULL, at);
            this.fill(at);
        }
        if (outcome) this.event({ type: outcome }, now);
    }

    private filter(low: boolean, at: number) {
        glide(this.bass.frequency, low ? 190 : 14000, at, 0.09);
    }

    event(event: TMusicEvent, now: number) {
        if (this.classic) return;
        const at = nextBeat(this, now);
        if (event.type === 'health') return this.filter(event.low, at);
        if (event.type === 'drone' || event.type === 'cover') {
            return accent(this.output, event.type, at, this.beat);
        }
        if ((event.type === 'aim' || event.type === 'bot') && this.mode === 'aim') return;
        if (event.type === 'land' && this.mode !== 'shot') return;
        if (this.mode === 'shot') glide(this.output.gain, 1, now, 0.004);
        this.mode = event.type === 'bot' ? 'aim' : event.type;
        this.nextBar = Infinity;
        this.endRise?.(now);
        this.endRise = undefined;
        switch (event.type) {
            case 'aim':
            case 'bot':
                this.mix(AIM, at, 0.12);
                this.mix(FULL, at + this.beat * 4, 0.32);
                break;
            case 'shot':
                this.mix(AIR, now, Math.max(0.006, Math.min(0.07, event.seconds / 6)));
                this.endRise = rise(this.output, now, event.seconds);
                if (event.weapon === EWeaponKind.Heavy)
                    heavyBreak(this.output.gain, now, event.seconds);
                break;
            case 'impact': {
                // Транзиент взрыва остаётся в мире. Бас отвечает на ближайшей
                // свободной доле, даже если снаряд попал точно в бочку.
                const drop = nextBeat(this, now + 0.085);
                this.mix(HIT, now, 0.009);
                this.mix(FULL, drop, 0.018);
                accent(this.output, event.weapon, drop, this.beat);
                break;
            }
            case 'land':
            case 'cancel':
                this.mix(FULL, at);
                break;
            case 'victory':
                this.filter(false, at);
                this.mix(FULL, at, 0.012);
                break;
            case 'draw':
                this.mix(BUILD, at);
                break;
            case 'defeat':
                for (const source of this.sources) {
                    source.playbackRate.setTargetAtTime(0.06, at, 0.23);
                }
                this.mix([0, 0, 0, 0], at + 0.24, 0.14);
                break;
        }
    }

    stop(when: number) {
        this.endRise?.(when);
        for (const source of this.sources) source.stop(when);
    }
}

/** Мягкий потолок оставляет запас для кодека. Тихую часть не компрессируем. */
export function musicBus(destination: AudioNode, knee = 0.55, ceiling = 0.85) {
    const range = ceiling - knee;
    const limiter = destination.context.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
        const x = (2 * i) / (curve.length - 1) - 1;
        const excess = Math.abs(x) - knee;
        curve[i] = excess <= 0 ? x : Math.sign(x) * (knee + range * Math.tanh(excess / range));
    }
    limiter.curve = curve;
    limiter.connect(destination);
    return limiter;
}
