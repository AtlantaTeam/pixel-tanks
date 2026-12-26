// Короткое мягкое «бульк». Всегда один осциллятор, касания не суммируют
// громкость. Между импульсами остаётся пауза даже при мультитаче.
const PEAK_GAIN = 0.032;
const GAP = 0.21;

export class KidsSound {
    private ctx?: AudioContext;
    private voice?: OscillatorNode;
    private gain?: GainNode;
    private previous = -Infinity;

    start() {
        if (typeof AudioContext === 'undefined' || this.ctx) return;
        try {
            const ctx = (this.ctx = new AudioContext());
            const gain = (this.gain = ctx.createGain());
            gain.gain.value = 0;
            gain.connect(ctx.destination);
            const voice = ctx.createOscillator();
            voice.type = 'sine';
            voice.connect(gain);
            voice.start();
            this.voice = voice;
            void ctx.resume().catch(() => this.stop());
        } catch {
            this.stop();
        }
    }

    pop() {
        const { ctx, gain, voice } = this;
        if (!ctx || ctx.state !== 'running' || !gain || !voice) return;
        const t = ctx.currentTime;
        if (t - this.previous < GAP) return;
        this.previous = t;
        voice.frequency.setValueAtTime(460, t);
        voice.frequency.exponentialRampToValueAtTime(235, t + 0.14);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(PEAK_GAIN, t + 0.022);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.168);
        gain.gain.setValueAtTime(0, t + 0.18);
    }

    stop() {
        if (!this.ctx) return;
        this.voice?.stop();
        this.gain?.disconnect();
        void this.ctx.close().catch(() => {});
        this.ctx = undefined;
    }
}
