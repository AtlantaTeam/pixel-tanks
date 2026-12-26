import { loadTankSkinImages, type TTankSkinImages } from '@/entities/tank-skins';
import { loadSandImage } from '@/features/game-engine';
import { getDevicePixelRatio, toDevicePixels } from '@/shared/lib/canvas';
import { createSeededRandom } from '@/shared/lib/random';
import {
    clamp,
    craterScale,
    dune,
    HEAL_MS,
    MAX_FLIGHT_MS,
    pairSize,
    KidsGame,
    SLEEP_MS,
    tankSize,
    type TMinutes,
    type TPlayers,
} from '../model/kids-game';
import { paintStory } from './stories';
import { paintReplies } from './replies';
import type { TPlayCue } from '../model/playroom';
import type { SpaceScene } from './space/space-scene';
import { pillow, blanket } from './bedtime';
import { TogetherGame } from '../model/together-game';
import { paintTogether } from './together-scene';
import { paintFriend } from './friends';
import { KidsSound, type TKidsVolume } from './kids-sound';
import { oval } from './drawing';
import { butterfly, flower, paintShot, paintTap } from './surprises';

function paintNight(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    gradient.addColorStop(0, '#101937');
    gradient.addColorStop(0.71, '#344784');
    gradient.addColorStop(1, '#776898');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    const random = createSeededRandom('kids::night');
    for (let i = 0; i < 76; i++) {
        const x = random() * w,
            y = random() * h * 0.69;
        const r = random() * 1.7 + 0.51;
        ctx.fillStyle = i % 2 ? '#fdf2bd' : '#dbe5ff';
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        if (i % 5 === 0) {
            ctx.fillRect(x - 0.65, y - 3 * r, 1.3, 6 * r);
            ctx.fillRect(x - 3 * r, y - 0.65, 6 * r, 1.3);
        }
    }
    const r = Math.min(w, h) * 0.085;
    // Месяц появляется слева, пока справа ещё гаснет дневное солнце.
    const moonX = w * 0.32;
    const moonY = h * 0.25;
    const glow = ctx.createRadialGradient(moonX, moonY, r * 0.51, moonX, moonY, r * 3.1);
    glow.addColorStop(0, '#ffedab3c');
    glow.addColorStop(1, '#ffedab00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff3c9';
    ctx.beginPath();
    ctx.arc(moonX, moonY, r, -Math.PI / 2, 0, true);
    ctx.quadraticCurveTo(moonX - r * 0.35, moonY + r * 0.39, moonX, moonY - r);
    ctx.fill();
}

function paintDunes(ctx: CanvasRenderingContext2D, w: number, h: number, sand?: HTMLImageElement) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= w; i++) ctx.lineTo(i, h * dune(i / w));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = '#f7aa39';
    ctx.fill();
    if (sand?.naturalWidth) {
        const pattern = ctx.createPattern(sand, 'repeat');
        if (pattern) {
            ctx.fillStyle = pattern;
            ctx.globalAlpha = 0.6;
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
    const shade = ctx.createLinearGradient(0, h * 0.6, 0, h);
    shade.addColorStop(0, '#fff1a658');
    shade.addColorStop(0.38, '#ffbe3a05');
    shade.addColorStop(1, '#c5722f38');
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = '#ffe195';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
}

function scoop(ctx: CanvasRenderingContext2D, x: number, r: number, w: number, h: number) {
    ctx.save();
    ctx.beginPath();
    for (let i = -16; i <= 16; i++) {
        const u = i / 16;
        const px = x + r * u;
        const y = dune(px / w) * h;
        ctx.lineTo(px, y + r * 0.48 * (1 - u * u));
    }
    ctx.strokeStyle = '#f9c975';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineTo(x + r, 0);
    ctx.lineTo(x - r, 0);
    ctx.closePath();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
}

export class KidsScene {
    private space?: SpaceScene;
    private sound = new KidsSound();
    private readonly cue: TPlayCue = (event, side) => {
        if (!this.disposed && !this.asleep) this.sound.event(event, side);
    };
    private game = new KidsGame(Date.now(), this.cue);
    together?: TogetherGame;
    private readonly terrain = document.createElement('canvas');
    private readonly night = document.createElement('canvas');
    private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    private player?: TTankSkinImages;
    private friend?: TTankSkinImages;
    private sand?: HTMLImageElement;
    private w = 0;
    private h = 0;
    private dpr = 1;
    private disposed = false;
    private asleep = false;
    private frameId = 0;
    private lastPaint = 0;
    private alarm = 0;
    private observer?: ResizeObserver;

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly onSleep: () => void,
        private readonly onSettled: () => void,
    ) {
        this.fit();
        if (typeof ResizeObserver !== 'undefined') {
            this.observer = new ResizeObserver(this.fit);
            this.observer.observe(canvas);
        }
        document.addEventListener('visibilitychange', this.visibility);
        void Promise.all([
            loadSandImage(),
            loadTankSkinImages('classic-verdant'),
            loadTankSkinImages('classic-crimson'),
        ]).then(([sand, player, friend]) => {
            if (this.disposed) return;
            this.sand = sand;
            this.player = player;
            this.friend = friend;
            this.fit();
        });
        this.loop();
    }

    adultMenu(open: boolean) {
        this.sound.adultMenu(open);
    }

    previewSound(mode: TKidsVolume) {
        if (!this.disposed && !this.game.started) this.sound.preview(mode);
    }

    showWorld(space?: SpaceScene) {
        if (this.disposed || this.game.started) return;
        this.space = space;
        this.game.rockets = !!space;
        this.fit();
    }

    reset() {
        if (this.disposed) return;
        cancelAnimationFrame(this.frameId);
        window.clearTimeout(this.alarm);
        this.together?.cancel();
        this.together = undefined;
        this.sound.stop();
        this.sound = new KidsSound();
        this.asleep = false;
        this.game = new KidsGame(Date.now(), this.cue);
        this.showWorld(this.space);
        this.loop();
    }

    start(minutes: TMinutes, sound: TKidsVolume, players: TPlayers = 1) {
        if (this.game.started || this.disposed) return;
        const now = Date.now();
        this.game.start(minutes, now);
        this.space?.wake(now);
        if (players === 2) this.together = new TogetherGame(this.game);
        this.sound.start(sound, minutes, now, !!this.space);
        this.alarm = window.setTimeout(this.bedtime, this.game.deadline - now);
        this.draw(now);
    }

    tap = (x: number, y: number, id = 0) => {
        if (this.asleep || this.disposed) return;
        const now = Date.now();
        const shot = this.together
            ? this.together.press(id, x, y, this.w, this.h, now)
            : this.game.fire(x, y, this.w, this.h, now, this.motion.matches);
        if (shot) this.sound.shot(shot, this.together && x >= this.w * 0.5 ? 1 : 0);
    };

    private bedtime = () => {
        if (this.asleep || this.disposed) return;
        this.cue('sleep');
        this.asleep = true;
        this.together?.cancel();
        this.onSleep();
    };

    private visibility = () => {
        this.sound.visibility(document.hidden);
        if (Date.now() >= this.game.deadline) this.bedtime();
        if (!document.hidden) this.draw(Date.now());
    };

    private fit = () => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this.w = Math.round(rect.width);
        this.h = Math.round(rect.height);
        this.dpr = getDevicePixelRatio();
        for (const c of [this.canvas, this.terrain, this.night]) {
            c.width = toDevicePixels(this.w, this.dpr);
            c.height = toDevicePixels(this.h, this.dpr);
            c.getContext('2d')?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        }
        const land = this.terrain.getContext('2d'),
            sky = this.night.getContext('2d');
        if (this.space && land && sky) {
            this.space.prepare(land, sky, this.w, this.h, this.game.room);
        } else {
            if (land) paintDunes(land, this.w, this.h, this.sand);
            if (sky) paintNight(sky, this.w, this.h);
        }
        this.draw(Date.now());
    };

    private loop = () => {
        if (this.disposed) return;
        const now = Date.now();
        if (now >= this.game.deadline) this.bedtime();
        if (getDevicePixelRatio() !== this.dpr) this.fit();
        // В ожидании достаточно 24 кадров/с. Касание возвращает полный темп.
        const finished = now >= this.game.deadline + SLEEP_MS;
        if (
            finished ||
            this.asleep ||
            now - this.game.lastShot < HEAL_MS + MAX_FLIGHT_MS ||
            now - this.lastPaint >= 1000 / 24
        ) {
            this.lastPaint = now;
            this.draw(now);
        }
        if (!finished) this.frameId = requestAnimationFrame(this.loop);
        else {
            this.sound.stop();
            this.onSettled();
        }
    };

    private draw(now: number) {
        const ctx = this.canvas.getContext('2d');
        const { w, h, game } = this;
        if (!ctx || !w || !h) return;
        const sleep = clamp((now - game.deadline) / SLEEP_MS);
        const reduced = this.motion.matches;
        game.room.beginFrame();
        game.update(now);
        this.together?.update(now);
        this.sound.update(now, this.together);
        ctx.clearRect(0, 0, w, h);

        // На низком экране стартовая карточка стоит между танчиками.
        const preview = !game.started && w >= 580 && h <= 550;
        if (preview) {
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.scale(1.22, 1.22);
            ctx.translate(-w / 2, -h / 2);
        }
        if (this.space) {
            ctx.drawImage(this.night, 0, 0, w, h);
            this.space.sky(ctx, game, this.together, now, w, h, sleep, reduced);
        }
        ctx.drawImage(this.terrain, 0, 0, w, h);
        if (this.space && sleep < 0.34) {
            ctx.save();
            ctx.globalAlpha = 1 - clamp(sleep * 3);
            this.space.surface(
                ctx,
                game,
                now,
                w,
                h,
                this.together ? pairSize(w, h) : tankSize(w, h),
                reduced,
            );
            ctx.restore();
        }

        if (this.together) {
            paintTogether(
                ctx,
                this.together,
                game.shots,
                this.player,
                this.friend,
                now,
                w,
                h,
                sleep,
                reduced,
                this.space,
            );
        } else {
            this.drawSolo(ctx, now, sleep, reduced);
        }
        if (game.started && sleep < 0.31) {
            ctx.save();
            ctx.globalAlpha = 1 - clamp(sleep / 0.31);
            paintStory(ctx, game.room, now, w, h, reduced, game.rockets);
            paintReplies(ctx, game.room, now, reduced);
            ctx.restore();
        }
        if (preview) ctx.restore();
        if (sleep > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = '#192344';
            ctx.globalAlpha = 0.54 * clamp(sleep * 1.24);
            ctx.fillRect(0, 0, w, h);
            if (!this.space) {
                ctx.globalCompositeOperation = 'destination-over';
                ctx.globalAlpha = clamp(sleep * 1.35);
                ctx.drawImage(this.night, 0, 0, w, h);
            }
            ctx.restore();
            this.space?.bedtime(ctx, w, h, sleep);
        }
    }

    private drawSolo(ctx: CanvasRenderingContext2D, now: number, sleep: number, reduced: boolean) {
        const { w, h, game } = this;
        const size = tankSize(w, h);
        const fade = 1 - clamp(sleep * 3);
        if (fade > 0) {
            // Сначала вырезаем все лунки. Иначе маска следующего пальца
            // могла бы стереть уже нарисованного соседа.
            if (!this.space) {
                for (const s of game.shots) {
                    const age = now - s.start - s.duration;
                    if (s.hit || age <= 0 || age >= HEAL_MS) continue;
                    const x = s.toX * w,
                        y = s.toY * h;
                    const ground = dune(s.toX) * h;
                    const radius = craterScale(age) * size * 0.38 * fade;
                    if (y < ground - size * 0.08) continue;
                    if (y - ground < size * 0.12) {
                        scoop(ctx, x, radius, w, h);
                    } else {
                        oval(ctx, x, y + radius * 0.12, radius, radius * 0.44, '#ffd182');
                        oval(ctx, x, y, radius, radius * 0.45, '#c57834');
                        oval(ctx, x, y - radius * 0.06, radius * 0.79, radius * 0.3, '#a85b30');
                    }
                }
            }
            if (!reduced && !this.space) {
                ctx.globalAlpha = fade;
                butterfly(ctx, now / 1000, w, h, size * 0.117, game);
                ctx.globalAlpha = 1;
            }
            for (const s of game.shots) {
                if (now - s.start < HEAL_MS)
                    paintShot(ctx, s, now, w, h, size, reduced, fade, game);
            }
        }
        if (this.space) {
            pillow(ctx, w, h, size, sleep);
            this.space.rockets(ctx, game, undefined, now, w, h, size, sleep, reduced);
            blanket(ctx, w, h, size, sleep);
        } else {
            const sway = reduced ? 0 : Math.sin(now * 0.0018) * 0.075 * (1 - sleep);
            flower(ctx, w * 0.055, dune(0.055) * h + size * 0.22, size * 0.126, 0, sway);
            flower(ctx, w * 0.108, dune(0.108) * h + size * 0.24, size * 0.087, 3, -sway);
            flower(ctx, w * 0.937, dune(0.937) * h + size * 0.18, size * 0.13, 2, -sway);
            game.room.place(game.room.flowers[0], w * 0.055, dune(0.055) * h, size * 0.132);
            game.room.place(
                game.room.flowers[1],
                w * 0.108,
                dune(0.108) * h + size * 0.09,
                size * 0.087,
            );
            game.room.place(
                game.room.flowers[2],
                w * 0.937,
                dune(0.937) * h - size * 0.05,
                size * 0.13,
            );
            if (this.player && this.friend) {
                paintFriend(ctx, this.player, game, false, now, w, h, size, sleep, reduced);
                paintFriend(ctx, this.friend, game, true, now, w, h, size, sleep, reduced);
            }
        }
        // Контакт с самим танком тоже должен быть виден сразу.
        if (!this.asleep) {
            for (const s of game.shots) paintTap(ctx, s, now, w, h, size, reduced);
        }
    }

    destroy() {
        this.disposed = true;
        this.together?.cancel();
        cancelAnimationFrame(this.frameId);
        window.clearTimeout(this.alarm);
        this.observer?.disconnect();
        document.removeEventListener('visibilitychange', this.visibility);
        this.sound.stop();
    }
}
