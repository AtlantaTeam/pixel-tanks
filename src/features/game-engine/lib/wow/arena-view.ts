import type { TArenaZone } from '../arena-insets';
import type { Bullet } from '../bullet';
import type { Knockout } from './knockout';
import type { Tank } from '../tank';

/** Физика работает в исходном поле. На узком экране берём крупнее участок
 * с двумя машинами. Общий масштаб по X и Y сохраняет угол оттяжки. */
export class ArenaView {
    scale = 1;
    x = 0;
    y = 0;
    private previous = 0;
    private tracking = 0;
    private followX = 0;
    private followY = 0;

    constructor(
        private readonly reduced: boolean,
        private readonly finish?: Knockout,
    ) {}

    fit(
        width: number,
        height: number,
        zone: TArenaZone,
        player: Tank,
        enemy: Tank,
        bullet: Bullet | undefined,
        now: number,
    ) {
        const half = player.tankWidth * 0.76;
        const left = Math.min(player.gunpointX, enemy.gunpointX);
        const right = Math.max(player.gunpointX, enemy.gunpointX);
        const low = Math.max(player.y, enemy.y);
        const high = Math.min(player.y, enemy.y);
        const zoom = height < 540 ? 1 : width < 600 ? 1.42 : width < 960 ? 1.24 : 1;
        const z = Math.max(
            1,
            Math.min(
                zoom,
                (width - 10) / (right - left + 2 * half),
                (zone.height - half * 2) / Math.max(1, low - high),
            ),
        );
        const sx = Math.max(width * (1 - z), Math.min(0, width * 0.5 - (left + right) * 0.5 * z));
        const sy = Math.max(
            height * (1 - z),
            Math.min(
                0,
                zone.top + zone.height * 0.68 - (low + high) * 0.5 * z,
                zone.top + zone.height - half * z - low * z,
            ),
        );
        const dt = Math.max(0, Math.min(80, now - this.previous));
        this.previous = now;
        let tx = 0;
        let ty = 0;
        if (bullet && !bullet.detonated && !this.reduced && z > 1) {
            const x = bullet.x * z + sx;
            const y = bullet.y * z + sy;
            const edge = 46;
            tx = x < edge ? edge - x : Math.min(0, width - edge - x);
            ty = Math.max(0, zone.top + edge - y);
            this.tracking = now + 540;
        }
        const blend = this.reduced ? 1 : Math.min(1, dt / (tx || ty ? 58 : 117));
        this.followX += (tx - this.followX) * blend;
        this.followY += (ty - this.followY) * blend;
        if (now > this.tracking || z === 1) this.followY = this.followX = 0;
        this.scale = z;
        this.x = Math.round(Math.max(width * (1 - z), Math.min(0, sx + this.followX)));
        this.y = Math.round(Math.max(height * (1 - z), Math.min(0, sy + this.followY)));
        this.finish?.focus(this, player, enemy, zone, now);
    }

    get finale() {
        return !this.reduced && this.finish?.active;
    }

    projectX(x: number) {
        return x * this.scale + this.x;
    }
    projectY(y: number) {
        return y * this.scale + this.y;
    }
    apply(ctx: CanvasRenderingContext2D) {
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);
    }
}
