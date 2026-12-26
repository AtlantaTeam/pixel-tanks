import { createSeededRandom } from '@/shared/lib/random';
import { musicSet } from '@/shared/lib/audio';
import type { ShotEffects } from './shot-effects';
import type { ArenaView } from './arena-view';
import { buildCloudField, windFactor, Y_MIN, Y_MAX } from '../cloud-field';
import type { TArenaZone } from '../arena-insets';
import {
    buildPrecipField,
    precipAlphaScale,
    precipWindNorm,
    type TPrecipPreset,
} from '../precipitation';
import { advanceOffset, wrapOffset } from '../sky-parallax';
import { MAX_WIND } from '../wind';
import {
    buildWindDustField,
    windDustCount,
    WIND_DUST_BAND_MIN,
    WIND_DUST_BAND_MAX,
} from '../wind-dust';
import { HERO_ATLAS } from './hero-atlas';
import { surface } from './pixel-art';

function cloudMask(sheet: HTMLImageElement, color: string, big: boolean) {
    const [x, y, width, height] = big ? HERO_ATLAS.cloud : HERO_ATLAS.smallCloud;
    const ctx = surface(width, height);
    ctx.drawImage(sheet, x, y, width, height, 0, 0, width, height);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    return ctx.canvas;
}

function cloudsFor(seed: string | number, width: number, zone: TArenaZone) {
    return buildCloudField(seed, width).map((cloud) => {
        // Подгоняем полосу под открытое небо над горами и под HUD.
        const altitude = (cloud.yFrac - Y_MIN) / (Y_MAX - Y_MIN);
        const size = Math.round(
            Math.min(width * 0.39, zone.height * 0.41, (width < 600 ? 98 : 153) * cloud.scale),
        );
        const height = Math.round(size * 0.42 * cloud.squashY);
        return {
            x: width * cloud.xFrac,
            y: Math.round(zone.top + zone.height * (0.09 + 0.16 * altitude) - height / 2),
            size,
            height,
            speed: cloud.speed,
            alpha: cloud.alpha,
            mirror: cloud.mirror,
            big: cloud.sprite === 'cloud1',
        };
    });
}

/** Только оформление. При смене ветра интегрируется новый отрезок времени,
 * а не вся история боя с новым знаком. Физических тиков в ожидании не нужно. */
export class WindLayer {
    private readonly big: HTMLCanvasElement;
    private readonly small: HTMLCanvasElement;
    private clouds: ReturnType<typeof cloudsFor> = [];
    private readonly dust;
    private width = 0;
    private time?: number;
    private drift = 0;
    private count = 0;
    private breeze = 0;
    private strength = 0;
    private lastWind = 0;
    private readonly offset;
    private readonly hotBig;
    private readonly hotSmall;
    private readonly litBig;
    private readonly litSmall;
    private precipitation: ReturnType<typeof buildPrecipField> = [];
    private slowFrames = 0;
    private lastFrame = 0;
    private panel?: HTMLElement | null;
    private beat = -1;
    private lamp?: CSSStyleDeclaration;
    seconds = 0;
    sparse = false;
    pulse = 0;

    // Рисунок порыва проходит вдоль поля. Знак сохраняется даже в затишье.
    sway(x: number) {
        const direction = this.strength < 0 ? -1 : 1;
        const t = this.seconds * 1.65 - (direction * x) / 120 + this.offset;
        return this.strength * (0.77 + 0.29 * Math.sin(t) + 0.12 * Math.sin(t * 2.67));
    }

    private syncPulse() {
        const power = musicSet.level();
        const kick = 1 - musicSet.phase();
        const target =
            this.panel?.dataset.intensity === 'calm'
                ? 0
                : Math.min(1, power * (0.44 + 1.12 * kick * kick));
        this.pulse = target ? this.pulse * 0.48 + 0.52 * target : 0;
        // Не меняем наследуемую переменную на всей арене каждый кадр.
        // Свет в мире непрерывный, для текста хода хватает восьми ступеней.
        const value = Math.round(this.pulse * 8);
        if (value !== this.beat) {
            this.lamp?.setProperty('--battle-pulse', String(value / 8));
            this.beat = value;
        }
    }

    // Ночью, как у WindDust, силу ветра передаёт подсветка кромки.
    get nightEdge(): number {
        return this.breeze;
    }

    constructor(
        private readonly seed: string | number,
        private readonly reduced: boolean,
        private readonly night: boolean,
        sheet: HTMLImageElement,
        color: string,
        private readonly weather?: TPrecipPreset,
        private readonly lightX = 0.5,
        rim = '#cef98d',
    ) {
        this.offset = createSeededRandom(seed + '::gust')() * 6.28;
        this.hotBig = cloudMask(sheet, '#ff8736', true);
        this.hotSmall = cloudMask(sheet, '#ff8736', false);
        this.litBig = cloudMask(sheet, rim, true);
        this.litSmall = cloudMask(sheet, rim, false);
        this.big = cloudMask(sheet, color, true);
        this.small = cloudMask(sheet, color, false);
        this.dust = buildWindDustField(seed, MAX_WIND);
    }

    resize(width: number, zone: TArenaZone) {
        const next = width > 0 ? cloudsFor(this.seed, width, zone) : [];
        for (let i = 0; i < next.length && i < this.clouds.length; i++) {
            next[i].x = (this.clouds[i].x * width) / this.width;
        }
        this.width = width;
        this.clouds = next;
        this.precipitation =
            this.weather && !this.reduced ? buildPrecipField(this.seed, width, this.weather) : [];
    }

    /** Последние кадры после остановки физики ещё идут на ветру. */
    continueAt(now: number) {
        if (now > this.lastFrame) this.advance(now, this.lastWind);
    }

    advance(now: number, wind: number): boolean {
        this.lastWind = wind;
        const count = windDustCount(wind);
        const edge = this.night && count ? 0.15 + 0.35 * Math.abs(precipWindNorm(wind)) : 0;
        const changed = this.breeze !== edge;
        this.breeze = edge;
        this.strength = precipWindNorm(wind);
        if (this.reduced || this.width <= 0) return changed;
        const frame = now - this.lastFrame;
        this.lastFrame = now;
        // Быстро разгружаем тяжёлую серию кадров. Назад к полной
        // детализации возвращаемся только после устойчивого восстановления.
        if (frame < 240) {
            const cost = frame > 47 ? 12 : frame > 28 ? 4 : -1;
            this.slowFrames = Math.max(0, Math.min(32, this.slowFrames + cost));
        }
        if (this.slowFrames < 3) this.sparse = false;
        else if (this.slowFrames >= (this.width < 760 ? 10 : 24)) this.sparse = true;

        this.time ??= now;
        if (now - this.time < (this.sparse ? 45 : 32)) return changed;
        const dt = Math.min(160, now - this.time);
        this.time = now;
        this.seconds += dt / 1000;
        this.syncPulse();
        const factor = windFactor(wind);
        for (const cloud of this.clouds) {
            const gust = 0.82 + Math.abs(this.sway(cloud.x)) * 0.3;
            cloud.x = advanceOffset(cloud.x, cloud.speed * factor * gust, dt, this.width);
        }
        this.drift += this.strength * dt * 0.00022;
        this.count = this.night ? 0 : count;
        const weather = this.weather;
        if (weather) {
            for (const p of this.precipitation) {
                const gust = this.sway(p.xFrac * this.width);
                p.xFrac = advanceOffset(p.xFrac, weather.driftSpeed * gust * p.speed, dt, 1);
                p.yFrac = advanceOffset(p.yFrac, weather.fallSpeed * p.speed, dt, 1);
            }
        }
        return true;
    }

    drawWeather(ctx: CanvasRenderingContext2D, height: number, dimmed: boolean) {
        const w = this.weather;
        if (!w?.shape) return;
        ctx.save();
        if (this.reduced && w.reducedMotionHaze) {
            ctx.globalAlpha = w.reducedMotionHaze.alpha;
            ctx.fillStyle = w.reducedMotionHaze.color;
            ctx.fillRect(0, 0, this.width, height);
        }
        ctx.fillStyle = w.color;
        const alpha = precipAlphaScale(dimmed);
        for (let i = 0; i < this.precipitation.length; i += this.sparse ? 2 : 1) {
            const p = this.precipitation[i];
            const x = Math.round(p.xFrac * this.width);
            const y = Math.round(p.yFrac * height);
            const gust = this.sway(x);
            const len = Math.max(2, Math.round(p.scale * p.length * 4));
            ctx.globalAlpha = p.alpha * alpha;
            if (w.shape === 'square') {
                const size = Math.round(1.7 * p.scale);
                ctx.fillRect(x + Math.round(4 * Math.sin(i + this.seconds * 2)), y, size, size);
            } else if (w.shape === 'line') {
                for (let j = 0; j < len; j++)
                    ctx.fillRect(x + Math.round(j * gust * 0.55), y + j, 1, 1);
            } else {
                ctx.fillRect(x, y, (gust < 0 ? -1 : 1) * len, 1);
            }
        }
        ctx.restore();
    }

    bindPanel(canvas: HTMLCanvasElement) {
        this.panel = canvas.closest<HTMLElement>('.battle');
        this.lamp = this.panel?.querySelector<HTMLElement>('.turn-label strong')?.style;
    }

    /** На главной боевых вспышек нет, там нужны только облака и светило. */
    drawClouds(ctx: CanvasRenderingContext2D, shots?: ShotEffects, now = 0, view?: ArenaView) {
        ctx.save();
        for (const cloud of this.clouds) {
            const mask = cloud.big ? this.big : this.small;
            const x = Math.round(cloud.x - cloud.size / 2);
            ctx.globalAlpha = cloud.alpha * (this.night ? 0.63 : 0.89);
            ctx.save();
            if (cloud.mirror) {
                ctx.translate(x + cloud.size, cloud.y);
                ctx.scale(-1, 1);
            } else {
                ctx.translate(x, cloud.y);
            }
            ctx.drawImage(mask, 0, 0, cloud.size, cloud.height);
            const facing = 1 - Math.min(1, Math.abs(cloud.x / this.width - this.lightX) * 3);
            const reflected =
                shots && view
                    ? shots.lightAt(
                          (cloud.x - view.x) / view.scale,
                          (cloud.y - view.y) / view.scale,
                          now,
                          7,
                      )
                    : 0;
            ctx.save();
            if (facing > 0) {
                ctx.globalAlpha = facing * (0.29 + this.pulse * 0.08);
                ctx.drawImage(
                    cloud.big ? this.litBig : this.litSmall,
                    0,
                    0,
                    cloud.size,
                    cloud.height,
                );
            }
            if (reflected > 0) {
                ctx.globalAlpha = 0.6 * reflected;
                ctx.drawImage(
                    cloud.big ? this.hotBig : this.hotSmall,
                    0,
                    0,
                    cloud.size,
                    cloud.height,
                );
            }
            ctx.restore();
            // Уходящая за край половина появляется с противоположной стороны.
            const span = cloud.mirror ? -this.width : this.width;
            if (x < 16) ctx.drawImage(mask, span, 0, cloud.size, cloud.height);
            if (x + cloud.size > this.width - 16)
                ctx.drawImage(mask, -span, 0, cloud.size, cloud.height);
            ctx.restore();
        }
        ctx.restore();
    }

    drawDust(ctx: CanvasRenderingContext2D, height: number, heights: readonly number[]) {
        if (!this.count || this.sparse) return;
        ctx.save();
        ctx.fillStyle = '#ffdb91';
        for (let i = 0; i < this.count; i++) {
            const p = this.dust[i];
            const x = Math.floor(wrapOffset(p.xFrac + this.drift * p.speed, 1) * this.width);
            const lift = (p.yFrac - WIND_DUST_BAND_MIN) / (WIND_DUST_BAND_MAX - WIND_DUST_BAND_MIN);
            const y = height - heights[x] - Math.round(4 + 30 * lift);
            ctx.globalAlpha = p.alpha;
            ctx.fillRect(x, y, p.speed > 1 ? 3 : 2, 1);
        }
        ctx.restore();
    }
}
