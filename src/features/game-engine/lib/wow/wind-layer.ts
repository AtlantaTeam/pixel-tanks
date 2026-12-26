import { buildCloudField, windFactor, Y_MIN, Y_MAX } from '../cloud-field';
import type { TArenaZone } from '../arena-insets';
import { precipWindNorm } from '../precipitation';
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
    ) {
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
    }

    advance(now: number, wind: number): boolean {
        const count = windDustCount(wind);
        const edge = this.night && count ? 0.15 + 0.35 * Math.abs(precipWindNorm(wind)) : 0;
        let moved = this.breeze !== edge;
        this.breeze = edge;
        if (this.reduced || this.width <= 0) return moved;
        this.time ??= now;
        const dt = now - this.time;
        if (dt < 32) return moved;
        this.time = now;
        const factor = windFactor(wind);
        for (const cloud of this.clouds) {
            const x = advanceOffset(cloud.x, cloud.speed * factor, dt, this.width);
            if (Math.round(x - cloud.size / 2) !== Math.round(cloud.x - cloud.size / 2))
                moved = true;
            cloud.x = x;
        }
        if (this.night) return moved;
        this.drift += precipWindNorm(wind) * dt * 0.00022;
        moved ||= this.count !== count || count > 0;
        this.count = count;
        return moved;
    }

    drawClouds(ctx: CanvasRenderingContext2D) {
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
        if (!this.count) return;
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
