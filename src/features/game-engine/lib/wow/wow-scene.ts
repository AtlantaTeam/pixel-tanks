import type { TTankSkin } from '@/entities/tank-skins';
import { whenDecoded } from '@/shared/lib/canvas';
import { createSeededRandom } from '@/shared/lib/random';
import type { TArenaZone } from '../arena-insets';
import type { Bullet } from '../bullet';
import type { Ground } from '../ground';
import { computeSceneLight, type TSceneLight } from '../scene-light';
import type { TPrecipPreset } from '../precipitation';
import { WindLayer } from './wind-layer';
import { computeWorldScale } from '../world-scale';
import type { Tank } from '../tank';
import { HERO_ATLAS } from './hero-atlas';
import { ShotEffects } from './shot-effects';
import { makeTankArt, paintTank, contactShadow, barrelReadoutY } from './tank-art';
import { makeSky, SKY } from './sky-layer';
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

type TSceneOptions = {
    seed: string | number;
    reduced: boolean;
    parts: HTMLImageElement;
    player: TTankSkin;
    enemy: TTankSkin;
    light?: TSceneLight;
    weather?: TPrecipPreset;
};

export class WowScene {
    readonly wind: WindLayer;
    private readonly light: TSceneLight;
    private readonly seed: string | number;
    private readonly tanks: ReturnType<typeof makeTankArt>[];
    readonly shots: ShotEffects;
    readonly barrelReadoutY = barrelReadoutY;
    private background?: HTMLCanvasElement;
    private zone?: TArenaZone;
    private readonly terrain: TerrainLayer;

    constructor({ seed, reduced, parts, player, enemy, light, weather }: TSceneOptions) {
        this.seed = seed;
        this.light = light ?? computeSceneLight(seed);
        const id = this.light.preset.id;
        this.wind = new WindLayer(seed, reduced, id === 'night', parts, SKY[id].cloud);
        this.terrain = new TerrainLayer(
            parts,
            this.light,
            Math.floor(createSeededRandom(seed + '::wow-terrain')() * HERO_ATLAS.turf[2]),
            weather,
            reduced,
        );
        this.tanks = [makeTankArt(parts, false, player), makeTankArt(parts, true, enemy)];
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
            this.background = makeSky(this.seed, width, height, zone, this.light);
            this.wind.resize(width, zone);
            this.zone = zone;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.background, -16, -16);
        this.wind.drawClouds(ctx);
        this.shots.flight(ctx, bullet, now);
        this.terrain.draw(ctx, width, height, ground, this.wind.nightEdge);
        this.wind.drawDust(ctx, height, ground.heights);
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
