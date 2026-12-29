import type { TTankSkin } from '@/entities/tank-skins';
import type { Tank } from '../../../tank';
import { WORLD_UNITS } from '../../../world-scale';
import { makeScars, type TArmor } from '../../armor';
import { halo, stamp, surface } from '../../pixel-art';
import { hullWidth, muzzleExtension, paintPennant } from '../../tank-art';
import { makeFaces, type TExpression } from '../../tank-face';
import { ellipse, litCopy, pixels, plate, ramp } from '../illustration';
import type { TCostume } from '../t-world-art';

type TContext = CanvasRenderingContext2D;
const INK = '#08081a';
const WHITE = ['#ffffff', '#c9e8ff', '#8899cb', '#43356c', '#100f2b'];
const CHROME = ['#b5cdfc', '#555a83', '#17182e', '#535784', '#101226'];

function alloy(ctx: TContext, colors: TArmor, top: number, bottom: number) {
    const { w, h, b, d, k } = colors.paint;
    return ramp(ctx, top, bottom, w, h, b, b, d, k);
}

/** Носовой обтекатель сделан отдельно от кабины. Вырез посередине
 * закреплён в точке выстрела, поэтому он может смотреть даже в зенит. */
function cone(c: TArmor, heavy: boolean) {
    const ctx = surface(78, 56);
    const { d, h, w } = c.paint;
    plate(ctx, 'M1 4L24 5Q48 7 76 27L76 30Q46 51 24 51H1Z', ramp(ctx, 3, 53, ...WHITE), INK, 3);
    plate(ctx, 'M25 6Q30 18 30 28T25 50L30 49Q41 29 30 7Z', d, d, 0);
    plate(ctx, 'M39 10Q58 13 76 27L76 30Q61 41 39 46Q47 27 39 10Z', alloy(ctx, c, 9, 47), INK, 2);
    plate(ctx, 'M40 11L52 15L66 22L50 17L42 17Z', w, w, 0);
    plate(ctx, 'M3 9L22 7L24 11L4 13Z', '#ffffff', h, 0);
    plate(ctx, 'M47 29L71 28L56 32L47 33Z', h, d, 1);
    plate(ctx, 'M72 25H76V31H72Z', INK, INK, 1);
    if (heavy) {
        plate(ctx, 'M32 6L38 8Q46 29 38 48L32 50Q39 29 32 6Z', ramp(ctx, 6, 48, ...CHROME));
        ctx.fillStyle = w;
        ctx.fillRect(34, 9, 5, 4);
    }
    return pixels(ctx, 'orbiter::nose');
}

function body(c: TArmor, bad: boolean, heavy: boolean) {
    const ctx = surface(104, 82);
    const { h, w, d, b, k } = c.paint;
    // Два киля. Нижняя кромка остаётся над опорной прямой.
    plate(ctx, 'M21 34L4 6 6 3H25L61 29V51L22 78H3L18 48Z', alloy(ctx, c, 2, 85), INK, 3);
    plate(ctx, 'M7 6H21L37 19H31Z', h, d, 0);
    plate(ctx, 'M8 74L28 55H49L23 74Z', alloy(ctx, c, 52, 77));
    plate(ctx, 'M17 25L4 20H2V60H6L18 54Z', ramp(ctx, 21, 59, ...CHROME), INK, 3);
    ctx.fillStyle = '#ffae53';
    ctx.fillRect(2, 24, 2, 32);
    ctx.fillStyle = '#fff9cd';
    ctx.fillRect(2, 34, 2, 12);
    plate(ctx, 'M12 21H40V59H12L10 53V27Z', ramp(ctx, 21, 60, ...CHROME), INK, 2);
    for (let i = 12; i < 29; i += 5) {
        ctx.fillStyle = k;
        ctx.fillRect(i, 24, 2, 33);
        ctx.fillStyle = '#dadbff';
        ctx.fillRect(i + 2, 26, 2, 4);
        ctx.fillStyle = '#9f8ebb';
        ctx.fillRect(i + 2, 46, 2, 2);
    }
    plate(
        ctx,
        'M26 19Q41 13 62 13Q85 13 97 26Q107 40 95 56Q78 77 26 61Q17 40 26 19Z',
        alloy(ctx, c, 13, 70),
        INK,
        3,
    );
    plate(ctx, 'M30 19L42 16Q33 40 43 63L31 61Q21 39 30 19Z', ramp(ctx, 17, 64, ...WHITE), INK, 2);
    plate(ctx, 'M46 18L60 15L81 18L87 21L66 20L47 25Z', w, d, 0);
    plate(ctx, 'M47 54L58 60L89 57L84 64L57 66L41 60Z', d, INK, 0);
    // Пояс с заклёпками и знак пилота на эмали.
    for (let i = 47; i < 85; i += 7) {
        ctx.fillStyle = k;
        ctx.fillRect(i, 57, 3, 3);
        ctx.fillStyle = h;
        ctx.fillRect(i, 57, 2, 1);
    }
    if (bad) {
        stamp(ctx, { w: '#fad7ff', k: INK }, 41, 34, [
            '  wwwwwww  ',
            ' wwwwwwwww ',
            'wwwwwwwwwww',
            'wwwwwwwwwww',
            'wkkkwwwkkkw',
            'wkkkwwwkkkw',
            ' wwwkkkwww ',
            '  wwwwwww  ',
            '  w w w w  ',
            '  w w w w  ',
        ]);
    } else {
        plate(ctx, 'M46 32L48 38H55L50 42L52 49L46 45L40 49L42 42L37 38H44Z', '#fffbea', d, 1);
    }
    // Бронированный козырёк, зелёный и фиолетовый блики идут до стекла.
    ellipse(ctx, 77, 39, 23, 21, INK);
    ellipse(ctx, 77, 39, 20, 19, ramp(ctx, 19, 58, w, h, b, d, h));
    ellipse(ctx, 77, 39, 17.5, 16.5, ramp(ctx, 22, 55, '#414575', '#100c23', '#131a35'));
    plate(ctx, 'M63 27Q77 12 94 27L86 23L73 22Z', '#fff4e8', d, 0);
    if (heavy) {
        for (const y of [10, 54]) {
            plate(
                ctx,
                `M9 ${y + 4}H36L50 ${y + 10}L36 ${y + 17}H9Z`,
                alloy(ctx, c, y + 4, y + 18),
                INK,
                2,
            );
            ctx.fillStyle = k;
            ctx.fillRect(7, y + 6, 10, 9);
            ctx.fillStyle = '#ff9346';
            ctx.fillRect(8, y + 7, 2, 7);
            ctx.fillStyle = w;
            ctx.fillRect(21, y + 6, 13, 2);
            ctx.fillStyle = d;
            ctx.fillRect(24, y + 12, 11, 2);
        }
    }
    return pixels(ctx, 'orbiter::hull', 24);
}

function jet(color: string) {
    const ctx = surface(51, 25);
    plate(
        ctx,
        'M50 0L45 2 34 1 36 4 18 3 26 7 6 6 17 10 0 13 23 16 12 19 29 18 24 23 42 21 50 24Z',
        color,
        INK,
        0,
    );
    plate(ctx, 'M51 4L35 4 39 8 15 11 31 13 25 16 45 18 51 19Z', '#ffcb65', INK, 0);
    plate(ctx, 'M51 7L43 8 31 12 46 15 51 14Z', '#fffee7', INK, 0);
    return ctx.canvas;
}

export function rocket(colors: TArmor, skin: TTankSkin, enemy: boolean, human: boolean): TCostume {
    const heavy = skin.geometry.id === 'heavy';
    const sign = enemy ? -1 : 1;
    const fuselage = body(colors, enemy && !human, heavy);
    const tip = cone(colors, heavy);
    const litShell = litCopy(fuselage, '#ff9128');
    const litTip = litCopy(tip, '#ff8726');
    const nozzle = jet('#f44123');
    const burn = halo('#ff6917');
    const wear = makeScars(false);
    const eyes = makeFaces(false);

    function eye(ctx: TContext, face: TExpression, small: boolean) {
        const span = small ? 0.34 : 0.29;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
            eyes.sheet,
            eyes.offset[face],
            0,
            20,
            16,
            0.061 - span * 0.5,
            -span * 0.41,
            span,
            span * 0.8,
        );
    }

    function hull(ctx: TContext, shine: number) {
        ctx.drawImage(fuselage, -0.545, -0.289, 0.832, 0.578);
        if (shine > 0) {
            ctx.globalAlpha = shine * 0.78;
            ctx.drawImage(litShell, -0.545, -0.289, 0.832, 0.578);
            ctx.globalAlpha = 1;
        }
    }
    function nose(ctx: TContext, reach: number, shine: number) {
        ctx.drawImage(tip, 0, -0.214, reach, 0.428);
        if (shine > 0) {
            ctx.globalAlpha = shine;
            ctx.drawImage(litTip, 0, -0.214, reach, 0.428);
            ctx.globalAlpha = 1;
        }
    }
    return {
        paint(ctx, tank: Readonly<Tank>, pose) {
            const w = hullWidth(tank.tankWidth);
            const reach = ((WORLD_UNITS.gunpointWidth + muzzleExtension(1)) * tank.scale) / w;
            const m = tank.currentTransformer;
            const tilt = m && !tank.dy ? Math.atan2(m.b, m.a) : 0;
            const angle = tank.gunpointAngle - pose.salute;
            const aim = enemy ? Math.PI - angle + tilt : angle - tilt;
            const recoil = pose.recoil;
            const seconds = pose.seconds;
            const drive = pose.thrust;
            const shine = pose.illumination;
            ctx.save();
            ctx.imageSmoothingEnabled = w < 118;
            ctx.translate(
                tank.gunpointX + pose.turretX,
                tank.gunpointY + pose.turretY - w * pose.lift,
            );
            ctx.rotate(tilt + pose.spin);
            ctx.scale(w * sign, w);
            // Ось носа совпадает с углом пуска мира при любом наклоне опоры.
            ctx.save();
            ctx.rotate(aim);
            ctx.translate(-recoil * 0.128, 0);
            nose(ctx, reach, shine);
            if (pose.sleeve) {
                const sw = (0.085 * pose.sleeve.width) / pose.sleeve.height;
                ctx.drawImage(pose.sleeve, reach - sw, -0.043, sw, 0.086);
            }
            ctx.restore();
            ctx.rotate(0.175 * Math.sin(aim) + recoil * 0.22 - pose.hit * 0.22);
            ctx.translate(-recoil * 0.079, -drive * 0.045 + pose.hit * 0.031);
            const glow = pose.wrecked
                ? 0
                : 0.19 +
                  0.035 * Math.sin(seconds * 15) +
                  0.25 * recoil +
                  0.32 * drive +
                  0.05 * (pose.wind?.pulse ?? 0);
            if (glow > 0) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.drawImage(burn, -0.56 - glow, -glow, glow * 2, glow * 2);
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(nozzle, -0.505 - glow, -0.108, glow, 0.216);
                ctx.imageSmoothingEnabled = w < 118;
                ctx.globalCompositeOperation = 'source-over';
            }
            if (tank.windFlagRotationRad !== null) {
                const rise = 1 - clampMast(pose.finale);
                if (rise) {
                    ctx.save();
                    ctx.translate(-0.222, -0.11);
                    ctx.scale(sign, rise);
                    paintPennant(
                        ctx,
                        tank,
                        w,
                        (pose.wind?.sway(tank.gunpointX) ?? 0) * 0.15 * Math.sin(seconds * 8),
                    );
                    ctx.restore();
                }
            }
            hull(ctx, shine);
            if (pose.wear) {
                ctx.drawImage(wear, 0, 21 * (pose.wear - 1), 68, 21, -0.51, -0.08, 0.56, 0.27);
            }
            eye(ctx, pose.face, tank.tankWidth <= 39);
            ctx.restore();
        },
        portrait(ctx, face) {
            ctx.save();
            ctx.translate(81, 57);
            ctx.scale(199 * sign, 199);
            ctx.rotate(face === 'joy' ? -0.19 : face === 'hurt' ? 0.12 : -0.06);
            nose(ctx, 0.6, 0);
            hull(ctx, 0);
            eye(ctx, face, true);
            ctx.restore();
        },
    };
}

function clampMast(age: number) {
    return Math.max(0, Math.min(1, (age - 580) / 190));
}
