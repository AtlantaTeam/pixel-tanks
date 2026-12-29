import { EWeaponKind } from '@/shared/model';
import { DAMAGE_PARTICLE_COLORS, type TParticle } from '../particle-pool';
import { WEAPON_SPECS, type TWeaponSpec } from '../weapon-specs';
import { CHARGES } from './weapon-art';
import { createSeededRandom } from '@/shared/lib/random';
import type { Bullet } from '../bullet';
import type { Knockout } from './knockout';
import type { Tank } from '../tank';
import type { WindLayer } from './wind-layer';
import { Rockfall } from './rockfall';
import { HERO_ATLAS } from './hero-atlas';
import { hullWidth, muzzleExtension } from './tank-art';
import { WORLD_UNITS } from '../world-scale';
import { makeBlastArt } from './blast-art';
import type { TOrdnance } from './worlds/t-world-art';

const DEFAULT_SPEC = WEAPON_SPECS[EWeaponKind.HighExplosive];
const WAKE_FACTOR = 4;
const TAIL_LENGTH = WAKE_FACTOR * Math.max(...Object.values(WEAPON_SPECS).map((s) => s.trail.life));
const SPARKS = 86;
const SMOKE = 12;
// Быстрая фаза запрашивает каждый кадр. Остатки дыма и осыпь живут
// на более редком ритме ветра, не удерживают сцену в режиме выстрела.
const ACTIVE_MS = 1550;
const LIFETIME = 3460;
type TFocus = { x: number; y: number; radius: number; start: number; spec: TWeaponSpec };
type TArt = ReturnType<typeof makeBlastArt>;
const clamp = (t: number) => Math.max(0, Math.min(1, t));

function glow(
    ctx: CanvasRenderingContext2D,
    img: HTMLCanvasElement,
    x: number,
    y: number,
    r: number,
    alpha: number,
    aspect = 1,
) {
    if (alpha <= 0) return;
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(img, x - r, y - r * aspect, 2 * r, 2 * r * aspect);
}

function createDebris(seed: string) {
    const random = createSeededRandom(seed);
    return Array.from({ length: SPARKS + SMOKE }, (_, i) => {
        const spark = i < SPARKS;
        const angle = (random() * (spark ? 1.18 : 0.91) + (spark ? -0.09 : 0.045)) * Math.PI;
        const speed = spark ? 4 + random() * 11 : 2 + random() * 5;
        return {
            vx: speed * Math.cos(angle),
            vy: -speed * Math.sin(angle) - 0.8,
            size: 0.38 + 0.62 * random(),
            life: 0.27 + random() * 0.72,
        };
    });
}
type TDebris = ReturnType<typeof createDebris>;

/** Отдельный след хранит только видимые положения снаряда, в том числе
 * после рикошета. Траектория вперёд здесь не вычисляется. */
export class Wake {
    private readonly x = new Float64Array(TAIL_LENGTH);
    private readonly y = new Float64Array(TAIL_LENGTH);
    private cursor = 0;
    count = 0;
    steps = 0;

    reset() {
        this.count = 0;
        this.steps = 0;
        this.cursor = 0;
    }

    resize(sx: number, sy: number) {
        for (let i = 0; i < TAIL_LENGTH; i++) {
            this.x[i] *= sx;
            this.y[i] *= sy;
        }
    }

    add(x: number, y: number) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (this.count && this.x[this.cursor] === x && this.y[this.cursor] === y) return;
        this.steps++;
        this.cursor = (this.cursor + 1) % TAIL_LENGTH;
        this.x[this.cursor] = x;
        this.y[this.cursor] = y;
        this.count = Math.min(this.count + 1, TAIL_LENGTH);
    }

    draw(
        ctx: CanvasRenderingContext2D,
        art: TArt,
        scale: number,
        fade: number,
        lit: boolean,
        spec: TWeaponSpec = DEFAULT_SPEC,
        split = 0,
        rounds?: TOrdnance['rounds'],
    ) {
        if (!this.count || fade <= 0) return;
        const x = this.x[this.cursor],
            y = this.y[this.cursor];
        const style = CHARGES[spec.silhouette];
        const special = rounds?.[spec.silhouette];
        const charge = special ?? art.charges[spec.silhouette];
        // Сохраняем соотношение времени жизни разных трассеров. Хвост из
        // квадратов с обложки длиннее короткого непрерывного следа классики.
        const life = spec.trail.life * WAKE_FACTOR;
        const spacing = Math.max(7.5, 10 * scale) * style.spacing;
        const radius = Math.max(5, scale * 6.5) * spec.bulletSizeFactor;
        let distance = -Math.max(spacing * 0.81, radius * style.width * 0.5);
        ctx.save();
        for (let i = 1; i < this.count && i < life; i++) {
            const idx = (this.cursor - i + TAIL_LENGTH) % TAIL_LENGTH;
            const prev = (idx + 1) % TAIL_LENGTH;
            const px = this.x[idx],
                py = this.y[idx];
            const dx = this.x[prev] - px,
                dy = this.y[prev] - py;
            const length = Math.hypot(dx, dy);
            if (length < 0.1) continue;
            distance += length;
            while (distance >= spacing) {
                distance -= spacing;
                const k = 1 - i / life;
                const size = Math.max(1.6, scale * spec.trail.size * 1.42) * (0.55 + 0.55 * k);
                const w = size * style.streak;
                const h = size * (spec.groundColumn ? 1.65 : 1);
                ctx.save();
                ctx.translate(px + (distance * dx) / length, py + (distance * dy) / length);
                ctx.rotate(Math.atan2(dy, dx));
                ctx.globalCompositeOperation = 'lighter';
                glow(ctx, charge.light, 0, 0, size * 3, fade * k * 0.36);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = fade * Math.min(1, k * 1.8);
                for (const lane of style.lanes) {
                    const offset = size * lane;
                    ctx.fillStyle = special?.tint ?? spec.trail.color;
                    ctx.fillRect(-w / 2, offset - h / 2, w, h);
                    ctx.fillStyle = lane === 0 ? (special?.glint ?? style.glint) : '#fffad6';
                    ctx.fillRect(-w * 0.39, offset - h * 0.38, w * 0.78, h * 0.58);
                }
                ctx.fillStyle = '#fffcc5';
                ctx.fillRect(-w * 0.16, -h * 0.24, w * 0.42, h * 0.35);
                ctx.restore();
            }
        }
        if (lit) {
            const r = radius;
            const prev = (this.cursor - 1 + TAIL_LENGTH) % TAIL_LENGTH;
            ctx.translate(x, y);
            // У отделившихся частей сохраняется та же ось полёта.
            // Разнос только зрительный, к уже заданным очагам кластера.
            if (split > 0) {
                for (let j = 1; j < spec.foci.length; j++) {
                    const offset = WORLD_UNITS.explosionMaxRadius * scale * spec.foci[j].dxFactor;
                    const x1 = offset * split;
                    const y1 = -scale * 58 * split * (1 - split);
                    ctx.save();
                    ctx.translate(x1, y1);
                    ctx.rotate(
                        Math.atan2(
                            y - this.y[prev] + scale * 2 * (2 * split - 1),
                            x - this.x[prev] + offset / 16,
                        ),
                    );
                    ctx.globalCompositeOperation = 'lighter';
                    glow(ctx, charge.light, -r, 0, r * 2, 0.8);
                    ctx.drawImage(art.flame, -r * 2.3, -r * 0.22, r * 2, r * 0.44);
                    ctx.globalCompositeOperation = 'source-over';
                    if (rounds) ctx.drawImage(rounds.burst.sprite, -r, -0.54 * r, 2 * r, 1.08 * r);
                    else
                        ctx.drawImage(
                            art.sheet,
                            ...HERO_ATLAS.shell,
                            -r * 0.9,
                            -r * 0.5,
                            1.8 * r,
                            r,
                        );
                    ctx.restore();
                }
            }
            if (this.count > 1) ctx.rotate(Math.atan2(y - this.y[prev], x - this.x[prev]));
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, charge.light, -r * 0.45, 0, r * 3.1, 0.71);
            glow(ctx, art.light, -r * 1.25, 0, r * 1.38, 0.8, 0.49);
            ctx.drawImage(art.flame, -r * 2.6, -r * 0.28, r * 2, r * 0.56);
            ctx.globalCompositeOperation = 'source-over';
            const w = style.width * r * (special ? 1.16 : 1);
            const sprite = split ? rounds?.burst.sprite : charge.sprite;
            if (sprite) {
                const h = (w * sprite.height) / sprite.width;
                ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
            } else {
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(art.sheet, ...HERO_ATLAS.shell, -w / 2, -0.69 * r, w, 1.38 * r);
            }
        }
        ctx.restore();
    }
}

function paintSmoke(
    ctx: CanvasRenderingContext2D,
    art: TArt,
    particles: TDebris,
    t: number,
    r: number,
    wind: number,
    column: boolean,
    sparse: boolean,
    gravity = 1,
) {
    const progress = clamp((t - 0.06) / 3.28);
    if (!progress) return;
    for (let i = 0; i < SMOKE; i += sparse ? 2 : 1) {
        const p = particles[SPARKS + i];
        const rise = progress * (0.52 + p.size) * (i % 4 === 0 ? 0.34 : 1) * gravity;
        const x = r * (p.vx * (column ? 0.13 : 0.21) * Math.sqrt(rise) + wind * progress * 1.7);
        const y = r * (-0.08 + p.vy * 0.22 * rise - (column ? 1.24 : 0.93) * Math.sqrt(rise));
        const size = r * (0.32 + 0.92 * p.size) * (0.52 + Math.sqrt(rise));
        const alpha = 0.59 * clamp(progress * 12) * clamp((1 - progress) * (p.life + 0.76));
        const glow = column ? 0 : clamp(1 - t * 1.45);
        ctx.globalAlpha = alpha;
        ctx.drawImage(art.smoke[i % 3], x - size * 0.5, y - size * 0.5, size, size);
        if (glow) {
            ctx.globalAlpha = alpha * glow;
            ctx.drawImage(art.ember[i % 3], x - size * 0.5, y - size * 0.5, size, size);
        }
    }
    ctx.globalAlpha = 1;
}

function paintDamage(
    ctx: CanvasRenderingContext2D,
    particles: readonly TParticle[],
    scale: number,
) {
    ctx.save();
    for (const p of particles) {
        if (!p.active || !DAMAGE_PARTICLE_COLORS.includes(p.color)) continue;
        const size = Math.max(2, scale * p.size * 1.6);
        ctx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 2.5);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    ctx.restore();
}

function paintSparks(
    ctx: CanvasRenderingContext2D,
    art: TArt,
    particles: TDebris,
    t: number,
    r: number,
    spec: TWeaponSpec,
    wind: number,
    sparse: boolean,
    material?: TOrdnance,
) {
    // В нулевом кадре все точки ещё под непрозрачным ядром огня.
    if (t <= 0 || t >= 1) return;
    const count = Math.min(
        SPARKS,
        Math.round((SPARKS * spec.groundBurstCount) / DEFAULT_SPEC.groundBurstCount),
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const heat = material?.rounds?.[spec.silhouette].tint ?? CHARGES[spec.silhouette].heat;
    const fall = 3 * t * t * (material?.gravity ?? 1);
    ctx.beginPath();
    for (let i = 0; i < count; i += sparse ? 2 : 1) {
        const p = particles[i];
        const age = t / p.life;
        if (age > 1) continue;
        const x = r * (p.vx * t * 0.92 + wind * 1.2 * t * t);
        const y = r * (p.vy * t + fall);
        const w = Math.max(1, r * 0.041 * p.size);
        const a = clamp((1 - age) * 2) * 0.58;
        if (!sparse || i % 4 === 0) glow(ctx, art.heat, x, y, 4 * w, 0.75 * a);
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 3 ? (material?.spark ?? '#ffc039') : heat;
        ctx.fillRect(x - w * 0.5, y - w * 0.5, w, w);
        if (i % 3 === 0) continue;
        const tail = Math.min(t, 0.022 * (1 - age) ** 2);
        if (tail < 0.001) continue;
        ctx.moveTo(x, y);
        ctx.lineTo(x - (p.vx + wind * 2.4 * t) * tail * r, y - (p.vy + 6 * t) * tail * r);
    }
    // Короткие хвосты дают общий пучок лучей. Один stroke на очаг.
    ctx.lineWidth = Math.max(0.78, r * 0.023);
    ctx.strokeStyle = heat;
    ctx.globalAlpha = 0.56 * clamp((0.82 - t) * 2.4);
    ctx.stroke();
    ctx.restore();
}

function paintFire(
    ctx: CanvasRenderingContext2D,
    art: TArt,
    t: number,
    r: number,
    reduced: boolean,
    spec: TWeaponSpec,
) {
    if (t >= 0.72) return;
    const growth = 1 - (1 - clamp(t * 5.4)) ** 3;
    const cool = clamp((t - 0.155) / 0.565);
    const size = r * (0.23 + growth * 0.42) * (1 - cool * 0.13);
    const y = -size * (0.32 + 0.52 * cool);
    ctx.save();
    // Гарь даёт тёмный силуэт за языками пламени даже на светлом горизонте.
    glow(ctx, art.soot, 0, -size * 0.92, size * 2.7, 0.95 * (1 - cool));
    ctx.globalCompositeOperation = 'lighter';
    if (!reduced && !spec.groundColumn) {
        glow(ctx, art.heat, 0, y, size * 3.6, (1 - cool) * 0.52);
        glow(ctx, art.light, 0, 0, r * (1.7 + growth), clamp(1 - t * 3) * 0.43, 0.095);
    }
    ctx.globalCompositeOperation = 'source-over';
    const charge = art.charges[spec.silhouette];
    if (charge.plume) {
        const core = charge.plume;
        const radius = size * 2;
        const half = Math.floor(core.height / 2);
        const rise = radius * (1.7 + 0.6 * cool);
        ctx.globalAlpha = 1 - cool;
        ctx.drawImage(core, 0, 0, core.width, half, -radius, -rise, 2 * radius, rise);
        ctx.drawImage(
            core,
            0,
            half,
            core.width,
            core.height - half,
            -radius,
            0,
            2 * radius,
            radius,
        );
        ctx.restore();
        return;
    }
    for (const [dx, tilt, width, height, delay] of charge.flames) {
        const local = t - delay;
        if (local < 0) continue;
        const expansion = delay ? clamp(0.26 + 8.6 * local) : 1;
        const fade = clamp((local - 0.155) / 0.565);
        ctx.save();
        ctx.translate(dx * size * expansion, 0);
        ctx.rotate(tilt * (1 + fade * 0.24));
        ctx.scale(width * expansion, height * expansion);
        ctx.globalAlpha = (0.69 - fade * 0.45) * (1 - cool);
        ctx.drawImage(
            art.fire[Math.floor(9 * fade)],
            -1.5 * size,
            -size * (62 / 32 + 0.52 * fade),
            3 * size,
            (76 / 32) * size,
        );
        ctx.globalAlpha = clamp(1 - fade * 1.65) * (delay ? 0.83 : 1);
        ctx.drawImage(
            art.sheet,
            ...HERO_ATLAS.fire,
            -1.56 * size,
            -size * (2.15 + 0.32 * fade),
            3 * size,
            2.33 * size,
        );
        ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, art.light, 0, y, size * 0.82, reduced ? 0.14 : 0.22 * (1 - cool));
    if (!reduced) glow(ctx, art.light, 0, y, size * 2.4, clamp(1 - t * 7));
    ctx.restore();
}

export class ShotEffects {
    private readonly art: TArt;
    private readonly rocks: Rockfall;
    private readonly wake = new Wake();
    private readonly debris: TDebris;
    // У кластера три очага подряд, дым предыдущего ещё виден при следующем.
    private readonly foci: TFocus[] = Array.from({ length: 4 }, () => ({
        start: -Infinity,
        x: 0,
        y: 0,
        radius: 0,
        spec: DEFAULT_SPEC,
    }));
    private spec = DEFAULT_SPEC;
    private next = 0;
    flareX = 0;
    private x = 0;
    private y = 0;
    private angle = 0;
    private scale = 1;
    private firedAt = -Infinity;
    private impactAt = -Infinity;
    private tailEnd = -Infinity;
    private duration = 0;
    private shooter?: Readonly<Tank>;
    private struck?: Readonly<Tank>;
    private hitAt = -Infinity;
    private readonly reduced: boolean;

    constructor(
        seed: string | number,
        reduced: boolean,
        parts: HTMLImageElement,
        private readonly finish?: Knockout,
        private readonly material?: TOrdnance,
    ) {
        this.art = makeBlastArt(parts);
        if (material) {
            this.art.smoke = material.smoke;
            this.art.flame = material.flame;
            this.art.heat = material.heat;
        }
        this.rocks = new Rockfall(material);
        this.debris = createDebris(seed + '::wow-debris');
        this.reduced = reduced;
    }

    // Держим хвост и ещё видимые очаги в системе координат нового экрана.
    resize(sx: number, sy: number, scale: number) {
        this.rocks.resize(sx, sy);
        if (sx !== 1 || sy !== 1) this.firedAt = -Infinity;
        this.wake.resize(sx, sy);
        this.x *= sx;
        this.y *= sy;
        for (const f of this.foci) {
            f.x *= sx;
            f.y *= sy;
            f.radius *= scale / this.scale;
        }
        this.scale = scale;
    }

    get lastFlash() {
        return this.impactAt;
    }

    sleeve(kind: EWeaponKind) {
        return this.art.charges[WEAPON_SPECS[kind].silhouette].sleeve;
    }

    fire(tank: Readonly<Tank>, bullet: Readonly<Bullet>, now: number, ticks = 0) {
        this.duration = ticks;
        this.spec = bullet.spec;
        this.shooter = tank;
        this.firedAt = now;
        const extension = muzzleExtension(tank.scale);
        this.x = bullet.x + Math.cos(tank.gunpointAngle) * extension;
        this.y = bullet.y + Math.sin(tank.gunpointAngle) * extension;
        this.angle = tank.gunpointAngle;
        this.scale = tank.scale;
        this.flareX = this.x;
        this.wake.reset();
        this.wake.add(bullet.x, bullet.y);
    }

    // Запоминаем и промежуточные позиции, когда за один кадр прошло несколько тактов.
    track(x: number, y: number) {
        this.wake.add(x, y);
    }

    impact(bullet: Readonly<Bullet>, now: number) {
        const f = this.foci[this.next];
        this.next = (this.next + 1) % this.foci.length;
        f.x = bullet.explosionCenterX;
        this.flareX = f.x;
        f.y = bullet.explosionCenterY;
        f.spec = bullet.spec;
        f.start = this.finish?.clock(now) ?? now;
        f.radius =
            Math.max(30, WORLD_UNITS.explosionMaxRadius * this.scale) *
            bullet.spec.foci[bullet.focusIndex].radiusFactor;
        this.impactAt = f.start;
        if (bullet.focusIndex === 0) this.tailEnd = now;
        if (bullet.hittedTank) {
            this.struck = bullet.hittedTank;
            this.hitAt = now;
        }
    }

    recoil(tank: Readonly<Tank>, now: number) {
        return !this.reduced && tank === this.shooter
            ? clamp(1 - (now - this.firedAt) / 240) ** 2
            : 0;
    }

    hit(tank: Readonly<Tank>, now: number) {
        return !this.reduced && tank === this.struck ? clamp(1 - (now - this.hitAt) / 650) : 0;
    }

    active(now: number) {
        return now - this.impactAt < ACTIVE_MS || now - this.firedAt < 640;
    }

    lightAt(x: number, y: number, now: number, reach = 3.1) {
        now = this.finish?.clock(now) ?? now;
        if (this.reduced || now - this.impactAt > 760) return 0;
        let intensity = 0;
        for (const f of this.foci) {
            const age = now - f.start;
            if (age >= 760 || f.spec.groundColumn) continue;
            const distance = Math.sqrt((f.x - x) ** 2 + (f.y - y) ** 2);
            const power = clamp(1 - distance / (f.radius * reach));
            intensity = Math.max(intensity, power * (1 - age / 760) ** 2);
        }
        return intensity;
    }

    illumination(tank: Readonly<Tank>, now: number) {
        if (this.reduced) return 0;
        const muzzle = tank === this.shooter ? clamp(1 - (now - this.firedAt) / 150) * 0.7 : 0;
        return Math.max(muzzle, this.lightAt(tank.gunpointX, tank.gunpointY, now));
    }

    /** Дым уходит за силуэт, отсвет ползёт вдоль фактической кромки
     * рельефа. На резком склоне он не висит в пустоте над землёй. */
    behindTanks(
        ctx: CanvasRenderingContext2D,
        now: number,
        wind: WindLayer,
        height: number,
        heights: readonly number[],
    ) {
        now = this.finish?.clock(now) ?? now;
        if (!this.reduced) {
            this.rocks.advance(now, height, heights, wind);
            this.rocks.draw(ctx, this.art.sheet, now, false);
        }
        for (const f of this.foci) {
            if (now - f.start >= LIFETIME) continue;
            const t = (now - f.start) / 1000;
            ctx.save();
            ctx.translate(f.x, f.y);
            if (!this.reduced)
                paintSmoke(
                    ctx,
                    this.art,
                    this.debris,
                    t,
                    f.radius,
                    wind.sway(f.x),
                    f.spec.groundColumn,
                    wind.sparse,
                    this.material?.gravity,
                );
            ctx.restore();
            if (this.reduced || f.spec.groundColumn || t >= 1) continue;
            const spread = f.radius * (2.3 - 0.9 * t);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle =
                this.material?.rounds?.[f.spec.silhouette].tint ?? CHARGES[f.spec.silhouette].heat;
            const step = Math.max(2, Math.round(this.scale * 3));
            const to = Math.min(heights.length, f.x + spread);
            for (let x = Math.max(0, Math.floor(f.x - spread)); x < to; x += step) {
                const y = height - heights[x];
                const k = clamp(1 - ((x - f.x) ** 2 + (y - f.y) ** 2) / (spread * spread));
                if (k < 0.07) continue;
                ctx.globalAlpha = k * k * (1 - t) * 0.79;
                ctx.fillRect(x, y - 1, step, Math.max(1, 6 * this.scale * k));
            }
            ctx.restore();
        }
    }

    scatter(particles: readonly TParticle[], now: number) {
        if (!this.reduced) this.rocks.launch(particles, this.finish?.clock(now) ?? now, this.scale);
    }

    /** Копоть выходит из моторного отделения. Начало струи за бронёй,
     * свободная часть подхватывается тем же порывом, что и вымпел. */
    exhaust(
        ctx: CanvasRenderingContext2D,
        tank: Readonly<Tank>,
        enemy: boolean,
        wind: WindLayer,
        finale: number,
    ) {
        const w = hullWidth(tank.tankWidth);
        const wreck = finale >= 0;
        const x = tank.gunpointX + (enemy ? 1 : -1) * w * (wreck ? 0.06 : 0.27);
        const y = tank.gunpointY + w * 0.14;
        const drift = wind.sway(x);
        const seconds = wreck ? finale / 1000 : wind.seconds;
        const count = wreck ? 22 : 9;
        const rise = wreck ? 1.91 : 0.82;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < count; i++) {
            const age = (seconds * 0.54 + i / count) % 1;
            if (wreck && age > seconds * 0.54) continue;
            const size = w * (0.19 + 0.25 * age) * (wreck ? 2.45 : 1);
            const px = x + w * age * (drift * rise + 0.12 * Math.sin(i + 4 * age));
            const py = y - w * age * (rise + 0.05 * (i % 3));
            ctx.globalAlpha = 0.9 * (1 - age);
            ctx.drawImage(this.art.smoke[i % 3], px - size / 2, py - size / 2, size, size);
            if (wreck && age < 0.42) {
                ctx.globalAlpha = (1 - age / 0.42) * clamp(1.6 - seconds * 0.59);
                ctx.drawImage(this.art.ember[i % 3], px - size / 2, py - size / 2, size, size);
            }
        }
        ctx.restore();
    }

    private muzzle(ctx: CanvasRenderingContext2D, now: number, wind: number) {
        const t = (now - this.firedAt) / 1000;
        if (t >= 0.64) return;
        const r = Math.max(0.65, this.scale) * 31;
        ctx.save();
        ctx.translate(this.x, this.y);
        if (t > 0.03 && !this.reduced) {
            for (let i = 0; i < 3; i++) {
                const d = r * (0.22 + t * 0.87);
                const offset = r * (t + 0.14 * i);
                ctx.globalAlpha = clamp(0.65 - t);
                ctx.drawImage(
                    this.art.smoke[i],
                    Math.cos(this.angle) * offset - d / 2 + r * wind * t,
                    Math.sin(this.angle) * offset - d / 2 - r * t * 0.74,
                    d,
                    d,
                );
            }
        }
        if (t < 0.145) {
            const fade = clamp(1 - t / 0.145);
            const size = r * (0.44 + fade * 0.71);
            ctx.rotate(this.angle);
            ctx.globalAlpha = this.reduced ? 0.45 : fade;
            ctx.drawImage(this.art.flame, -r * 0.29, -size * 0.4, size * 1.46, size * 0.8);
            if (!this.reduced) {
                ctx.globalCompositeOperation = 'lighter';
                glow(ctx, this.art.heat, r * 0.38, 0, 2.4 * r, fade * 0.87);
                glow(ctx, this.art.light, r * 0.36, 0, 1.24 * r, fade);
            }
        }
        ctx.restore();
    }

    // При повороте устройства рельеф перепроецируется иначе, чем снаряд.
    // Рисуем след до земли, чтобы она закрыла невидимые участки дуги.
    flight(ctx: CanvasRenderingContext2D, bullet: Readonly<Bullet> | undefined, now: number) {
        const flying = Boolean(bullet && !bullet.detonated);
        if (bullet && flying) this.wake.add(bullet.x, bullet.y);
        this.wake.draw(
            ctx,
            this.art,
            this.scale,
            flying ? 1 : clamp(1 - (now - this.tailEnd) / (this.spec.trail.life * 28)),
            flying,
            this.spec,
            this.duration && this.spec.foci.length > 1
                ? clamp(
                      1 -
                          (this.duration - (bullet?.flightTicks ?? 0)) /
                              Math.min(24, this.duration * 0.4),
                  )
                : 0,
            this.material?.rounds,
        );
    }

    draw(
        ctx: CanvasRenderingContext2D,
        now: number,
        particles: readonly TParticle[],
        wind: WindLayer,
    ) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        this.muzzle(ctx, now, wind.sway(this.x));
        now = this.finish?.clock(now) ?? now;
        for (const f of this.foci) {
            if (now - f.start >= LIFETIME) continue;
            const t = (now - f.start) / 1000;
            ctx.save();
            ctx.translate(f.x, f.y);
            if (!this.reduced && !f.spec.groundColumn)
                paintSparks(
                    ctx,
                    this.art,
                    this.debris,
                    t,
                    f.radius,
                    f.spec,
                    wind.sway(f.x),
                    wind.sparse,
                    this.material,
                );
            if (this.material)
                this.material.burst(ctx, t, f.radius, f.spec.silhouette, this.reduced, wind.sparse);
            else paintFire(ctx, this.art, t, f.radius, this.reduced, f.spec);
            ctx.restore();
        }
        if (!this.reduced) {
            this.rocks.draw(ctx, this.art.sheet, now, true);
            if (!this.finish?.active || now - this.impactAt < 370)
                paintDamage(ctx, particles, this.scale);
        }
        ctx.restore();
    }
}
