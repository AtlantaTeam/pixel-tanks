import { FinishCaption } from './finish-caption';
import { KnockoutArt } from './knockout-art';
import { Knockout } from './knockout';
import { BattleRadio } from './battle-radio';
import { TankMotion } from './tank-motion';
import { ArenaView } from './arena-view';
import {
    DEFAULT_WORLD,
    otherPilot,
    type EWeaponKind,
    type TPilot,
    type TVersus,
    type TWorld,
} from '@/shared/model';
import { PILOTS } from '../pilots.messages';
import type { TShotResult } from '../battle-round';
import { Sight } from './sight';
import { ShotStrip } from './shot-strip';
import { getTankSkinById, type TTankSkin } from '@/entities/tank-skins';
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
import { makeTankArt, type TTankArt, barrelReadoutY } from './tank-art';
import { TankLayer } from './tank-layer';
import { LivingSky } from './living-sky';
import { makeSky, SKY, type TSkyPlanes } from './sky-layer';
import { surface } from './pixel-art';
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
    world?: TWorld;
    versus?: TVersus;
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
    readonly world: TWorld;
    private readonly duel: boolean;
    private pilot?: TPilot;
    private spare?: { art: TTankArt; machine: TankLayer };
    readonly wind: WindLayer;
    readonly sight: Sight;
    readonly view: ArenaView;
    readonly strip?: ShotStrip;
    readonly finish: Knockout;
    private readonly finale = new KnockoutArt();
    private readonly caption = new FinishCaption();
    private readonly light: TSceneLight;
    private readonly seed: string | number;
    private readonly tanks: TTankArt[];
    readonly shots: ShotEffects;
    readonly barrelReadoutY = barrelReadoutY;
    private readonly sky: LivingSky;
    private readonly planes: TSkyPlanes = {};
    private background?: HTMLCanvasElement;
    private vista!: CanvasRenderingContext2D;
    private skyTime = -Infinity;
    private lastFlash = -Infinity;
    private zone?: TArenaZone;
    readonly terrain: TerrainLayer;
    private readonly grass: Grass;
    private readonly machines: TankLayer[];
    private readonly actors: TankMotion[];
    private readonly reduced: boolean;
    private aiming = false;
    private readonly radio: BattleRadio;

    constructor({
        seed,
        world = DEFAULT_WORLD,
        versus,
        reduced,
        parts,
        player,
        enemy,
        light,
        weather,
        captureComic,
    }: TSceneOptions) {
        this.world = world;
        this.pilot = versus?.first;
        this.duel = versus?.mode === 'duel';
        this.sight = new Sight(versus?.assist.some(Boolean));
        this.seed = seed;
        this.finish = new Knockout(reduced);
        this.view = new ArenaView(reduced, this.finish);
        this.reduced = reduced;
        if (captureComic) this.strip = new ShotStrip(this.view, this.duel);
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
            makeTankArt(parts, true, enemy, this.light, this.duel),
        ];
        if (versus?.mode === 'team') {
            const skin = getTankSkinById(PILOTS[otherPilot(versus.first)].skin);
            const art = makeTankArt(parts, false, skin, this.light);
            this.spare = { art, machine: new TankLayer(art) };
        }
        this.shots = new ShotEffects(seed, reduced, parts, this.finish);
        this.radio = new BattleRadio(this.view, this.tanks[1], this.shots);
        this.machines = this.tanks.map((art) => new TankLayer(art));
        this.actors = [new TankMotion(this.wind), new TankMotion(this.wind)];
    }

    /** У экипажа одна позиция и броня. Меняем готовый комплект рисунков
     * только при передаче управления. Осыпание и поза танка не прерываются. */
    setPilot(pilot: TPilot) {
        if (pilot === this.pilot) return;
        this.pilot = pilot;
        if (this.spare) {
            const { art, machine } = this.spare;
            this.spare.art = this.tanks[0];
            this.spare.machine = this.machines[0];
            this.tanks[0] = art;
            this.machines[0] = machine;
        }
    }

    marker(ctx: CanvasRenderingContext2D, tank: Tank, pilot: TPilot) {
        const k = 1 / this.view.scale;
        const x = tank.gunpointX;
        const y = tank.gunpointY - 43 * tank.scale - 12 * k;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, k);
        ctx.fillStyle = '#100a1d';
        ctx.fillRect(-12, -12, 24, 7);
        ctx.fillRect(-8, -5, 16, 4);
        ctx.fillRect(-4, -1, 8, 4);
        ctx.fillStyle = PILOTS[pilot].color;
        ctx.fillRect(-10, -10, 20, 3);
        ctx.fillRect(-6, -7, 12, 4);
        ctx.fillRect(-2, -3, 4, 4);
        ctx.restore();
    }

    /** Отчёт о выстреле один для всех очагов. На него реагируют обе машины,
     * и в реплее тоже, где комикс не снимается. */
    report(result: TShotResult, now: number) {
        this.finish.begin(result, now);
        if (this.finish.active) this.finale.begin();
        if (!this.duel) this.radio.receive(result, now);
        this.actors[0].react(result, false, now);
        this.actors[1].react(result, true, now);
        this.strip?.impact(result, now);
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
            this.vista = surface(width + 32, height + 32);
            this.vista.translate(16, 16);
            this.vista.imageSmoothingEnabled = false;
            this.skyTime = -Infinity;
            this.wind.bindPanel(ctx.canvas);
            this.wind.resize(width, zone);
            this.zone = zone;
        }
        this.aiming = aiming;
        if (this.finish.active) this.wind.continueAt(now);
        ctx.imageSmoothingEnabled = false;
        // Облака и звёзды сдвигаются медленнее снаряда. Кешируем дальние
        // планы в одной текстуре. При просадке разводим подсветку ближней
        // травы и далёкого неба по разным кадрам вспышки.
        const vista = this.vista;
        const fresh = this.lastFlash !== this.shots.lastFlash;
        const delay = this.wind.sparse && now === this.shots.lastFlash;
        const cadence = this.wind.sparse ? 146 : 62;
        if (
            !Number.isFinite(this.skyTime) ||
            (!delay && (fresh || now - this.skyTime >= cadence))
        ) {
            this.skyTime = now;
            this.lastFlash = this.shots.lastFlash;
            vista.drawImage(this.background, -16, -16);
            this.sky.atmosphere(vista, width, zone, this.wind);
            this.wind.drawClouds(vista, this.shots, now, this.view);
            // Компенсируем часть сдвига неба для параллакса гор и леса.
            // Остальное смещение применяем на каждом кадре при выводе.
            if (this.planes.near && this.planes.trees) {
                vista.drawImage(
                    this.planes.near,
                    -16 + shakeX * 0.25,
                    -16 + shakeY * 0.25,
                    width + 32,
                    height + 32,
                );
                vista.drawImage(
                    this.planes.trees,
                    -16 + shakeX * 0.55,
                    -16 + shakeY * 0.55,
                    width + 32,
                    height + 32,
                );
            }
            this.sky.horizon(vista, width, zone, this.wind, shakeX * 0.55);
        }
        ctx.drawImage(vista.canvas, -16 - shakeX * 0.86, -16 - shakeY * 0.86);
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
        const index = enemy ? 1 : 0;
        const actor = this.actors[index];
        actor.observe(tank, enemy, now, enemy ? !!kind : this.aiming, this.reduced);
        actor.recoil = this.shots.recoil(tank, now);
        actor.hit = this.shots.hit(tank, now);
        actor.illumination = this.shots.illumination(tank, now);
        actor.flareX = this.shots.flareX;
        actor.sleeve = kind && this.shots.sleeve(kind);
        if (this.zone) this.finish.pose(actor, tank, enemy, now, this.zone, this.view, heights);
        if (actor.critical)
            this.shots.exhaust(ctx, tank, enemy, this.wind, actor.wrecked ? actor.finale : -1);
        this.machines[index].draw(
            ctx,
            tank,
            actor,
            heights,
            this.terrain.revision,
            this.view.scale,
        );
        if (this.finish.active) {
            this.finale.draw(ctx, tank, enemy, actor);
            if (enemy && this.zone) {
                this.caption.draw(
                    ctx,
                    this.tanks[actor.wrecked ? 1 : 0],
                    actor.finale,
                    this.zone,
                    tank.innerWidth,
                    tank.innerHeight,
                    this.finale.locale,
                    actor.wrecked && this.actors[0].wrecked,
                );
            }
        } else if (!this.duel && this.zone)
            this.radio.update(ctx.canvas, tank, enemy, this.zone, now, actor.face);
    }
}
