import { glide } from './music-mixer';
import type { TTexture, WorldTextures } from './world-textures';

type TShape = OscillatorType | 'noise';

/** Один жест с общей панорамой и отпусканием для всех его частичных тонов.
 * Начало и конец планируются аудиопотоком. После последнего хвоста граф размыкается. */
export class WorldVoice {
    private readonly sources = new Set<AudioScheduledSourceNode>();
    readonly gain: AudioParam;
    readonly pan: AudioParam;
    private readonly panner: StereoPannerNode;
    private readonly output: GainNode;
    private readonly ctx: BaseAudioContext;
    readonly start: number;

    constructor(
        destination: AudioNode,
        private readonly textures: WorldTextures,
        pan: number,
        private readonly finish: () => void,
    ) {
        this.ctx = destination.context;
        this.start = this.ctx.currentTime;
        this.panner = this.ctx.createStereoPanner();
        this.pan = this.panner.pan;
        this.pan.value = pan;
        this.output = this.ctx.createGain();
        this.gain = this.output.gain;
        this.panner.connect(this.output).connect(destination);
    }

    private play(source: AudioScheduledSourceNode, at: number, end?: number, offset = 0) {
        this.sources.add(source);
        source.onended = () => {
            source.disconnect();
            this.sources.delete(source);
            if (!this.sources.size) {
                this.panner.disconnect();
                this.output.disconnect();
                this.finish();
            }
        };
        if ('buffer' in source) (source as AudioBufferSourceNode).start(at, offset);
        else source.start(at);
        if (end !== undefined) source.stop(end);
    }

    loop(kind: TTexture, level: number, attack = 0.12) {
        const source = this.ctx.createBufferSource();
        source.buffer = this.textures.get(kind);
        source.loop = true;
        source.connect(this.panner);
        this.gain.value = 0;
        glide(this.gain, level, this.start, attack);
        this.play(source, this.start);
        return source.playbackRate;
    }

    sample(kind: TTexture, delay: number, rate: number, level: number) {
        const source = this.ctx.createBufferSource();
        source.buffer = this.textures.get(kind);
        source.playbackRate.value = rate;
        const env = this.ctx.createGain();
        env.gain.value = level;
        source.connect(env).connect(this.panner);
        this.play(source, this.start + delay);
    }

    // Частота несущей либо центра полосы шума. Значение hold задаёт
    // долю времени, которую источник держит громкость перед спадом.
    sound(
        shape: TShape,
        delay: number,
        duration: number,
        from: number,
        to: number,
        level: number,
        hold = 0,
        attack = 0.003,
    ) {
        const at = this.start + delay;
        const end = at + duration;
        const top = at + Math.min(attack, duration * 0.3);
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0, at);
        env.gain.linearRampToValueAtTime(level, top);
        if (hold > 0) env.gain.setValueAtTime(level, top + (end - top) * hold);
        env.gain.exponentialRampToValueAtTime(0.00005, end);
        env.connect(this.panner);
        let source: AudioScheduledSourceNode;
        let frequency: AudioParam;
        if (shape === 'noise') {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.textures.get('noise');
            noise.loop = true;
            const band = this.ctx.createBiquadFilter();
            band.type = 'bandpass';
            band.Q.value = 0.8;
            frequency = band.frequency;
            noise.connect(band).connect(env);
            source = noise;
        } else {
            const osc = this.ctx.createOscillator();
            osc.type = shape;
            frequency = osc.frequency;
            osc.connect(env);
            source = osc;
        }
        frequency.setValueAtTime(from, at);
        frequency.exponentialRampToValueAtTime(to, hold ? end : at + duration * 0.48);
        this.play(source, at, end, (delay * 3.71 + this.start) % 2);
    }

    fadeAfter(seconds: number) {
        const at = this.start + seconds;
        glide(this.gain, 0, at, 0.04);
        for (const source of this.sources) source.stop(at + 0.36);
    }

    stop() {
        const now = this.ctx.currentTime;
        glide(this.gain, 0, now, 0.004);
        for (const source of this.sources) source.stop(now + 0.036);
    }
}
