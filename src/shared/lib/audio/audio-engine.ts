import { MUSIC_SOURCES, MUSIC_VOLUME, SFX_SOURCES, SFX_VOLUME } from './audio-assets';
import { musicSet, type MusicSet } from './music-set';
import { glide, musicBus } from './music-mixer';
import { WorldSound } from './world-sound';
import { HOME } from './music';
import type { TMusicTrack, TSfxName } from './t-audio';

type TAudioContextCtor = typeof AudioContext;
type TWindowWithWebkitAudio = Window &
    typeof globalThis & {
        webkitAudioContext?: TAudioContextCtor;
    };

function resolveAudioContextCtor(): TAudioContextCtor | undefined {
    if (typeof window === 'undefined') return undefined;
    const w = window as TWindowWithWebkitAudio;
    // Safari до 14.1 отдаёт только префиксный webkitAudioContext.
    return window.AudioContext ?? w.webkitAudioContext;
}

// Начальное состояние до подключения общего профиля и для автономного движка.
const MUTE_STORAGE_KEY = 'audio-mute';

function readMutedFromStorage(): boolean {
    try {
        return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

/**
 * Аудио-движок на WebAudio: декодирует буферы через AudioContext, играет
 * одноразовые эффекты боя (fire/hit/miss) и зацикленную музыку сцены
 * (меню/бой) с переключением при навигации.
 *
 * Устойчив к SSR и окружениям без WebAudio (тесты, старые браузеры): при
 * отсутствии AudioContext все методы — no-op, ничего не бросают. Контекст
 * приложения разблокируется лениво в AudioUnlock. До этого момента события
 * меняют только состояние, без запросов за звуком.
 */
export class AudioEngine {
    // Короткое перекрытие двух сцен при наезде камеры. Выстрел по
    // вывеске не занимает каналы оружия и реплик настоящего матча.
    readonly menu = new WorldSound();
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private musicGain: GainNode | null = null;
    private musicInput: GainNode | null = null;
    private sfxGain: GainNode | null = null;
    private readonly buffers = new Map<string, AudioBuffer>();
    private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
    private currentMusic: TMusicTrack | null = null;
    private musicSource: AudioBufferSourceNode | null = null;
    private muted: boolean;

    private hidden = false;
    private unlocked = false;
    private suspending = false;

    constructor(private readonly site?: MusicSet) {
        // Инициализируем mute из сохранённого состояния при создании синглтона —
        // так mute применяется на любой странице (в т.ч. меню), а не только там,
        // где смонтирован хук useMuteState с кнопкой.
        this.muted = readMutedFromStorage();
        site?.panel.subscribe((current, previous) => {
            if (current.scene.place === 'battle' && previous.scene.place !== 'battle')
                this.menu.stopAmbience();
            if (previous.settings !== current.settings || previous.paused !== current.paused) {
                this.applyLevels();
            }
        });
    }

    private ensureContext(): AudioContext | null {
        if (this.ctx) return this.ctx;
        const Ctor = resolveAudioContextCtor();
        if (!Ctor) return null;

        let ctx: AudioContext;
        try {
            ctx = new Ctor();
        } catch {
            return null;
        }
        const masterGain = ctx.createGain();
        masterGain.gain.value = this.muted ? 0 : 1;
        // Даже на полной громкости сумма удара и WAV взрыва остаётся ниже 0 dBFS.
        masterGain.connect(this.site ? musicBus(ctx.destination, 0.82, 0.94) : ctx.destination);

        const musicGain = ctx.createGain();
        musicGain.gain.value = MUSIC_VOLUME;
        musicGain.connect(masterGain);

        const sfxGain = ctx.createGain();
        sfxGain.gain.value = SFX_VOLUME;
        sfxGain.connect(masterGain);

        this.ctx = ctx;
        this.masterGain = masterGain;
        this.musicGain = musicGain;
        this.sfxGain = sfxGain;
        this.applyLevels();
        if (this.site) {
            // Удар ненадолго освобождает место в миксе, сохраняя
            // независимыми выключатель музыки и огибающие её слоёв.
            this.musicInput = ctx.createGain();
            this.musicInput.connect(musicGain);
            this.site.world.connect(sfxGain, this.musicInput.gain);
            const ambience = ctx.createGain();
            ambience.gain.value = 0.5;
            ambience.connect(sfxGain);
            this.menu.connect(ambience);
        }
        return ctx;
    }

    /** Возобновить контекст (браузер держит его suspended до жеста пользователя). */
    async resume(): Promise<void> {
        this.unlocked = true;
        const ctx = this.ensureContext();
        if (this.site && (this.hidden || this.site.panel.getState().paused)) {
            if (this.musicInput) this.site.connect(this.musicInput);
            return;
        }
        if (ctx && ctx.state === 'suspended') {
            await ctx.resume().catch(() => {
                // разблокировка не удалась — попробуем на следующем жесте
            });
        }
        if (ctx && this.musicInput && this.site) this.site.connect(this.musicInput);
    }

    setHidden(hidden: boolean) {
        this.hidden = hidden;
        this.applyLevels();
    }

    private applyLevels() {
        const site = this.site;
        if (!site) return;
        const { settings, paused } = site.panel.getState();
        const silent = this.muted || this.hidden || paused || (!settings.musicOn && !settings.fxOn);
        site.silence(silent || !settings.musicOn || !settings.volume);
        // При паузе или скрытии вкладки замирают и часы голосов. Удалять их
        // здесь нельзя: пропадут свист в полёте и отложенные отскоки башни.
        const effects = !this.muted && settings.fxOn && settings.volume > 0;
        site.world.setEnabled(effects);
        this.menu.setEnabled(effects);
        if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
        const now = this.ctx.currentTime;
        glide(this.masterGain.gain, silent ? 0 : settings.volume, now, 0.003);
        glide(this.musicGain.gain, settings.musicOn ? 1 : 0, now, 0.012);
        glide(this.sfxGain.gain, settings.fxOn ? SFX_VOLUME : 0, now, 0.005);
        if (this.hidden || paused) {
            if (this.suspending) return;
            this.suspending = true;
            void this.ctx.suspend().catch(() => {});
        } else if (this.unlocked && (this.suspending || this.ctx.state === 'suspended')) {
            this.suspending = false;
            void this.ctx.resume().catch(() => {});
        }
    }

    private loadBuffer(url: string): Promise<AudioBuffer | null> {
        const ctx = this.ensureContext();
        if (!ctx) return Promise.resolve(null);

        const cached = this.buffers.get(url);
        if (cached) return Promise.resolve(cached);

        const inflight = this.loading.get(url);
        if (inflight) return inflight;

        const promise = (async () => {
            try {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const raw = await res.arrayBuffer();
                const buffer = await ctx.decodeAudioData(raw);
                this.buffers.set(url, buffer);
                return buffer;
            } catch (err) {
                // Деградируем тихо (звук опционален), но оставляем след для отладки.
                console.warn(`[audio] не удалось загрузить ${url}:`, err);
                return null;
            } finally {
                this.loading.delete(url);
            }
        })();

        this.loading.set(url, promise);
        return promise;
    }

    private silentEffects() {
        if (!this.site) return false;
        const { settings, paused } = this.site.panel.getState();
        return (
            !this.unlocked ||
            this.hidden ||
            this.muted ||
            paused ||
            !settings.fxOn ||
            settings.volume === 0
        );
    }

    /** Если во время загрузки уже открылась пауза, не ставим старый звук в очередь. */
    async playSfx(name: TSfxName): Promise<void> {
        if (this.silentEffects()) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.sfxGain) return;
        if (!this.site) void this.resume();
        const buffer = await this.loadBuffer(SFX_SOURCES[name]);
        if (!buffer || this.silentEffects()) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.sfxGain);
        source.start(0);
    }

    /** Переключить фоновую музыку. Повторный вызов того же трека игнорируется. */
    async playMusic(track: TMusicTrack): Promise<void> {
        // В приложении это сигнал смены сцены. Самостоятельный экземпляр
        // оставляет API прямого воспроизведения одной записи без пульта.
        if (this.site) {
            this.site.locate({ ...HOME, place: track, classic: track === 'battle' });
            return;
        }
        if (this.currentMusic === track) return;
        this.currentMusic = track;

        const ctx = this.ensureContext();
        if (!ctx || !this.musicGain) return;

        this.stopMusicSource();
        const buffer = await this.loadBuffer(MUSIC_SOURCES[track]);
        if (!buffer) {
            // Загрузка сорвалась (транзиентный сбой fetch/decode) — сбрасываем
            // currentMusic, иначе ранний return выше навсегда отсёк бы повтор.
            if (this.currentMusic === track) this.currentMusic = null;
            return;
        }
        // Пока грузился буфер, сцена могла смениться снова — не перебиваем новый трек.
        if (this.currentMusic !== track) return;

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(this.musicGain);
        source.start(0);
        this.musicSource = source;
    }

    /** Полностью остановить музыку (напр. при выходе из игры). */
    stopMusic(): void {
        this.site?.disconnect();
        this.currentMusic = null;
        this.stopMusicSource();
    }

    private stopMusicSource(): void {
        if (!this.musicSource) return;
        try {
            this.musicSource.stop();
        } catch {
            // источник мог ещё не стартовать — disconnect ниже всё равно освободит узел
        }
        this.musicSource.disconnect();
        this.musicSource = null;
    }

    /** Глушит весь звук разом через master-gain (состояние переживает переключения). */
    setMuted(muted: boolean): void {
        this.muted = muted;
        if (this.site) return this.applyLevels();
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
        }
    }

    isMuted(): boolean {
        return this.muted;
    }

    /** Детская сцена со своим миксом. Общие громкость, тишина и пауза
     * вкладки действуют и здесь. Вызывать только по жесту взрослого. */
    kidsOutput(): AudioNode | null {
        void this.resume();
        return this.masterGain;
    }
}

let engine: AudioEngine | null = null;

/** Единый экземпляр движка на всё приложение. */
export function getAudioEngine(): AudioEngine {
    if (!engine) engine = new AudioEngine(musicSet);
    return engine;
}
