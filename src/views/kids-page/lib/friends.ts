import { getTankSkinById, type TTankSkinImages } from '@/entities/tank-skins';
import { clamp, dune, FRIEND_X, PLAYER_X, type KidsGame } from '../model/kids-game';
import { heart, oval } from './drawing';

const WHEELS = getTankSkinById('classic-verdant').geometry.wheels;
const INK = '#142438';

function face(ctx: CanvasRenderingContext2D, sleep: number, happy: boolean) {
    const yawn = Math.sin(Math.PI * clamp((sleep - 0.07) / 0.65));
    ctx.lineWidth = 0.016;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    for (let i = -1; i <= 1; i += 2) {
        const x = i * 0.101;
        if (happy && !sleep) {
            ctx.beginPath();
            ctx.moveTo(x - 0.037, -0.009);
            ctx.quadraticCurveTo(x, -0.069, x + 0.037, -0.009);
            ctx.stroke();
        } else if (sleep > 0.22) {
            ctx.beginPath();
            ctx.moveTo(x - 0.034, -0.025);
            ctx.quadraticCurveTo(x, 0.016, x + 0.034, -0.025);
            ctx.stroke();
        } else {
            oval(ctx, x, -0.021, 0.038, 0.053, '#fffdf3');
            oval(ctx, x + 0.006, -0.014, 0.021, 0.036, INK);
            oval(ctx, x + 0.013, -0.029, 0.008, 0.01, 'white');
        }
        oval(ctx, i * 0.15, 0.039, 0.037, 0.018, '#ffb798');
    }
    if (yawn > 0.06) {
        oval(ctx, 0, 0.051, 0.035, 0.01 + 0.055 * yawn, INK);
    } else {
        ctx.beginPath();
        ctx.moveTo(-0.044, 0.025);
        ctx.quadraticCurveTo(0, 0.026 + (sleep > 0.7 ? 0.021 : 0.069), 0.044, 0.025);
        ctx.stroke();
    }
}

function wave(ctx: CanvasRenderingContext2D, t: number) {
    ctx.save();
    ctx.translate(-0.25, -0.28);
    ctx.rotate(-0.63 + 0.32 * Math.sin(t * 13));
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.041;
    ctx.strokeStyle = '#7d3036';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -0.29);
    ctx.stroke();
    ctx.translate(0, -0.3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.035;
    ctx.fillStyle = '#fffbec';
    ctx.beginPath();
    ctx.moveTo(-0.09, 0);
    ctx.lineTo(-0.09, -0.13);
    ctx.quadraticCurveTo(-0.086, -0.19, -0.038, -0.135);
    ctx.bezierCurveTo(-0.025, -0.22, 0.031, -0.22, 0.028, -0.135);
    ctx.quadraticCurveTo(0.089, -0.19, 0.079, -0.096);
    ctx.lineTo(0.079, -0.024);
    ctx.bezierCurveTo(0.152, -0.102, 0.183, -0.032, 0.114, 0.045);
    ctx.bezierCurveTo(0.055, 0.122, -0.09, 0.106, -0.09, 0);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
}

export function paintFriend(
    ctx: CanvasRenderingContext2D,
    images: TTankSkinImages,
    game: KidsGame,
    enemy: boolean,
    now: number,
    width: number,
    height: number,
    size: number,
    sleep: number,
    reduced: boolean,
) {
    const anchor = enemy ? FRIEND_X : PLAYER_X;
    const x = width * anchor,
        y = height * dune(anchor);
    const age = (now - game.lastImpact) / 1000;
    const awake = 1 - clamp(sleep * 3);
    const motion = enemy && !reduced ? awake : 0;
    const bounce = game.friendMotion(now, 'hop') * motion;
    const hide = game.friendMotion(now, 'peek') * motion;
    const idle = (now % 7100) / 1000;
    const waving = motion > 0 && (age < 1.6 ? game.reaction === 'wave' : idle < 1.5);
    const recoil = enemy || reduced ? 0 : clamp(1 - (now - game.lastShot) / 235) ** 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    oval(ctx, 0, 0.006, 0.56 - bounce * 0.14, 0.063, '#78462251');
    if (hide > 0) {
        ctx.beginPath();
        ctx.rect(-1.3, -1.7, 2.6, 1.71);
        ctx.clip();
    }
    ctx.translate(-0.036 * recoil, -0.66 * bounce + 0.322 * hide);
    game.room.place(
        game.room.pilots[enemy ? 1 : 0],
        x,
        y + size * (-0.244 - 0.66 * bounce + 0.322 * hide),
        size * 0.401,
    );
    if (enemy) ctx.scale(-1, 1);
    ctx.rotate(0.14 * bounce * Math.sin(age * 7));
    const tilt = enemy ? -0.25 + 0.073 * Math.sin(now / 600) * motion : game.angle;
    paintBody(ctx, images, recoil, tilt, sleep);
    if (waving) wave(ctx, age < 1.6 ? age : idle);
    if (sleep > 0.63) {
        const puff = Math.sin(Math.PI * clamp((sleep - 0.63) / 0.37));
        oval(ctx, 0.086, -0.487 - 0.12 * puff, 0.075 * puff, 0.08 * puff, '#e5faffae');
        oval(ctx, 0.107, -0.514 - 0.12 * puff, 0.014 * puff, 0.015 * puff, 'white');
    }
    ctx.restore();

    if (enemy && game.reaction === 'hop' && age < 1.8) {
        ctx.save();
        ctx.globalAlpha = clamp((1.8 - age) * 1.6) * awake;
        heart(ctx, x, y - size * (0.91 + (reduced ? 0 : age * 0.48) + bounce * 0.48), size * 0.16);
        ctx.restore();
    }
}

/** Одинаковые классические танчики на обеих площадках. */
export function paintBody(
    ctx: CanvasRenderingContext2D,
    images: TTankSkinImages,
    recoil: number,
    tilt: number,
    sleep: number,
    happy = false,
) {
    ctx.save();
    ctx.translate(0, -0.34);
    ctx.rotate(tilt * (1 - sleep) + 0.21 * sleep);
    ctx.drawImage(images.barrel, -0.07 * recoil, -0.052, 0.68, 0.104);
    ctx.restore();
    // Корпуса, стволы и шесть колёс — текущая «Классика» с сайта.
    ctx.drawImage(images.hull, -0.5, -0.5, 1, 0.5);
    for (const wheel of WHEELS) {
        const d = wheel.r * 2;
        ctx.drawImage(images.wheel, wheel.cx - 0.5 - wheel.r, (wheel.cy - 1) * 0.5 - wheel.r, d, d);
    }
    ctx.save();
    ctx.translate(-0.072, -0.36);
    face(ctx, sleep, happy);
    ctx.restore();
}
