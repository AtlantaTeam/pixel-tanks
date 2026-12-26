import { EWeaponKind, type TSide } from '@/shared/model';
import type { TScene } from './music';
import { glide, heavyBreak } from './music-mixer';
import { WorldTextures } from './world-textures';
import { WorldVoice } from './world-voice';

type TLane =
    | 'wind'
    | 'rain'
    | 'stream'
    | 'crickets'
    | 'gun'
    | 'flight'
    | 'impact'
    | 'stones'
    | 'engine'
    | 'suspension'
    | 'speech'
    | 'turret'
    | 'crown'
    | 'drone'
    | 'cover';
type TMood = 'happy' | 'angry' | 'sarcasm';

const clampPan = (pan: number) => Math.max(-0.85, Math.min(0.85, pan));

/** Один канал на роль. Новое событие гасит старое, смена боя освобождает
 * все узлы, включая отложенные удары. В игровом цикле звук не обновляется. */
export class WorldSound {
    private readonly parts = new Map<TLane, WorldVoice>();
    private textures?: WorldTextures;
    private output?: GainNode;
    private music?: AudioParam;
    private scene?: TScene;
    private wind = 0;
    private water = 0;
    private enabled = true;
    private lastCreak = -Infinity;

    get active() {
        return this.enabled && !!this.scene && !!this.output;
    }

    connect(destination: AudioNode, music?: AudioParam) {
        if (this.output) return;
        this.music = music;
        this.textures = new WorldTextures(destination.context);
        this.output = destination.context.createGain();
        this.output.connect(destination);
        this.background();
    }

    disconnect() {
        this.leave();
        this.output?.disconnect();
        this.output = undefined;
        this.music = undefined;
        this.textures = undefined;
    }

    enter(scene: TScene) {
        this.leave();
        if (scene.classic || scene.place !== 'battle') return;
        this.scene = scene;
        this.wind = 0;
        this.water = scene.weather === 'rain' ? 0.32 : 0;
        this.background();
    }

    leave() {
        this.scene = undefined;
        this.clear();
    }

    /** Последний взрыв и реплика доиграют. За финальным окном нет вечных петель. */
    finish() {
        this.scene = undefined;
        this.stop('engine');
        this.stop('flight');
        this.stopAmbience();
    }

    /** При наезде камеры выстрел с главной ещё летит, но ветер уже у поля боя. */
    stopAmbience() {
        this.stop('wind');
        this.stop('rain');
        this.stop('stream');
        this.stop('crickets');
    }

    setEnabled(enabled: boolean) {
        if (this.enabled === enabled) return;
        this.enabled = enabled;
        if (enabled) this.background();
        else this.clear();
    }

    private clear() {
        for (const voice of this.parts.values()) voice.stop();
        this.parts.clear();
        this.lastCreak = -Infinity;
        if (this.output) glide(this.output.gain, 1, this.output.context.currentTime, 0.015);
        if (this.output && this.music) glide(this.music, 1, this.output.context.currentTime, 0.018);
    }

    // У каждой атаки один и тот же регулятор. Очаги кластера
    // перепланируют короткий возврат, их ослабление не суммируется.
    private makeRoom(now: number, level: number, hold: number) {
        if (!this.music) return;
        glide(this.music, level, now, 0.003);
        glide(this.music, 1, now + hold, 0.048);
    }

    private stop(lane: TLane) {
        this.parts.get(lane)?.stop();
        this.parts.delete(lane);
    }

    private voice(lane: TLane, pan: number) {
        this.stop(lane);
        const voice = new WorldVoice(this.output!, this.textures!, clampPan(pan), () => {
            if (this.parts.get(lane) === voice) this.parts.delete(lane);
        });
        this.parts.set(lane, voice);
        return voice;
    }

    private background() {
        if (!this.active) return;
        this.textures?.get('noise');
        this.textures?.get('stones');
        if (this.scene?.sky === 'night') this.voice('crickets', 0.38).loop('crickets', 0.034);
        if (this.scene?.weather === 'rain') this.voice('rain', -0.12).loop('rain', 0.065);
        this.setWater(this.water);
        this.setWind(this.wind);
    }

    /** Знак ветра в модели означает куда дует. Звук приходит с наветренной стороны. */
    setWind(value: number) {
        this.wind = value;
        if (!this.active || !this.output) return;
        const strength = Math.min(1, Math.abs(value) / (this.scene?.maxWind ?? 0.01));
        if (!strength) {
            this.stop('wind');
            return;
        }
        const pan = -Math.sign(value) * (0.36 + 0.44 * strength);
        const level = (0.021 + 0.102 * strength) * (this.scene?.weather === 'sandstorm' ? 1.32 : 1);
        const wind = this.parts.get('wind');
        if (!wind) this.voice('wind', pan).loop('wind', level);
        else {
            const now = this.output.context.currentTime;
            glide(wind.pan, pan, now, 0.32);
            glide(wind.gain, level, now, 0.26);
        }
    }

    /** Близость к воде от 0 до 1. В дождь слышен слабый сток. */
    setWater(proximity: number) {
        this.water = Math.max(0, Math.min(1, proximity));
        if (!this.active || !this.output) return;
        if (!this.water) {
            this.stop('stream');
            return;
        }
        const stream = this.parts.get('stream');
        if (stream) glide(stream.gain, this.water * 0.095, this.output.context.currentTime, 0.3);
        else this.voice('stream', 0.46).loop('stream', this.water * 0.095);
    }

    shot(weapon: EWeaponKind, seconds: number, pan: number) {
        if (!this.active || !this.output) return;
        const bus = this.output;
        const duration = Math.max(0.03, Math.min(20, seconds));
        const start = bus.context.currentTime;
        this.makeRoom(start, 0.53, weapon === EWeaponKind.Cluster ? 0.13 : 0.082);
        glide(bus.gain, 1, start, 0.004);
        if (weapon === EWeaponKind.Heavy) heavyBreak(bus.gain, start, duration);
        const gun = this.voice('gun', pan);
        const trail = this.voice('flight', pan);
        trail.pan.linearRampToValueAtTime(clampPan(-pan), start + duration);
        const length = Math.max(0.04, duration - 0.075);
        switch (weapon) {
            case EWeaponKind.Heavy:
                gun.sound('sine', 0, 0.86, 117, 43, 0.48, 0.064);
                // Третья гармоника держит толчок на динамике без саббаса.
                gun.sound('sine', 0, 0.52, 351, 129, 0.27, 0.106);
                gun.sound('triangle', 0.014, 0.51, 265, 87, 0.16);
                gun.sound('noise', 0, 0.56, 765, 100, 0.46);
                trail.sound('triangle', 0.045, length, 93, 196, 0.051, 0.77, 0.13);
                trail.sound('noise', 0.04, length, 330, 860, 0.156, 0.72, 0.15);
                break;
            case EWeaponKind.Cluster:
                for (let i = 0; i < 3; i++) {
                    const d = i * 0.048;
                    gun.sound('noise', d, 0.18, 4600 - i * 450, 470, 0.39);
                    gun.sound('triangle', d, 0.19, 407 - i * 58, 112, 0.32, 0.12);
                    gun.sound('sine', d, 0.18, 185 - 18 * i, 73, 0.39, 0.15);
                    trail.sound(
                        'sine',
                        d,
                        length,
                        527 + i * 37,
                        1180 - i * 190,
                        0.023,
                        0.69,
                        0.096,
                    );
                }
                break;
            case EWeaponKind.Digger:
                gun.sound('triangle', 0, 0.28, 290, 74, 0.32, 0.22);
                gun.sound('sine', 0.004, 0.43, 112, 61, 0.41, 0.14);
                gun.sound('noise', 0.012, 0.47, 3760, 426, 0.31, 0.18);
                trail.sound('sawtooth', 0.025, length, 119, 53, 0.037, 0.79, 0.08);
                trail.sound('noise', 0.035, length, 1350, 222, 0.13, 0.71, 0.12);
                break;
            default:
                gun.sound('noise', 0, 0.064, 6430, 1600, 0.51);
                gun.sound('sine', 0.003, 0.064, 1540, 716, 0.12);
                gun.sound('triangle', 0.006, 0.35, 314, 105, 0.34, 0.15);
                gun.sound('sine', 0.004, 0.36, 157, 53, 0.43, 0.13);
                gun.sound('noise', 0.048, 0.45, 1170, 181, 0.25);
                trail.sound('sine', 0.045, length, 1230, 462, 0.046, 0.68, 0.092);
                trail.sound('noise', 0.032, length, 660, 2150, 0.125, 0.71, 0.12);
        }
    }

    land() {
        if (!this.active || !this.output) return;
        this.stop('flight');
        glide(this.output.gain, 1, this.output.context.currentTime, 0.002);
    }

    impact(weapon: EWeaponKind, pan: number, focus = 0) {
        if (!this.active) return;
        this.land();
        this.stop('gun');
        const hit = this.voice('impact', pan);
        this.makeRoom(hit.start, focus ? 0.74 : 0.62, focus ? 0.055 : 0.094);
        switch (weapon) {
            case EWeaponKind.Heavy:
                hit.sound('sine', 0, 2.38, 88, 36, 0.46);
                hit.sound('sine', 0.002, 0.64, 264, 108, 0.28, 0.145);
                hit.sound('triangle', 0.008, 1.64, 184, 83, 0.155, 0.09);
                hit.sound('noise', 0, 1.88, 620, 80, 0.55);
                hit.sound('noise', 0.235, 1.93, 386, 142, 0.17, 0.1, 0.11);
                break;
            case EWeaponKind.Cluster:
                // Три настоящих очага приходят со своими координатами и временем.
                hit.sound('noise', 0, 0.38, 3820 - focus * 370, 440, 0.59);
                hit.sound('triangle', 0, 0.41, 253 + 47 * focus, 66, 0.36, 0.107);
                hit.sound('sine', 0.009, 0.47, 126 + 23 * focus, 61, 0.37, 0.086);
                break;
            case EWeaponKind.Digger:
                hit.sound('noise', 0, 0.64, 2890, 338, 0.42, 0.16);
                hit.sound('sine', 0.012, 1.84, 107, 48, 0.32, 0.14);
                hit.sound('triangle', 0.016, 1.02, 321, 144, 0.23, 0.14);
                for (let i = 0; i < 5; i++) {
                    hit.sound('triangle', i * 0.102, 0.235, 260 - i * 24, 79, 0.128 - i * 0.013);
                }
                break;
            default:
                hit.sound('noise', 0, 0.24, 3100, 660, 0.57);
                hit.sound('sine', 0, 0.92, 155, 48, 0.45, 0.046);
                hit.sound('sine', 0.003, 0.45, 310, 96, 0.215, 0.1);
                hit.sound('noise', 0.018, 1.26, 620, 155, 0.61);
                hit.sound('triangle', 0.18, 0.79, 132, 62, 0.115);
        }
        if (focus === 0) this.stones(pan, weapon === EWeaponKind.Heavy ? 1.18 : 0.86);
    }

    /** Часы сцены Knockout от первого очага. Падение башни отвечает
     * звону короны с другого склона. При ничьей нет победителя. */
    knockout(winner: TSide | null) {
        if (!this.active) return;
        const side = winner === 'player' ? 1 : winner === 'enemy' ? -1 : 0;
        const steel = this.voice('turret', 0.63 * side);
        const launch = 0.106;
        const landing = launch + 1.28;
        steel.pan.linearRampToValueAtTime(0.35 * side, steel.start + landing);
        steel.sound('noise', launch, 0.24, 2850, 590, 0.29);
        steel.sound('sine', launch, 0.65, 376, 1220, 0.09, 0.76, 0.045);
        steel.sound('triangle', launch + 0.55, 0.73, 1230, 208, 0.097, 0.86, 0.08);
        steel.sound('noise', launch + 0.7, 0.58, 2580, 680, 0.19, 0.78, 0.17);
        // По мере затухания отскока глухой стук уступает звону металла.
        const clang = (at: number, weight: number, pitch: number) => {
            steel.sound('noise', at, 0.11, 3500, 695, 0.46 * weight);
            steel.sound('triangle', at, 0.24, 243, 76, 0.38 * weight);
            steel.sound('sine', at, 0.44, pitch, pitch * 0.985, 0.22 * weight);
            steel.sound('sine', at, 0.28, pitch * 2.71, pitch * 2.69, 0.1 * weight);
        };
        clang(landing, 1, 392);
        clang(landing + 0.345, 0.68, 523.25);
        clang(landing + 0.345 + 0.175, 0.43, 659.25);
        if (!winner) return;

        const light = this.voice('crown', -0.58 * side);
        for (const [i, pitch] of [784, 1046.5, 1318.5].entries()) {
            const at = 0.82 + i * 0.115;
            light.sound('sine', at, 0.64, pitch, pitch, 0.142, 0, 0.009);
            light.sound('sine', at + 0.025, 0.33, pitch * 2, pitch * 2.006, 0.049);
        }
        if (winner === 'enemy') {
            // Флаг «Ещё?» у левого танка выскакивает на пружине.
            steel.sound('triangle', 1.74, 0.32, 225, 768, 0.132, 0.47, 0.035);
            steel.sound('noise', 1.91, 0.21, 1360, 3710, 0.13);
        }
    }

    private stones(pan: number, scale: number) {
        const rocks = this.voice('stones', pan);
        rocks.pan.linearRampToValueAtTime(clampPan(pan * 0.42), rocks.start + 1.55);
        rocks.sample('stones', 0, 1, 0.112 * scale);
    }

    move(delta: number, slope = 0, pan = -0.5) {
        if (!this.active) return;
        if (delta === 0) this.stop('engine');
        else {
            const engine = this.voice('engine', pan);
            const rate = engine.loop('motor', 0.128, 0.045);
            const length = Math.min(3, Math.max(0.25, Math.abs(delta) / 120));
            rate.setValueAtTime(0.69, engine.start);
            rate.linearRampToValueAtTime(1.19, engine.start + 0.16);
            rate.linearRampToValueAtTime(0.88, engine.start + length);
            engine.pan.linearRampToValueAtTime(
                clampPan(pan + Math.sign(delta) * 0.35),
                engine.start + length,
            );
            // Ограничение для источников событий, не передающих конец манёвра.
            engine.fadeAfter(length + 0.32);
        }
        this.creak(slope, pan);
    }

    creak(slope: number, pan: number) {
        if (!this.active || !this.output || Math.abs(slope) < 0.17) return;
        const now = this.output.context.currentTime;
        if (now - this.lastCreak < 1.1) return;
        this.lastCreak = now;
        const spring = this.voice('suspension', pan);
        spring.sound('triangle', 0, 0.26, 403, 227, 0.057, 0.23, 0.033);
        spring.sound('noise', 0.019, 0.31, 1110, 345, 0.075, 0.29);
        spring.sound('sine', 0.19, 0.25, 145, 98, 0.048);
    }

    reply(mood: TMood, text: string) {
        if (!this.active || !text.trim()) return;
        const bot = this.voice('speech', 0.42);
        // Печать ChatBubble — 35 мс за символ, максимум 60% от трёх секунд.
        const step = Math.min(0.035, 1.8 / text.length);
        const stride = Math.max(3, Math.ceil(0.105 / step));
        const count = Math.ceil(text.length / stride);
        for (let i = 0; i < count; i++) {
            const part = text.slice(i * stride, (i + 1) * stride);
            if (!part.trim()) continue;
            const progress = i / Math.max(1, count - 1);
            const start = 0.032 + i * stride * step;
            if (mood === 'happy') {
                bot.sample('bright', start, 0.97 + progress * 0.48 + (i % 2) * 0.21, 0.107);
            } else if (mood === 'angry') {
                bot.sample('rough', start, 1.14 - progress * 0.28 + (i % 2) * 0.08, 0.121);
            } else {
                if (count > 3 && i === 1) continue;
                bot.sample(
                    'nasal',
                    start,
                    progress < 0.7 ? 1.32 - progress * 0.72 : 1.04 + progress * 0.21,
                    0.086,
                );
            }
        }
    }

    drone(stage: 'buzz' | 'dive' | 'down') {
        if (!this.active) return;
        const drone = this.voice('drone', 0.46);
        if (stage === 'down') {
            drone.sound('noise', 0, 0.54, 3640, 180, 0.34);
            drone.sound('triangle', 0.012, 0.83, 730, 58, 0.125);
        } else {
            const dive = stage === 'dive';
            const seconds = dive ? 0.78 : 2.6;
            drone.pan.linearRampToValueAtTime(-0.43, drone.start + seconds);
            for (const f of [171, 178])
                drone.sound('sawtooth', 0, seconds, f, dive ? 890 : f + 18, 0.038, 0.82, 0.085);
        }
    }

    cover(stage: 'build' | 'crack' | 'collapse') {
        if (!this.active) return;
        const wall = this.voice('cover', -0.39);
        if (stage === 'build') {
            for (let i = 0; i < 4; i++) {
                wall.sound('triangle', 0.15 * i, 0.22, 181 + i * 42, 104, 0.14);
                wall.sound('noise', 0.15 * i, 0.09, 1210, 680, 0.21);
            }
        } else if (stage === 'crack') {
            wall.sound('noise', 0, 0.13, 4420, 890, 0.45);
            wall.sound('triangle', 0.052, 0.114, 832, 346, 0.12);
        } else {
            wall.sound('noise', 0, 1.09, 2050, 159, 0.47, 0.12);
            wall.sound('triangle', 0.03, 0.86, 117, 42, 0.22);
            this.stones(-0.38, 1.13);
        }
    }
}
