import { musicLocale, sharedSound, type TMusicSettingsPort } from './music-settings';
import { AUDIO_TEXT, type TMusicMessage } from './audio.messages';
import { WorldSound } from './world-sound';
import { prepareRise } from './music-fx';
import { createStore } from 'zustand/vanilla';
import { beatPhase, nextBeat, type TBeatGrid } from './music-clock';
import { glide, LAYERS, MusicMixer, musicBus } from './music-mixer';
import {
    HOME,
    TRACKS,
    DEFAULT_SETTINGS,
    nextChoice,
    pickTrack,
    type TMusicChoice,
    type TMusicSettings,
    type TMusicEvent,
    type TTrack,
    type TScene,
} from './music';
import { localPlaylist, readSettings, saveSettings } from './music-storage';

type TRecord = TTrack | 'local';
type TDeck = TBeatGrid & {
    key: TRecord;
    file?: File;
    mixer?: MusicMixer;
    media?: HTMLAudioElement;
    channel: GainNode;
    stop: (at: number) => void;
};

type TPanel = {
    settings: TMusicSettings;
    files: File[];
    scene: TScene;
    playing?: TRecord;
    error?: TMusicMessage;
    locale: 'ru' | 'en';
    paused: boolean;
};

function stream(url: string, cue: number, signal: AbortSignal) {
    return new Promise<HTMLAudioElement>((resolve, reject) => {
        const media = new Audio();
        media.preload = 'auto';
        const clear = () => {
            media.oncanplay = media.onerror = media.onloadedmetadata = null;
            media.ontimeupdate = media.onended = null;
            media.pause();
            media.removeAttribute('src');
            media.load();
            if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        };
        signal.addEventListener(
            'abort',
            () => {
                clear();
                reject(signal.reason);
            },
            { once: true },
        );
        media.onerror = () => {
            reject(new Error('Не удалось открыть аудиофайл'));
        };
        media.onloadedmetadata = () => {
            if (cue) media.currentTime = cue;
        };
        media.oncanplay = () => resolve(media);
        media.src = url;
    });
}

/** Сессия живёт столько же, сколько AudioContext. Никаких ссылок на React или Canvas. */
export class MusicSet {
    readonly world = new WorldSound();
    readonly panel = createStore<TPanel>(() => ({
        settings: DEFAULT_SETTINGS,
        locale: 'ru',
        files: [],
        scene: HOME,
        paused: false,
    }));
    private bus?: AudioNode;
    private analyser?: AnalyserNode;
    private readonly samples = new Float32Array(512);
    private deck?: TDeck;
    private outgoing?: TBeatGrid;
    private loading?: AbortController;
    private timer?: ReturnType<typeof setInterval>;
    private disabled = false;
    private reducedMotion = false;
    private kids = false;
    private aiming = false;
    private filesVersion = 0;
    private port?: TMusicSettingsPort;

    bindSettings(port: TMusicSettingsPort) {
        this.port = port;
        const apply = () => {
            const settings = port.getPlayerSettings();
            const before = this.panel.getState().settings;
            const next = { ...sharedSound(settings), localIndex: before.localIndex };
            this.panel.setState({
                settings: next,
                locale: musicLocale(settings.locale, navigator.languages),
            });
            if (next.choice !== before.choice || next.musicOn !== before.musicOn) void this.sync();
        };
        apply();
        const off = port.subscribePlayerSettings(apply);
        return () => {
            off();
            this.port = undefined;
        };
    }

    languageChanged() {
        const languages = navigator.languages.length ? navigator.languages : [navigator.language];
        let saved;
        try {
            saved = document.cookie.match(/(?:^|;\s*)pt-locale=(ru|en)(?:;|$)/)?.[1];
        } catch {
            // Встроенный браузер может закрыть доступ к cookie.
        }
        const explicit = new URLSearchParams(location.search).get('lang') ?? saved;
        const choice = explicit === 'en' || explicit === 'ru' ? explicit : 'auto';
        this.panel.setState({
            locale: musicLocale(this.port?.getPlayerSettings().locale ?? choice, languages),
        });
    }

    async restore() {
        const local = readSettings();
        this.panel.setState({
            settings: this.port
                ? { ...sharedSound(this.port.getPlayerSettings()), localIndex: local.localIndex }
                : local,
        });
        this.languageChanged();
        const version = this.filesVersion;
        try {
            const files = await localPlaylist();
            if (version !== this.filesVersion) return;
            this.panel.setState({ files });
            if (this.panel.getState().settings.choice === 'local') {
                if (files.length) void this.sync();
                else this.choose('auto');
            }
        } catch {
            if (
                version === this.filesVersion &&
                this.panel.getState().settings.choice === 'local'
            ) {
                this.choose('auto');
                this.panel.setState({
                    error: AUDIO_TEXT.restoreError,
                });
            }
        }
    }

    async replaceFiles(files: File[]) {
        const version = ++this.filesVersion;
        this.panel.setState({ files });
        this.configure({ choice: files.length ? 'local' : 'auto', localIndex: 0 });
        try {
            await localPlaylist(files);
        } catch {
            if (version === this.filesVersion) {
                this.panel.setState({
                    error: files.length ? AUDIO_TEXT.saveError : AUDIO_TEXT.clearError,
                });
            }
        }
    }

    connect(output: GainNode) {
        if (this.bus) return;
        const ctx = output.context;
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = this.samples.length;
        this.analyser.connect(output);
        this.bus = musicBus(this.analyser);
        prepareRise(ctx);
        this.timer = setInterval(() => this.deck?.mixer?.fill(ctx.currentTime), 8000);
        void this.sync();
    }

    disconnect() {
        this.world.disconnect();
        clearInterval(this.timer);
        this.loading?.abort();
        this.deck?.stop(this.bus?.context.currentTime ?? 0);
        this.deck = undefined;
        this.outgoing = undefined;
        this.bus?.disconnect();
        this.analyser?.disconnect();
        this.analyser = undefined;
        this.bus = undefined;
        this.panel.setState({ playing: undefined });
    }

    configure(update: Partial<TMusicSettings>) {
        const previous = this.panel.getState().settings;
        const settings = { ...previous, ...update };
        this.panel.setState({ settings });
        saveSettings(settings, !!this.port);
        this.port?.patchPlayerSettings(sharedSound(settings));
        if (
            settings.choice !== previous.choice ||
            'localIndex' in update ||
            settings.musicOn !== previous.musicOn
        )
            void this.sync(!previous.musicOn && settings.musicOn);
    }

    choose(choice: TMusicChoice) {
        this.configure({
            choice,
            musicOn: true,
            localIndex: this.panel.getState().settings.localIndex,
        });
    }

    next() {
        const { settings, scene, files } = this.panel.getState();
        const key = pickTrack(settings.choice, scene);
        if (key === 'local' && files.length) {
            this.configure({ localIndex: (settings.localIndex + 1) % files.length });
        } else {
            this.choose(nextChoice(key));
        }
    }

    locate(scene: TScene) {
        const before = this.panel.getState().scene;
        if (!this.kids) this.world.enter(scene);
        this.panel.setState({ scene, paused: false });
        this.aiming = false;
        // Повторный бой после срыва плёнки начинает фразу в нормальном темпе.
        void this.sync(true, before.outcome === 'defeat' && !!this.deck?.mixer);
    }

    setReducedMotion(reduced: boolean) {
        this.reducedMotion = reduced;
    }

    // В детском режиме собственное сопровождение. Его эффекты и общий
    // выключатель по-прежнему работают через AudioEngine.
    setKids(kids: boolean) {
        if (this.kids === kids) return;
        this.kids = kids;
        if (kids) {
            this.world.leave();
            this.loading?.abort();
            if (this.deck) {
                const now = this.deck.channel.context.currentTime;
                glide(this.deck.channel.gain, 0, now, 0.007);
                this.deck.stop(now + 0.06);
                this.deck = undefined;
                this.outgoing = undefined;
            }
            this.panel.setState({ playing: undefined });
        } else {
            this.world.enter(this.panel.getState().scene);
            void this.sync();
        }
    }

    pause(paused: boolean) {
        this.panel.setState({ paused });
    }

    silence(disabled: boolean) {
        this.disabled = disabled;
        this.updateMedia();
    }

    private updateMedia() {
        const { paused, settings } = this.panel.getState();
        const deck = this.deck;
        if (!deck?.media) return;
        if (this.disabled || paused || !settings.musicOn) {
            deck.media.pause();
        } else if (deck.media.paused) {
            void deck.media.play().catch(() => {
                if (this.deck === deck && !this.disabled && !this.panel.getState().paused) {
                    this.panel.setState({
                        error: AUDIO_TEXT.retry,
                    });
                }
            });
        }
    }

    private async sync(changeScene = false, restart = false) {
        const { scene, files, settings } = this.panel.getState();
        const bus = this.bus;
        this.loading?.abort();
        this.loading = undefined;
        if (this.kids || !bus || !settings.musicOn) return this.updateMedia();
        const ctx = bus.context;
        const key = pickTrack(settings.choice, scene);
        const file =
            key === 'local' && files.length ? files[settings.localIndex % files.length] : undefined;
        if (key === 'local' && !file) return;
        const previous = this.deck;
        this.panel.setState({ error: undefined });
        if (previous?.key === key && previous.file === file && !restart) {
            if (changeScene) {
                previous.mixer?.scene(scene, ctx.currentTime);
                if (previous.media) glide(previous.channel.gain, 1, ctx.currentTime);
            }
            this.updateMedia();
            return;
        }

        const controller = new AbortController();
        const { signal } = controller;
        this.loading = controller;
        try {
            const info = key === 'local' ? null : TRACKS[key];
            const layered = info?.file.includes('{layer}');
            const buffers =
                layered && info
                    ? await Promise.all(
                          LAYERS.map(async (layer) => {
                              const res = await fetch(info.file.replace('{layer}', layer), {
                                  signal,
                              });
                              if (!res.ok) throw new Error('Нет дорожки');
                              return ctx.decodeAudioData(await res.arrayBuffer());
                          }),
                      )
                    : null;
            const media = !layered
                ? await stream(
                      file ? URL.createObjectURL(file) : info!.file,
                      info && 'cue' in info ? info.cue : 0,
                      signal,
                  )
                : undefined;
            if (signal.aborted) return;
            const channel = ctx.createGain();
            // Оригиналы проходят без окраски и лимитера синтезатора.
            channel.connect(media && this.analyser ? this.analyser : bus);
            const start = previous
                ? nextBeat(previous, ctx.currentTime + 0.025)
                : ctx.currentTime + 0.02;
            const bpm = info?.bpm ?? 120;
            const mixer = buffers ? new MusicMixer(channel, start, bpm, buffers) : undefined;
            if (mixer) {
                mixer.scene(this.panel.getState().scene, start);
                if (this.aiming && !this.panel.getState().scene.outcome)
                    mixer.event({ type: 'aim' }, start);
            }
            if (media) {
                // Поток стартует сразу. Буфер задержки сохраняет первые ноты,
                // пока на предыдущем треке заканчивается неполная доля.
                const delay = ctx.createDelay();
                delay.delayTime.value = Math.max(0, start - ctx.currentTime);
                (ctx as AudioContext)
                    .createMediaElementSource(media)
                    .connect(delay)
                    .connect(channel);
                media.loop = !file || files.length === 1;
                if (!media.loop) {
                    const advance = () => {
                        if (this.deck?.media !== media || this.loading) return;
                        media.ontimeupdate = media.onended = null;
                        this.next();
                    };
                    media.ontimeupdate = () => {
                        if (media.duration > 1 && media.duration - media.currentTime < 0.8)
                            advance();
                    };
                    media.onended = advance;
                }
            }
            const gain = info && 'gain' in info ? info.gain : file && this.aiming ? 0.64 : 1;
            channel.gain.value = 0;
            channel.gain.setTargetAtTime(gain, start, previous ? 0.048 : 0.006);
            const stop = (at: number) => {
                mixer?.stop(at);
                if (media) {
                    media.ontimeupdate = media.onended = null;
                    setTimeout(() => controller.abort(), Math.max(0, at - ctx.currentTime) * 1000);
                }
            };
            if (previous && ctx.currentTime >= previous.start) {
                this.outgoing = { start: previous.start, beat: previous.beat };
            }
            this.deck = { key, file, channel, mixer, media, start, beat: 60 / bpm, stop };
            this.loading = undefined;
            if (previous) {
                glide(previous.channel.gain, 0, start, 0.065);
                previous.stop(start + 0.5);
            }
            this.panel.setState({ playing: key });
            this.updateMedia();
        } catch {
            if (signal.aborted) return;
            controller.abort();
            this.loading = undefined;
            this.panel.setState({
                error: AUDIO_TEXT.unavailable,
            });
        }
    }

    event(event: TMusicEvent) {
        const { scene, settings } = this.panel.getState();
        if (this.kids || scene.place !== 'battle' || scene.outcome) return;
        const deck = this.deck;
        if (event.type === 'aim' && this.aiming) return;
        if (
            event.type === 'aim' ||
            event.type === 'bot' ||
            event.type === 'shot' ||
            event.type === 'cancel'
        ) {
            this.aiming = event.type === 'aim';
        }
        if (deck) {
            const now = deck.channel.context.currentTime;
            if (deck.file) {
                if (
                    event.type === 'aim' ||
                    event.type === 'impact' ||
                    event.type === 'bot' ||
                    event.type === 'cancel' ||
                    event.type === 'land'
                ) {
                    glide(deck.channel.gain, event.type === 'aim' ? 0.64 : 1, now, 0.11);
                }
            } else if (
                !this.disabled ||
                event.type === 'impact' ||
                event.type === 'defeat' ||
                event.type === 'land'
            ) {
                deck.mixer?.event(event, now);
            }
        }
        const update =
            event.type === 'health'
                ? { ...scene, low: event.low }
                : event.type === 'victory' || event.type === 'defeat' || event.type === 'draw'
                  ? { ...scene, outcome: event.type }
                  : null;
        if (update) {
            this.panel.setState({ scene: update });
            if (pickTrack(settings.choice, update) !== pickTrack(settings.choice, scene)) {
                void this.sync();
            }
        }
    }

    hasLayers() {
        return !this.disabled && !!this.deck?.mixer;
    }

    private silent() {
        const { paused, settings, scene } = this.panel.getState();
        return (
            this.reducedMotion ||
            this.disabled ||
            paused ||
            !settings.musicOn ||
            settings.volume === 0 ||
            (scene.outcome === 'defeat' && !!this.deck?.mixer)
        );
    }

    phase() {
        if (this.silent() || !this.deck) return 0;
        const now = this.deck.channel.context.currentTime;
        const grid = this.outgoing && now < this.deck.start ? this.outgoing : this.deck;
        return beatPhase(grid, now);
    }

    level() {
        if (this.silent() || !this.analyser || !this.deck) return 0;
        this.analyser.getFloatTimeDomainData(this.samples);
        let sum = 0;
        for (let i = 0; i < this.samples.length; i++) sum += this.samples[i] ** 2;
        return Math.min(1, Math.sqrt(sum / this.samples.length) * 3);
    }
}

export const musicSet = new MusicSet();
