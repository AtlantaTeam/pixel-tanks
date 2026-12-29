import { getTankSkinById, DEFAULT_TANK_SKIN_ID, type TTankSkinId } from '@/entities/tank-skins';
import { Tank } from '../tank';
import { TankMotion } from '../wow/tank-motion';
import { lookout } from '../wow/tank-face';
import { makeTankArt, paintTank, muzzleExtension } from '../wow/tank-art';
import { WORLD_UNITS } from '../world-scale';
import { halo } from '../wow/pixel-art';
import { composeMenu, clamp01, smooth, type TMenuLayout } from './composition';
import { MenuLandscape } from './menu-landscape';
import { Salvo } from './salvo';
import type { TWorldArt } from '../wow/worlds/t-world-art';
import { worldPreview } from '../wow/worlds/preview';

const LAUNCH = 180;
export const LOGO_IMPACT = 680;
const HORIZON = -0.091;
type TSound = (stage: 'fire' | 'hit' | 'track', pan: number, duration: number) => void;

/** Две отдельные выставочные машины. Ни один ход и ни одно случайное
 * число из будущего боя не нужны для этой сцены. */
export class MenuArt {
    private readonly battle;
    private readonly tanks = new Map<TTankSkinId, ReturnType<typeof makeTankArt>>();
    private enemy;
    private world?: TWorldArt;
    private readonly motion = new TankMotion();
    private readonly eye = halo('#ff4216');
    private landscape!: MenuLandscape | ReturnType<typeof worldPreview>;
    private prop!: Tank;
    private selection = DEFAULT_TANK_SKIN_ID;
    private selectedAt = -Infinity;
    private changeSide = 1;
    private shotAt = -Infinity;
    private impactAt = -Infinity;
    private nextShot = 1820;
    private opponent = false;
    private fired = false;
    private hit = false;
    private targetX = 0.5;
    private targetY = 0.62;
    private direction = 0;
    private shotAngle = 0;
    private targetAltitude = 0;
    private stageX = 0;
    private stageY = 0;
    private crossing = false;
    private pan = 0;
    private look = 0;
    layout!: TMenuLayout;

    constructor(
        private readonly sheet: HTMLImageElement,
        logo: HTMLImageElement,
        private reduced: boolean,
        private readonly sound?: TSound,
    ) {
        this.battle = new Salvo(sheet, logo);
        this.enemy = makeTankArt(sheet, true, getTankSkinById('classic-crimson'));
        this.skin(DEFAULT_TANK_SKIN_ID);
    }

    private skin(id: TTankSkinId) {
        let art = this.tanks.get(id);
        if (!art) {
            art = makeTankArt(this.sheet, false, getTankSkinById(id), undefined, false, this.world);
            this.tanks.set(id, art);
        }
        return art;
    }

    show(world: TWorldArt | undefined, time: number) {
        if (this.world === world || this.crossing) return;
        this.world = world;
        this.battle.material = world?.armory();
        this.tanks.clear();
        this.enemy = makeTankArt(
            this.sheet,
            true,
            getTankSkinById('classic-crimson'),
            undefined,
            false,
            world,
        );
        this.skin(this.selection);
        this.selectedAt = -Infinity;
        this.nextShot = time + 1600;
        if (this.layout) this.resize(this.layout.width, this.layout.height);
    }

    resize(w: number, h: number) {
        this.layout = composeMenu(w, h);
        this.landscape = this.world
            ? worldPreview(this.layout, this.world, this.sheet, this.reduced)
            : new MenuLandscape(this.layout, this.sheet, this.reduced);
        const scale = this.layout.hull / (WORLD_UNITS.tankWidth * 1.22);
        this.prop = new Tank(
            (-WORLD_UNITS.tankWidth * scale) / 2,
            0,
            w,
            h,
            0,
            [],
            undefined,
            undefined,
            scale,
        );
        if (!this.crossing) {
            this.shotAt = this.impactAt = -Infinity;
            this.fired = this.hit = false;
            this.battle.reset();
        }
    }

    select(id: TTankSkinId, now: number, side: number) {
        if (this.selection === id) return;
        this.skin(id);
        this.selection = id;
        if (!this.reduced && side !== 0) {
            this.changeSide = side;
            this.selectedAt = now;
            this.sound?.('track', -0.55, 0.22);
        }
    }

    setReduced(value: boolean) {
        this.reduced = value;
        this.pan = this.look = 0;
        this.shotAt = this.impactAt = this.selectedAt = -Infinity;
        this.fired = this.hit = false;
        this.battle.reset();
        if (this.layout) this.resize(this.layout.width, this.layout.height);
    }

    aim(x: number, y: number) {
        if (this.reduced) return;
        this.pan = Math.max(-1, Math.min(1, x));
        this.look = Math.max(-1, Math.min(1, y));
    }

    launch(time: number, u: number, v: number) {
        this.crossing = true;
        this.targetX = Math.min(0.91, Math.max(0.09, u));
        this.targetY = Math.min(0.93, Math.max(0.1, v));
        this.prepare(time, false);
    }

    challenge(time: number) {
        if (this.crossing || this.reduced || time - this.shotAt < 1200) return;
        this.prepare(time, false);
        this.nextShot = time + 3300;
    }

    private prepare(time: number, opponent: boolean) {
        const {
            playerX: x,
            ridge: y,
            hull: w,
            width,
            logoX,
            logoY,
            logoWidth,
            logoHeight,
        } = this.layout;
        this.fired = false;
        this.hit = false;
        this.opponent = opponent;
        this.shotAt = time + LAUNCH;
        this.impactAt = time + (this.crossing ? LOGO_IMPACT : 975);
        const srcX = opponent ? width - x : x;
        const srcY = y - w * 0.315;
        this.stageX = this.crossing
            ? logoX + this.targetX * logoWidth
            : opponent
              ? x + w * 0.21
              : width - x - w * 0.21;
        this.stageY = this.crossing ? logoY + this.targetY * logoHeight : y - w * 0.25;
        const arc = this.crossing
            ? w * 0.28
            : Math.min(w * 0.61, (srcY - logoY - logoHeight) * 0.75);
        this.shotAngle = Math.atan2(
            this.stageY - srcY - 4 * Math.max(w * 0.14, arc),
            this.stageX - srcX,
        );
        this.direction = opponent ? -1 : 1;
        this.targetAltitude = srcY;
    }

    private face(ctx: CanvasRenderingContext2D, opponent: boolean, time: number, pulse: number) {
        const { playerX, ridge, hull: w, width } = this.layout;
        const tank = this.prop;
        const cx = opponent ? width - playerX : playerX;
        const tilt = this.world?.world === 'city' ? 0 : opponent ? -HORIZON : HORIZON;
        const sign = opponent ? -1 : 1;
        const attack = this.opponent === opponent;
        const firing = time - this.shotAt;
        const after = time - this.impactAt;
        const recoil = attack && firing >= 0 ? clamp01(1 - firing / 320) ** 2 : 0;
        const hit = !attack && !this.crossing && after >= 0 ? clamp01(1 - after / 520) : 0;
        const swap = opponent ? 0 : 1 - smooth((time - this.selectedAt) / 350);
        const tension = attack
            ? smooth(1 + firing / LAUNCH) * (1 - smooth((firing - 270) / 570))
            : 0;
        const breath = this.reduced ? 0 : Math.sin(time * 0.003 + (opponent ? 1.7 : 0));
        const hover = this.reduced ? 0 : this.look * 0.18;
        const aim = (-0.19 + breath * 0.051 + hover) * sign - (opponent ? Math.PI : 0);
        const angle = aim + (this.shotAngle - aim) * tension - Math.sin(swap * Math.PI) * 0.34;
        const offset =
            swap * this.changeSide * w * 0.16 - sign * w * recoil * 0.036 + sign * w * hit * 0.045;
        ctx.save();
        ctx.translate(cx + offset, ridge + tilt * offset);
        ctx.rotate(tilt);
        ctx.fillStyle = '#02000cb0';
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.48, w * 0.027, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(0, -w * (Math.sin(hit * Math.PI) * 0.093 + Math.sin(swap * Math.PI) * 0.046));
        ctx.rotate(sign * (0.009 * breath - 0.016 * pulse - 0.045 * recoil));
        ctx.scale(1, 1 + 0.012 * breath + 0.024 * pulse - 0.035 * recoil);
        tank.gunpointAngle = angle - tilt;
        tank.wheelRotation = swap * this.changeSide * 2.7;
        const motion = this.motion;
        motion.seconds = time / 1000;
        motion.thrust = swap;
        motion.recoil = recoil;
        motion.hit = hit;
        motion.illumination = Math.min(0.86, hit * 0.87 + recoil * 0.85 + pulse * 0.08);
        motion.face = this.reduced
            ? 'watch'
            : hit > 0
              ? 'hurt'
              : !this.crossing && attack && after >= 0 && after < 1250
                ? 'joy'
                : tension > 0.08 || swap > 0
                  ? 'aim'
                  : lookout(time / 1000, opponent, this.reduced);
        paintTank(ctx, tank, opponent ? this.enemy : this.skin(this.selection), motion);
        const glare = Math.max(
            opponent === this.opponent ? tension : hit,
            opponent ? clamp01(1 - (time - this.selectedAt) / 650) : 0,
        );
        if (glare > 0) {
            ctx.globalAlpha = glare * 0.85;
            ctx.globalCompositeOperation = 'screen';
            ctx.drawImage(this.eye, -0.115 * w, -0.52 * w, 0.25 * w, 0.25 * w);
        }
        ctx.restore();
    }

    draw(ctx: CanvasRenderingContext2D, time: number, pulse: number, zoom = 0) {
        const { width: w, height: h, hull, playerX: x, ridge } = this.layout;
        if (!this.reduced && !this.crossing && time >= this.nextShot) {
            this.prepare(time, Number.isFinite(this.shotAt) && !this.opponent);
            this.nextShot = time + 5050 + (this.opponent ? 1340 : 0);
        }
        if (!this.fired && Number.isFinite(this.shotAt) && time >= this.shotAt) {
            const r =
                WORLD_UNITS.gunpointWidth * this.prop.scale + muzzleExtension(this.prop.scale);
            const cx = this.opponent ? w - x : x;
            const duration = this.impactAt - this.shotAt;
            this.battle.launch(
                this.shotAt,
                cx + Math.cos(this.shotAngle) * r,
                this.targetAltitude + Math.sin(this.shotAngle) * r,
                this.shotAngle,
                this.stageX,
                this.stageY,
                duration,
                this.crossing,
            );
            this.fired = true;
            if (time < this.impactAt) this.sound?.('fire', -this.direction * 0.5, duration / 1000);
        }
        if (this.fired && !this.hit && time >= this.impactAt) {
            this.hit = true;
            if (time - this.impactAt < 180) this.sound?.('hit', (2 * this.stageX) / w - 1, 0);
        }

        ctx.save();
        const drift = this.reduced ? 0 : this.pan * 0.006;
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(1.015 + 0.25 * zoom, 1.015 + 0.25 * zoom);
        ctx.translate(-w * (0.5 + drift - 0.07 * zoom), -h * (0.5 + this.look * 0.004));
        const flash = this.hit ? clamp01(1 - (time - this.impactAt) / 1500) : 0;
        this.landscape.background(ctx, time, pulse, flash, this.stageX);
        ctx.restore();
        ctx.save();
        const scale = 1 + 1.86 * zoom;
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(scale, scale);
        ctx.translate(
            -w * 0.5 + (w * 0.5 - x) * zoom,
            -h * 0.5 + (h * 0.51 - ridge + hull * 0.26) * zoom,
        );
        this.landscape.foreground(ctx, time, pulse);
        this.battle.title(ctx, this.layout, time, pulse);
        this.face(ctx, false, time, pulse);
        this.face(ctx, true, time, pulse);
        this.battle.draw(ctx, this.layout, time);
        ctx.restore();
    }
}
