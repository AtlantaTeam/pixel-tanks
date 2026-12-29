import type { Tank } from '../tank';
import { contactShadow, hullWidth, type TTankArt, paintTank } from './tank-art';
import type { TankMotion } from './tank-motion';
import { surface } from './pixel-art';

/** Стоящая машина вместе с тенью. Храним уже повёрнутый растр в физических
 * пикселях экрана. На выстреле, в движении и при отрыве башни — живая сборка. */
export class TankLayer {
    private layer?: CanvasRenderingContext2D;
    private x = 0;
    private y = 0;
    private ratio = 0;
    private tilt = 0;
    private angle = 0;
    private wheel = 0;
    private flag: number | null = null;
    private mast = 0;
    private light = 0;
    private beat = 0;
    private impact = 0;
    private face?: TankMotion['face'];
    private wear = 0;
    private sleeve?: HTMLCanvasElement;
    private ground = -1;
    private engine = -1;

    constructor(private readonly art: TTankArt) {}

    draw(
        ctx: CanvasRenderingContext2D,
        tank: Readonly<Tank>,
        actor: Readonly<TankMotion>,
        heights: readonly number[],
        revision: number,
        zoom: number,
    ) {
        const sparse = actor.wind?.sparse;
        if (
            actor.finale >= 0 ||
            (actor.hit && !sparse) ||
            actor.recoil ||
            tank.dx ||
            tank.dy ||
            (actor.thrust && this.art.custom)
        ) {
            contactShadow(ctx, tank, heights);
            paintTank(ctx, tank, this.art, actor);
            return;
        }
        const { wind, flareX, illumination, face, wear, sleeve } = actor;
        const {
            gunpointX: x,
            gunpointY: y,
            gunpointAngle: angle,
            wheelRotation,
            windFlagRotationRad: flag,
        } = tank;
        const ratio = (zoom * ctx.canvas.width) / tank.innerWidth;
        const tilt = tank.currentTransformer?.b ?? 0;
        const beat = Math.round((wind?.pulse ?? 0) * (sparse ? 3 : 6));
        const light = Math.round(illumination * (sparse ? 7 : 18)) * (flareX > x ? 1 : -1);
        const impact = Math.ceil(actor.hit * 6);
        const engine = this.art.custom ? Math.floor(actor.seconds * (sparse ? 3 : 9)) : 0;
        // Порог для конца полотнища меньше пикселя на телефоне.
        const gust = wind?.sway(x) ?? 0;
        const flutter =
            flag === null ? gust * 0.32 : gust * 0.17 * Math.sin((wind?.seconds ?? 0) * 9);
        const mast = Math.round(flutter * Math.max(24, tank.tankWidth * 0.7));
        const half = Math.ceil((hullWidth(tank.tankWidth) + 10) * ratio);
        const size = half * 2;
        const left = Math.round(x * ratio) - half;
        const top = Math.round(y * ratio) - half;
        if (!this.layer || this.layer.canvas.width !== size) {
            this.layer = surface(size, size);
            this.ground = -1;
        }
        const sheet = this.layer;
        if (
            revision !== this.ground ||
            this.ratio !== ratio ||
            x !== this.x ||
            y !== this.y ||
            tilt !== this.tilt ||
            angle !== this.angle ||
            wheelRotation !== this.wheel ||
            flag !== this.flag ||
            this.mast !== mast ||
            this.impact !== impact ||
            this.engine !== engine ||
            this.beat !== beat ||
            this.light !== light ||
            this.face !== face ||
            this.wear !== wear ||
            this.sleeve !== sleeve
        ) {
            this.ground = revision;
            this.ratio = ratio;
            this.x = x;
            this.y = y;
            this.tilt = tilt;
            this.angle = angle;
            this.wheel = wheelRotation;
            this.flag = flag;
            this.mast = mast;
            this.impact = impact;
            this.engine = engine;
            this.beat = beat;
            this.light = light;
            this.face = face;
            this.wear = wear;
            this.sleeve = sleeve;
            sheet.resetTransform();
            sheet.clearRect(0, 0, size, size);
            sheet.setTransform(ratio, 0, 0, ratio, -left, -top);
            contactShadow(sheet, tank, heights);
            paintTank(sheet, tank, this.art, actor);
        }
        ctx.drawImage(sheet.canvas, left / ratio, top / ratio, size / ratio, size / ratio);
    }
}
