import { EWeaponKind } from '@/shared/model';
import { DAMAGE_PARTICLE_COLORS, type TParticle } from '../particle-pool';
import { WEAPON_SPECS, type TWeaponSpec } from '../weapon-specs';
import { CHARGES } from './weapon-art';
import { createSeededRandom } from '@/shared/lib/random';
import type { Bullet } from '../bullet';
import type { Tank } from '../tank';
import { HERO_ATLAS, ROCKS } from './hero-atlas';
import { muzzleExtension } from './tank-art';
import { WORLD_UNITS } from '../world-scale';
import { makeBlastArt } from './blast-art';

const DEFAULT_SPEC = WEAPON_SPECS[EWeaponKind.HighExplosive];
const WAKE_FACTOR = 4;
const TAIL_LENGTH = WAKE_FACTOR * Math.max(...Object.values(WEAPON_SPECS).map((s) => s.trail.life));
const SPARKS = 86;
const SMOKE = 12;
const LIFETIME = 1550;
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

    reset() {
        this.count = 0;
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
    ) {
        if (!this.count || fade <= 0) return;
        const x = this.x[this.cursor],
            y = this.y[this.cursor];
        const style = CHARGES[spec.silhouette];
        const charge = art.charges[spec.silhouette];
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
                    ctx.fillStyle = spec.trail.color;
                    ctx.fillRect(-w / 2, offset - h / 2, w, h);
                    ctx.fillStyle = lane === 0 ? style.glint : '#fffad6';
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
            if (this.count > 1) ctx.rotate(Math.atan2(y - this.y[prev], x - this.x[prev]));
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, charge.light, -r * 0.45, 0, r * 3.1, 0.71);
            glow(ctx, art.light, -r * 1.25, 0, r * 1.38, 0.8, 0.49);
            ctx.drawImage(art.flame, -r * 2.6, -r * 0.28, r * 2, r * 0.56);
            ctx.globalCompositeOperation = 'source-over';
            const w = style.width * r;
            const sprite = charge.sprite;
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
) {
    const progress = clamp((t - 0.05) / 1.45);
    if (!progress) return;
    for (let i = 0; i < SMOKE; i++) {
        const p = particles[SPARKS + i];
        const rise = progress * (0.52 + p.size) * (i % 4 === 0 ? 0.34 : 1);
        const x = r * (p.vx * 0.17 * Math.sqrt(rise) + wind * progress * 0.68);
        const y = r * (-0.08 + p.vy * 0.22 * rise - 0.53 * Math.sqrt(rise));
        const size = r * (0.32 + 0.92 * p.size) * (0.52 + Math.sqrt(rise));
        ctx.globalAlpha = 0.61 * clamp(progress * 11) * clamp((1 - progress) * (p.life + 1.4));
        ctx.drawImage(art.smoke[i % 3], x - size * 0.5, y - size * 0.5, size, size);
    }
    ctx.globalAlpha = 1;
}

// Количество, веер, время жизни и гравитация берутся из штатного пула.
// При попадании в броню движок вместо комьев выпускает цветные осколки.
export function paintDebris(
    ctx: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    particles: readonly TParticle[],
    scale: number,
    foreground: boolean,
) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.active) continue;
        const age = p.maxLife - p.life;
        const fade = Math.min(1, (p.life / p.maxLife) * 2.5);
        // Часть камней уходит за фронт огня. Иначе при замедлении все 32
        // комка мощного заряда закрывают белое ядро одним чёрным пятном.
        const hit = DAMAGE_PARTICLE_COLORS.includes(p.color);
        if ((hit || i % 4 === 0) !== foreground) continue;
        if (hit) {
            const size = Math.max(2, scale * p.size * 1.6);
            ctx.globalAlpha = fade;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
            continue;
        }
        // Увеличиваем разлёт относительно центра каждого залпа под масштаб
        // фактуры огня. По текущей скорости восстанавливаем уже пройденную
        // часть дуги (пул прибавляет гравитацию до перемещения).
        const extra = Math.max(0, scale * 1.65 - 1);
        const x = p.x + extra * p.vx * age;
        const y = p.y + extra * (p.vy - (p.gravity * (age - 1)) / 2) * age;
        const w = Math.max(3, p.size * Math.max(0.7, scale) * 2.55);
        const [sx, sy, sw, sh] = ROCKS[i % ROCKS.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.vx * age * 0.085);
        ctx.globalAlpha = fade * clamp(age / 7);
        ctx.drawImage(sheet, sx, sy, sw, sh, -w * 0.5, -w * 0.5, w, w);
        ctx.restore();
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
) {
    const count = Math.min(
        SPARKS,
        Math.round((SPARKS * spec.groundBurstCount) / DEFAULT_SPEC.groundBurstCount),
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
        const p = particles[i];
        const age = t / p.life;
        if (age > 1) continue;
        const fall = 3 * t * t;
        const x = r * p.vx * t * 0.92;
        const y = r * (p.vy * t + fall);
        const w = Math.max(1, r * 0.041 * p.size);
        const a = clamp((1 - age) * 2) * 0.58;
        glow(ctx, art.heat, x, y, 4 * w, 0.75 * a);
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 3 ? '#ffc039' : CHARGES[spec.silhouette].heat;
        ctx.fillRect(x - w * 0.5, y - w * 0.5, w, w);
        if (i % 3 === 0) continue;
        const tail = Math.min(t, 0.022 * (1 - age) ** 2);
        ctx.lineWidth = w * 0.78;
        ctx.strokeStyle = CHARGES[spec.silhouette].heat;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.vx * tail * r, y - (p.vy + 6 * t) * tail * r);
        ctx.stroke();
    }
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
    if (charge.front) {
        const { core, rim } = charge.front;
        const radius = size * (spec.groundColumn ? 2 : 1.65);
        const lift = spec.groundColumn ? 0 : y;
        ctx.globalAlpha = 1 - cool;
        if (spec.groundColumn) {
            // Граница между выбросом и заглублением совпадает с ударом.
            const half = Math.floor(core.height / 2);
            const rise = radius * (1.7 + 0.6 * cool);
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
        } else {
            ctx.drawImage(core, -radius, lift - radius, 2 * radius, 2 * radius);
        }
        if (rim && !reduced) {
            const outer = radius * (1.05 + t * 1.85);
            ctx.globalAlpha = 0.88 * clamp(1 - cool * 1.65);
            ctx.drawImage(rim, -outer, lift - outer, 2 * outer, 2 * outer);
        }
        if (!spec.groundColumn && !reduced) {
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, charge.light, 0, lift, radius * 1.24, 0.77 * (1 - cool));
        }
        ctx.restore();
        return;
    }
    ctx.globalAlpha = 0.67 - cool * 0.46;
    const frame = Math.floor(9 * cool);
    ctx.drawImage(
        art.fire[frame],
        -1.5 * size,
        -size * (62 / 32 + 0.52 * cool),
        3 * size,
        (76 / 32) * size,
    );
    // Поверх движущегося фронта на пике проступает очищенная фактура
    // исходной вспышки. Крупные обломки движутся независимо от этого слоя.
    ctx.globalAlpha = clamp(1 - cool * 1.65);
    ctx.drawImage(
        art.sheet,
        ...HERO_ATLAS.fire,
        -1.56 * size,
        -size * (2.15 + 0.32 * cool),
        3 * size,
        2.33 * size,
    );
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, art.light, 0, y, size * 0.82, reduced ? 0.14 : 0.22 * (1 - cool));
    if (!reduced) glow(ctx, art.light, 0, y, size * 2.4, clamp(1 - t * 7));
    ctx.restore();
}

export class ShotEffects {
    private readonly art: TArt;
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
    private x = 0;
    private y = 0;
    private angle = 0;
    private scale = 1;
    private firedAt = -Infinity;
    private impactAt = -Infinity;
    private tailEnd = -Infinity;
    private shooter?: Readonly<Tank>;
    private struck?: Readonly<Tank>;
    private hitAt = -Infinity;
    private readonly reduced: boolean;

    constructor(seed: string | number, reduced: boolean, parts: HTMLImageElement) {
        this.art = makeBlastArt(parts);
        this.debris = createDebris(seed + '::wow-debris');
        this.reduced = reduced;
    }

    // Держим хвост и ещё видимые очаги в системе координат нового экрана.
    resize(sx: number, sy: number, scale: number) {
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

    fire(tank: Readonly<Tank>, bullet: Readonly<Bullet>, now: number) {
        this.spec = bullet.spec;
        this.shooter = tank;
        this.firedAt = now;
        const extension = muzzleExtension(tank.scale);
        this.x = bullet.x + Math.cos(tank.gunpointAngle) * extension;
        this.y = bullet.y + Math.sin(tank.gunpointAngle) * extension;
        this.angle = tank.gunpointAngle;
        this.scale = tank.scale;
        this.wake.reset();
        this.wake.add(bullet.x, bullet.y);
    }

    impact(bullet: Readonly<Bullet>, now: number) {
        const f = this.foci[this.next];
        this.next = (this.next + 1) % this.foci.length;
        f.x = bullet.explosionCenterX;
        f.y = bullet.explosionCenterY;
        f.spec = bullet.spec;
        f.start = now;
        f.radius =
            Math.max(30, WORLD_UNITS.explosionMaxRadius * this.scale) *
            bullet.spec.foci[bullet.focusIndex].radiusFactor;
        this.impactAt = now;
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
        return now - this.impactAt < LIFETIME || now - this.firedAt < 640;
    }

    illumination(tank: Readonly<Tank>, now: number) {
        if (this.reduced) return 0;
        let intensity = tank === this.shooter ? clamp(1 - (now - this.firedAt) / 150) * 0.7 : 0;
        for (const f of this.foci) {
            if (now - f.start >= 560) continue;
            const distance = Math.hypot(f.x - tank.gunpointX, f.y - tank.gunpointY);
            const power = clamp(1 - distance / (f.radius * 3.1));
            intensity = Math.max(intensity, power * (1 - (now - f.start) / 560));
        }
        return intensity;
    }

    /** Дым уходит за силуэт, отсвет ползёт вдоль фактической кромки
     * рельефа. На резком склоне он не висит в пустоте над землёй. */
    behindTanks(
        ctx: CanvasRenderingContext2D,
        now: number,
        wind: number,
        height: number,
        heights: readonly number[],
    ) {
        for (const f of this.foci) {
            if (now - f.start >= LIFETIME) continue;
            const t = (now - f.start) / 1000;
            ctx.save();
            ctx.translate(f.x, f.y);
            paintSmoke(ctx, this.art, this.debris, t, f.radius, wind * 100);
            ctx.restore();
            if (this.reduced || f.spec.groundColumn || t >= 1) continue;
            const spread = f.radius * (2.3 - 0.9 * t);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = CHARGES[f.spec.silhouette].heat;
            const step = Math.max(2, Math.round(this.scale * 3));
            const to = Math.min(heights.length, f.x + spread);
            for (let x = Math.max(0, Math.floor(f.x - spread)); x < to; x += step) {
                const y = height - heights[x];
                const k = clamp(1 - ((x - f.x) ** 2 + (y - f.y) ** 2) / (spread * spread));
                ctx.globalAlpha = k * k * (1 - t) * 0.79;
                ctx.fillRect(x, y - 1, step, Math.max(1, 6 * this.scale * k));
            }
            ctx.restore();
        }
    }

    private muzzle(ctx: CanvasRenderingContext2D, now: number) {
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
                    Math.cos(this.angle) * offset - d / 2,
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
        );
    }

    draw(ctx: CanvasRenderingContext2D, now: number, particles: readonly TParticle[]) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        this.muzzle(ctx, now);
        if (!this.reduced) paintDebris(ctx, this.art.sheet, particles, this.scale, false);
        for (const f of this.foci) {
            if (now - f.start >= LIFETIME) continue;
            const t = (now - f.start) / 1000;
            ctx.save();
            ctx.translate(f.x, f.y);
            if (!this.reduced && !f.spec.groundColumn)
                paintSparks(ctx, this.art, this.debris, t, f.radius, f.spec);
            paintFire(ctx, this.art, t, f.radius, this.reduced, f.spec);
            ctx.restore();
        }
        if (!this.reduced) paintDebris(ctx, this.art.sheet, particles, this.scale, true);
        ctx.restore();
    }
}
