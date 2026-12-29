import { getAudioEngine, musicSet, HOME } from '@/shared/lib/audio';
import { DEFAULT_WORLD, EWeaponKind, type TWorld } from '@/shared/model';
import { loadWorldArt } from '../battle-worlds';
import type { TTankSkinId } from '@/entities/tank-skins';
import { hullWidth } from '../wow/tank-art';
import { loadHeroParts } from '../wow/hero-atlas';
import { useGameStore } from '../../model/game.store';
import { MenuArt, LOGO_IMPACT } from './menu-art';
import { smooth } from './composition';

async function wordmark() {
    const logo = new Image();
    logo.src = '/home/wordmark.webp';
    await logo.decode();
    return logo;
}

/** Холст отделён от модели боя. При переходе он доживает до первого
 * настоящего кадра арены и затем освобождает все свои ресурсы. */
export class MenuScene {
    private readonly canvas = document.createElement('canvas');
    private readonly ctx = this.canvas.getContext('2d', { alpha: false })!;
    private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    private readonly listeners = new AbortController();
    private readonly observer = new ResizeObserver(() => this.resize());
    private readonly audio = getAudioEngine().menu;
    private readonly art: MenuArt;
    private raf = 0;
    private lastTime = 0;
    private time = 0;
    private transfer = -1;
    private reveal = -1;
    private scene?: HTMLCanvasElement;
    private targetX = 0.27;
    private targetY = 0.62;
    private combatScale = 4;
    private pulse = 0;
    private fallback = 0;
    private world: TWorld = DEFAULT_WORLD;

    static async mount(host: HTMLElement, skinId: TTankSkinId, signal: AbortSignal) {
        const [sheet, logo] = await Promise.all([loadHeroParts(), wordmark()]);
        if (!sheet || signal.aborted || !host.isConnected) return;
        return new MenuScene(host, skinId, sheet, logo);
    }

    private constructor(
        private readonly host: HTMLElement,
        id: TTankSkinId,
        sheet: HTMLImageElement,
        logo: HTMLImageElement,
    ) {
        this.art = new MenuArt(sheet, logo, this.motion.matches, (stage, pan, duration) => {
            if (document.querySelector('dialog[open]')) return;
            if (stage === 'track') this.audio.move(26, 0);
            else if (stage === 'fire') this.audio.shot(EWeaponKind.HighExplosive, duration, pan);
            else this.audio.impact(EWeaponKind.HighExplosive, pan);
        });
        this.art.select(id, 0, 0);
        const { signal } = this.listeners;
        this.canvas.setAttribute('aria-hidden', 'true');
        this.canvas.dataset.world = DEFAULT_WORLD;
        this.canvas.style.cssText =
            'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
        this.resize();
        this.host.appendChild(this.canvas);
        this.audio.enter({ ...HOME, place: 'battle', sky: 'night' });
        this.audio.setWind(0.0035);
        this.observer.observe(host);
        window.addEventListener('pointermove', this.point, { passive: true, signal });
        document.addEventListener('visibilitychange', this.update, { signal });
        this.motion.addEventListener(
            'change',
            () => {
                this.art.setReduced(this.motion.matches);
                this.update();
            },
            { signal },
        );
        this.update();
    }

    private point = (event: PointerEvent) => {
        if (this.transfer >= 0 || this.motion.matches || event.pointerType === 'touch') return;
        this.art.aim(
            (event.clientX / window.innerWidth) * 2 - 1,
            (event.clientY / window.innerHeight) * 2 - 1,
        );
    };

    private resize() {
        if (this.transfer >= 0) return;
        const w = this.host.clientWidth,
            h = this.host.clientHeight;
        if (!w || !h) return;
        const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2350000 / (w * h)));
        if (
            this.art.layout?.width === w &&
            this.art.layout.height === h &&
            this.canvas.width === Math.round(w * ratio)
        )
            return;
        this.canvas.width = Math.round(w * ratio);
        this.canvas.height = Math.round(h * ratio);
        this.ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
        this.art.resize(w, h);
        const { logoX, logoWidth, logoY, logoHeight } = this.art.layout;
        const hitbox = this.host.parentElement?.style;
        hitbox?.setProperty('--sign-left', logoX + 'px');
        hitbox?.setProperty('--sign-top', logoY + 'px');
        hitbox?.setProperty('--sign-width', logoWidth + 'px');
        hitbox?.setProperty('--sign-height', logoHeight + 'px');
        this.art.draw(this.ctx, this.time, 0);
    }

    private update = () => {
        cancelAnimationFrame(this.raf);
        this.lastTime = 0;
        if (document.hidden) return;
        if (this.motion.matches) {
            if (this.transfer >= 0) this.destroy();
            else this.art.draw(this.ctx, this.time, 0);
        } else this.raf = requestAnimationFrame(this.tick);
    };

    private tick = (now: number) => {
        if (this.transfer >= 0 && this.scene && !this.scene.isConnected) {
            this.destroy();
            return;
        }
        this.raf = requestAnimationFrame(this.tick);
        const delta = this.lastTime ? now - this.lastTime : 0;
        if (this.lastTime && delta < (this.transfer >= 0 ? 12 : 30)) return;
        this.lastTime = now;
        this.time += Math.min(delta, 90);
        const energy = musicSet.level();
        const beat = 1 - musicSet.phase();
        this.pulse += (energy * (0.35 + 0.65 * beat * beat) - this.pulse) * 0.34;
        const age = this.transfer < 0 ? 0 : this.time - this.transfer;
        if (this.reveal < 0 || this.time - this.reveal < 140)
            this.art.draw(this.ctx, this.time, this.pulse, smooth((age - LOGO_IMPACT - 120) / 720));
        if (age > LOGO_IMPACT + 540) this.arrive();
    };

    private arrive() {
        if (!this.scene) {
            const field = useGameStore.getState().battleField;
            const arena = document.querySelector<HTMLCanvasElement>('canvas.game-canvas');
            if (!arena || !field || !arena.width) return;
            this.scene = arena;
            this.reveal = this.time;
            // Единственное чтение координат при передаче камеры. Если точка
            // недоступна, сходимся к обычной позиции на левой четверти поля.
            const tank = window.__gameDebug?.getSnapshot()?.player;
            if (tank && field.width > 0 && field.height > 0) {
                this.targetX = (tank.x + tank.width * 0.5) / field.width;
                this.targetY = (tank.y + tank.height * 0.48) / field.height;
                this.combatScale = Math.min(
                    6.6,
                    (this.art.layout.hull * 2.24) / hullWidth(tank.width),
                );
            }
        }
        const { width: w, height: h } = this.art.layout;
        const t = (this.time - this.reveal) / 630;
        const k = 1 - smooth(t);
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = smooth(t / 0.21);
        ctx.imageSmoothingEnabled = false;
        ctx.translate(
            w * (this.targetX + (0.5 - this.targetX) * k),
            h * (this.targetY + (0.5 - this.targetY) * k),
        );
        const scale = 1 + (this.combatScale - 1) * k;
        ctx.scale(scale, scale);
        ctx.translate(-w * this.targetX, -h * this.targetY);
        ctx.drawImage(this.scene, 0, 0, w, h);
        ctx.restore();
        if (t > 0.72) this.canvas.style.opacity = String(1 - smooth((t - 0.72) / 0.28));
        if (t >= 1) this.destroy();
    }

    challenge() {
        this.art.challenge(this.time);
    }

    async selectWorld(world: TWorld) {
        if (this.world === world || this.transfer >= 0) return;
        this.world = world;
        const art = await loadWorldArt(world);
        // Запоздалый модуль не должен подменять новый выбор или летящий
        // к логотипу снаряд. Старый кадр остаётся виден до готовности.
        if (this.listeners.signal.aborted || this.world !== world || this.transfer >= 0) return;
        this.art.show(art, this.time);
        this.art.draw(this.ctx, this.time, this.pulse);
        this.canvas.dataset.world = art?.world ?? DEFAULT_WORLD;
        this.audio.enter({ ...HOME, world, place: 'battle', sky: 'night' });
        this.audio.setWind(0.0035);
    }

    select(id: TTankSkinId, direction: number) {
        if (this.transfer >= 0) return;
        this.art.select(id, this.time, this.motion.matches ? 0 : direction);
        if (this.motion.matches) this.art.draw(this.ctx, this.time, 0);
    }

    depart(u = 0.5, v = 0.63) {
        if (this.transfer >= 0 || this.motion.matches || !this.art.layout) return;
        this.transfer = this.time;
        this.art.launch(this.time, u, v);
        this.observer.disconnect();
        this.canvas.style.cssText =
            'position:fixed;inset:0;width:100%;height:100%;z-index:90;touch-action:none;';
        document.body.appendChild(this.canvas);
        window.addEventListener('popstate', () => this.destroy(), {
            signal: this.listeners.signal,
        });
        window.addEventListener(
            'keydown',
            (event) => {
                if (event.key === 'Escape') {
                    this.destroy();
                    return;
                }
                if (
                    [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(
                        event.key,
                    )
                ) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                }
            },
            { capture: true, signal: this.listeners.signal },
        );
        // Ошибка перехода или вкладка, ушедшая в фон, не оставят заслонку перед сайтом.
        this.fallback = window.setTimeout(() => this.destroy(), 4200);
    }

    release() {
        if (this.transfer < 0) this.destroy();
    }

    private destroy() {
        cancelAnimationFrame(this.raf);
        clearTimeout(this.fallback);
        this.listeners.abort();
        this.observer.disconnect();
        this.canvas.remove();
        this.audio.leave();
    }
}
