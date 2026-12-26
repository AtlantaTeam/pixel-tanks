import { ArenaView } from './arena-view';
import type { EWeaponKind } from '@/shared/model';
import { Sight } from './sight';
import { ShotStrip } from './shot-strip';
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
import { LivingSky } from './living-sky';
import { makeSky, SKY, type TSkyPlanes } from './sky-layer';
import { Grass } from './grass';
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
    captureComic?: boolean;
};

export class WowScene {
    readonly wind: WindLayer;
    readonly sight = new Sight();
    readonly view: ArenaView;
    readonly strip?: ShotStrip;
    private readonly light: TSceneLight;
    private readonly seed: string | number;
    private readonly tanks: ReturnType<typeof makeTankArt>[];
    readonly shots: ShotEffects;
    readonly barrelReadoutY = barrelReadoutY;
    private readonly sky: LivingSky;
    private readonly planes: TSkyPlanes = {};
    private background?: HTMLCanvasElement;
    private zone?: TArenaZone;
    readonly terrain: TerrainLayer;
    private readonly grass: Grass;

    constructor({
        seed,
        reduced,
        parts,
        player,
        enemy,
        light,
        weather,
        captureComic,
    }: TSceneOptions) {
        this.seed = seed;
        this.view = new ArenaView(reduced);
        if (captureComic) this.strip = new ShotStrip(this.view);
        this.light = light ?? computeSceneLight(seed);
        const id = this.light.preset.id;
        this.sky = new LivingSky(seed, this.light);
        this.grass = new Grass(seed, this.light);
        this.wind = new WindLayer(
            seed,
            reduced,
            id === 'night',
            parts,
            SKY[id].cloud,
            weather,
            this.light.celestial.xFrac,
            id === 'day' ? '#bde75a' : this.light.edgeColor,
        );
        this.terrain = new TerrainLayer(
            parts,
            this.light,
            Math.floor(createSeededRandom(seed + '::wow-terrain')() * HERO_ATLAS.turf[2]),
            weather,
            reduced,
        );
        this.tanks = [
            makeTankArt(parts, false, player, this.light),
            makeTankArt(parts, true, enemy, this.light),
        ];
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
        shakeX = 0,
        shakeY = 0,
        aiming = false,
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
            this.background = makeSky(this.seed, width, height, zone, this.light, this.planes);
            this.wind.resize(width, zone);
            this.zone = zone;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.save();
        ctx.translate(-shakeX * 0.86, -shakeY * 0.86);
        ctx.drawImage(this.background, -16, -16);
        this.sky.atmosphere(ctx, width, zone, this.wind);
        this.wind.drawClouds(ctx, { shots: this.shots, now, view: this.view });
        ctx.restore();
        if (this.planes.near && this.planes.trees) {
            ctx.drawImage(
                this.planes.near,
                -16 - shakeX * 0.61,
                -16 - shakeY * 0.61,
                width + 32,
                height + 32,
            );
            ctx.drawImage(
                this.planes.trees,
                -16 - shakeX * 0.31,
                -16 - shakeY * 0.31,
                width + 32,
                height + 32,
            );
        }
        this.sky.horizon(ctx, width, zone, this.wind, -shakeX * 0.31);
        this.view.apply(ctx);
        this.wind.drawWeather(ctx, height, aiming);
        this.sky.fireflies(ctx, height, ground.heights, this.wind);
        this.shots.flight(ctx, bullet, now);
        this.wind.drawDust(ctx, height, ground.heights);
        this.terrain.draw(ctx, width, height, ground, this.wind.nightEdge);
        this.grass.draw(
            ctx,
            ground.heights,
            height,
            computeWorldScale(width),
            this.terrain,
            this.wind,
            this.shots,
            now,
        );
    }

    tank(
        ctx: CanvasRenderingContext2D,
        tank: Readonly<Tank>,
        enemy: boolean,
        now: number,
        heights: readonly number[],
        kind?: EWeaponKind,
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
            kind && this.shots.sleeve(kind),
            this.wind,
            this.shots.flareX,
        );
    }
}
