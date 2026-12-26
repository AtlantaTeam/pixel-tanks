import type { TMusicEvent, TScene } from './music';
import {
    AIR,
    BOT,
    BUILD,
    FULL,
    LIFT,
    REST,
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

/** Один оборот петель идёт без таймера и без JS на каждом ударе.
 * Пополняем только длинную автоматизацию аранжировки между событиями. */
export class MusicMixer implements TBeatGrid {
    readonly beat: number;
    readonly output: GainNode;
    private readonly bass: BiquadFilterNode;
    private readonly parts: GainNode[];
    private readonly sources: AudioBufferSourceNode[];
    private nextBar = 0;
    private modernBattle = false;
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
        this.modernBattle = place === 'battle' && !classic;
        glide(this.output.gain, 1, now, 0.01);
        const at = nextBeat(this, now);
        this.endRise?.(now);
        this.endRise = undefined;
        this.mode = 'free';
        this.filter(low, at);
        this.nextBar = Math.ceil((at - this.start) / (this.beat * 4)) + 1;
        if (place === 'menu' || place === 'leaders' || place === 'workshop') {
            this.mix(place === 'workshop' ? LIFT : BUILD, at, 0.15);
            this.nextBar = Infinity;
        } else {
            this.mix(FULL, at);
            this.fill(at);
        }
        if (outcome) this.event({ type: outcome }, now);
    }

    private filter(low: boolean, at: number) {
        glide(this.bass.frequency, low ? 105 : 14000, at, 0.09);
    }

    event(event: TMusicEvent, now: number) {
        const at = nextBeat(this, now);
        if (event.type === 'health') return this.filter(event.low, at);
        if (event.type === 'drone' || event.type === 'cover') {
            return accent(this.output, event.type, at, this.beat);
        }
        if (event.type === 'aim' && this.mode === 'aim') return;
        if (event.type === 'land' && this.mode !== 'shot') return;
        if (this.mode === 'shot' && this.modernBattle) glide(this.output.gain, 1, now, 0.004);
        this.mode = event.type;
        this.nextBar = Infinity;
        this.endRise?.(now);
        this.endRise = undefined;
        switch (event.type) {
            case 'aim':
                this.mix(REST, at);
                this.mix(BOT, at + this.beat * 2);
                this.mix(BUILD, at + this.beat * 4);
                this.mix(LIFT, at + this.beat * 8);
                break;
            case 'shot':
                this.mix(AIR, now, Math.min(0.13, event.seconds / 6));
                this.endRise = rise(this.output, now, event.seconds);
                if (this.modernBattle && event.seconds > 0.26) {
                    glide(this.output.gain, 0, now + event.seconds - 0.106, 0.006);
                    glide(this.output.gain, 1, now + event.seconds + 3, 0.16);
                }
                break;
            case 'impact':
                this.mix(AIR, now, 0.006);
                this.mix(FULL, at, 0.006);
                accent(this.output, event.weapon, at, this.beat);
                break;
            case 'land':
            case 'cancel':
                this.mix(BUILD, at);
                this.nextBar = Math.floor((at - this.start) / (this.beat * 4)) + 1;
                this.fill(at);
                break;
            case 'bot':
                this.mix(BOT, at);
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
