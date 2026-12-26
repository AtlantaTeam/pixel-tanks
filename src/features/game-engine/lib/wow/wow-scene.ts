import { whenDecoded } from '@/shared/lib/canvas';
import { createSeededRandom } from '@/shared/lib/random';
import type { TArenaZone } from '../arena-insets';
import type { Bullet } from '../bullet';
import type { Ground } from '../ground';
import { pickSkyPreset } from '../sky-preset';
import { computeWorldScale } from '../world-scale';
import type { Tank } from '../tank';
import { HERO_ATLAS } from './hero-atlas';
import { ShotEffects } from './shot-effects';
import { makeTankArt, paintTank, contactShadow } from './tank-art';
import { makeSky } from './sky-layer';
import { TerrainLayer } from './terrain-layer';

let sheet: Promise<HTMLImageElement | undefined> | undefined;

export function loadHeroParts() {
    sheet ??= new Promise<HTMLImageElement | undefined>((resolve) => {
        const image = new Image();
        image.onload = () => void whenDecoded(image).then(resolve);
        image.onerror = () => {
            sheet = undefined;
            resolve(undefined);
        };
        image.src = '/game/hero-parts.png';
    });
    return sheet;
}

export class WowScene {
    private readonly tanks: ReturnType<typeof makeTankArt>[];
    readonly shots: ShotEffects;
    private background?: HTMLCanvasElement;
    private zone?: TArenaZone;
    private readonly terrain: TerrainLayer;

    constructor(
        private readonly seed: string | number,
        reduced: boolean,
        private readonly parts: HTMLImageElement,
    ) {
        this.terrain = new TerrainLayer(
            parts,
            pickSkyPreset(seed).id,
            Math.floor(createSeededRandom(seed + '::wow-terrain')() * HERO_ATLAS.turf[2]),
        );
        this.tanks = [makeTankArt(parts, false), makeTankArt(parts, true)];
        this.shots = new ShotEffects(seed, reduced, parts);
    }

    landscape(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        ground: Readonly<Ground>,
        zone: TArenaZone,
        bullet: Readonly<Bullet> | undefined,
        now: number,
    ) {
        if (
            this.background?.width !== width + 32 ||
            this.background?.height !== height + 32 ||
            this.zone !== zone
        ) {
            if (this.background) {
                this.shots.resize(
                    width / Math.max(1, this.background.width - 32),
                    height / Math.max(1, this.background.height - 32),
                    computeWorldScale(width),
                );
            }
            this.background = makeSky(this.parts, this.seed, width, height, zone);
            this.zone = zone;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.background, -16, -16);
        this.shots.flight(ctx, bullet, now);
        this.terrain.draw(ctx, width, height, ground);
    }

    tank(
        ctx: CanvasRenderingContext2D,
        tank: Readonly<Tank>,
        enemy: boolean,
        now: number,
        heights: readonly number[],
    ) {
        contactShadow(ctx, tank, heights);
        const art = this.tanks[enemy ? 1 : 0];
        paintTank(
            ctx,
            tank,
            art,
            this.shots.recoil(tank, now),
            this.shots.hit(tank, now),
            this.shots.illumination(tank, now),
        );
    }
}
