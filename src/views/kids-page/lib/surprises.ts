import { bee, chick, jelly } from './little-friends';
import { oval, star, smile, heart } from './drawing';
import {
    clamp,
    craterScale,
    dune,
    FRIEND_X,
    shotHeight,
    type TSurprise,
    type TKidShot,
    type KidsGame,
} from '../model/kids-game';

type TContext = CanvasRenderingContext2D;
const PETAL = ['#ff7593', '#58d6f3', '#b788fc', '#ffad35', '#fd80cd'];
const EDGE = ['#c73563', '#1082b8', '#7852ce', '#d97619', '#bf478a'];
const TAU = Math.PI * 2;
const INK = '#263252';

export function flower(
    ctx: TContext,
    x: number,
    y: number,
    size: number,
    color: number,
    sway: number,
) {
    if (size < 0.1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.rotate(sway);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-0.12, -0.97, 0, -1.73);
    ctx.strokeStyle = '#228842';
    ctx.lineWidth = 0.17;
    ctx.lineCap = 'round';
    ctx.stroke();
    oval(ctx, -0.41, -0.68, 0.46, 0.206, '#208445', 0.62);
    oval(ctx, 0.3, -0.45, 0.46, 0.22, '#46bc46', -0.67);
    oval(ctx, 0.29, -0.5, 0.31, 0.12, '#8dde52', -0.67);
    ctx.translate(0, -1.75);
    for (let i = 0; i < 8; i++) {
        ctx.rotate(TAU / 8);
        oval(ctx, 0, -0.64, 0.335, 0.455, EDGE[color]);
        oval(ctx, 0, -0.615, 0.286, 0.4, PETAL[color]);
        oval(ctx, -0.04, -0.872, 0.128, 0.059, '#ffffff82');
    }
    oval(ctx, 0, 0, 0.58, 0.58, '#dc771a');
    oval(ctx, 0, -0.036, 0.505, 0.505, '#ffe45c');
    smile(ctx, 0, -0.121, 0.766);
    ctx.restore();
}

function balloon(ctx: TContext, t: number, color: number) {
    ctx.beginPath();
    ctx.moveTo(0, 0.73);
    ctx.bezierCurveTo(-0.5, 1.5, 0.65, 1.75, Math.sin(t * 5) * 0.24, 2.52);
    ctx.strokeStyle = '#fff5d5';
    ctx.lineWidth = 0.067;
    ctx.stroke();
    ctx.fillStyle = EDGE[color];
    ctx.beginPath();
    ctx.moveTo(0, 0.7);
    ctx.lineTo(-0.19, 1.11);
    ctx.lineTo(0.18, 1.11);
    ctx.fill();
    oval(ctx, 0, 0, 0.83, 0.98, EDGE[color]);
    oval(ctx, -0.03, -0.061, 0.74, 0.85, PETAL[color]);
    oval(ctx, -0.31, -0.5, 0.12, 0.258, '#ffffffcf', 0.7);
    oval(ctx, -0.5, -0.21, 0.074, 0.074, '#fffdde');
    smile(ctx, 0.06, 0.12, 0.81);
}

export function fish(ctx: TContext, t: number, color: number) {
    ctx.rotate(Math.sin(5.5 * t - 0.95) * 0.45);
    ctx.save();
    ctx.translate(-0.76, 0);
    ctx.rotate(Math.sin(11 * t) * 0.38);
    oval(ctx, -0.33, 0.16, 0.51, 0.22, EDGE[color], -0.64);
    oval(ctx, -0.33, -0.16, 0.51, 0.22, PETAL[color], 0.64);
    ctx.restore();
    oval(ctx, 0, -0.56, 0.37, 0.22, EDGE[color], -0.5);
    oval(ctx, 0, 0, 1, 0.71, '#16609d');
    oval(ctx, 0, -0.045, 0.92, 0.62, '#41d5f9');
    oval(ctx, 0.073, 0.27, 0.68, 0.26, '#c7fcff');
    oval(ctx, -0.23, -0.025, 0.32, 0.18, '#ff9943', -0.38);
    oval(ctx, 0.43, -0.14, 0.24, 0.25, 'white');
    oval(ctx, 0.51, -0.14, 0.123, 0.14, INK);
    oval(ctx, 0.555, -0.2, 0.04, 0.04, 'white');
    ctx.beginPath();
    ctx.moveTo(0.51, 0.2);
    ctx.quadraticCurveTo(0.69, 0.43, 0.84, 0.16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.067;
    ctx.lineCap = 'round';
    ctx.stroke();
    for (let j = 0; j < 3; j++) {
        const r = 0.084 + j * 0.041;
        oval(ctx, 1 + j * 0.31, -0.5 - j * 0.4 - Math.sin(t * 3) * 0.14, r, r, '#defaff');
        oval(
            ctx,
            1 + j * 0.31,
            -0.5 - j * 0.4 - Math.sin(t * 3) * 0.14,
            r * 0.68,
            r * 0.68,
            '#85dbff',
        );
    }
}

function ball(ctx: TContext, x: number, y: number, r: number, color: number) {
    oval(ctx, x, y, r, r, EDGE[color]);
    oval(ctx, x - r * 0.06, y - r * 0.1, r * 0.84, r * 0.83, PETAL[color]);
    oval(ctx, x - r * 0.35, y - r * 0.43, r * 0.245, r * 0.17, '#fffdf2', -0.7);
}

// Сразу при касании — мягкие цветные капли. На месте приземления — второй
// разлёт и игрушка. Яркость фона при этом не меняется.
function drops(ctx: TContext, t: number, r: number, color: number, kind?: TSurprise) {
    if (t < 0 || t >= 1) return;
    const spread = r * (0.32 + 1.23 * (1 - (1 - t) ** 2));
    ctx.globalAlpha *= clamp(0.19 + t * 6) * (1 - t) * 0.89;
    for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9 + color;
        const x = Math.cos(a) * spread;
        const y = Math.sin(a) * spread + r * t * t * 0.52;
        if (i % 3 === 0 && (kind === 'chick' || kind === 'bee')) heart(ctx, x, y, r * 0.217);
        else if (i % 3 === 0 && (kind === 'fish' || kind === 'jelly')) {
            oval(ctx, x, y, r * 0.259, r * 0.259, '#f8ffed');
            oval(ctx, x, y, r * 0.212, r * 0.212, '#7fdcff');
            oval(ctx, x - 0.084 * r, y - 0.11 * r, r * 0.08, r * 0.053, 'white', -0.43);
        } else if (i % 3 === 0) star(ctx, x, y, r * 0.2, a + t);
        else oval(ctx, x, y, r * 0.086, r * 0.184, PETAL[(color + i) % 5], a - 0.5 * Math.PI);
    }
    ctx.globalAlpha = 1;
}

export function paintTap(
    ctx: TContext,
    shot: TKidShot,
    now: number,
    w: number,
    h: number,
    size: number,
    reduced: boolean,
) {
    const age = now - shot.start;
    if (age < 0 || age >= 550) return;
    const r = Math.max(15, size * 0.29);
    ctx.save();
    ctx.translate(shot.toX * w, shot.toY * h);
    drops(ctx, age / 550, reduced ? r * 0.56 : r, shot.color, shot.surprise);
    ctx.restore();
}

export function paintShot(
    ctx: TContext,
    shot: TKidShot,
    now: number,
    w: number,
    h: number,
    size: number,
    reduced: boolean,
    fade: number,
    game?: KidsGame,
) {
    const age = now - shot.start;
    const t = (age - shot.duration) / 1000;
    if (age < 0 || t > 3.9) return;
    const x = shot.toX * w,
        y = shot.toY * h;
    const r = Math.max(15, size * 0.29);
    const color = shot.color;
    ctx.save();
    ctx.translate(x, y);

    if (t >= 0 && t < 0.915) {
        ctx.globalAlpha = fade;
        if (game?.rockets && !reduced) {
            const p = 1 - (1 - t / 0.915) ** 3;
            ctx.beginPath();
            ctx.ellipse(
                0,
                0,
                r * (0.63 + 2.053 * p),
                r * (0.21 + 0.842 * p),
                -0.35,
                0,
                Math.PI * 2,
            );
            ctx.strokeStyle = '#ffefa8';
            ctx.lineWidth = r * 0.134;
            ctx.globalAlpha = fade * Math.sin(Math.PI * p) * 0.766;
            ctx.stroke();
            ctx.globalAlpha = fade;
        }
        drops(
            ctx,
            t / 0.83,
            reduced ? r * 0.66 : r * (game?.rockets ? 1.855 : 1.52),
            color + 1,
            game?.rockets ? 'stars' : shot.surprise,
        );
    }
    ctx.restore();

    if (t < 0) {
        const p = clamp(age / shot.duration);
        for (let i = reduced ? 0 : 6; i >= 0; i--) {
            const u = p - i * 0.049;
            if (u < 0) continue;
            const cx = (shot.fromX + (shot.toX - shot.fromX) * u) * w;
            const cy = shotHeight(shot, u) * h;
            if (i === 0 && game?.rockets) {
                oval(ctx, cx, cy, r * 0.688, r * 0.688, '#ffec9e40');
                star(ctx, cx, cy, r * 0.512, reduced ? 0 : p * 2.18);
            } else if (i === 0) ball(ctx, cx, cy, r * 0.43, color);
            else oval(ctx, cx, cy, r * (7 - i) * 0.036, r * (7 - i) * 0.036, '#fffbddbe');
        }
        return;
    }

    // У границы кадра фигурка раскрывается внутрь. Точка касания и
    // место приземления самого шарика остаются неизменными.
    const growth = 1 - (1 - clamp(t / 0.42)) ** 3;
    const scale = r * growth;
    if (scale < 0.1) return;
    // При попадании игрушка вылетает из-за танчика сбоку, а его
    // улыбка и прыжок остаются видны.
    const impactX = shot.hit ? FRIEND_X * w - size * 0.92 : x;
    const cx = Math.max(r * 1.6, Math.min(w - r * 1.6, impactX));
    const surface = dune(shot.toX) * h;
    const atEdge = y >= surface - size * 0.08 && y < surface + size * 0.12;
    const rootY = atEdge && !shot.hit ? surface + craterScale(t * 1000) * size * 0.16 : y;
    const cy = Math.min(h - r, Math.max(rootY, 3.1 * r));
    const lift = reduced ? 0 : Math.min(cy - 1.36 * r, h * 0.31);
    ctx.save();
    ctx.globalAlpha = clamp((3.9 - t) / 0.86) * fade;
    const ox = x + (cx - x) * growth,
        oy = y + (cy - y) * growth;
    ctx.translate(ox, oy);
    const pulse = reduced ? 0 : Math.sin(Math.PI * clamp((now - shot.toy.touched) / 550));
    ctx.scale(scale * (1 + 0.12 * pulse), scale * (1 - 0.09 * pulse));
    let offsetX = 0;
    let offsetY = -1.45;
    switch (shot.surprise) {
        case 'flower':
            if (y < surface - size * 0.08 || shot.hit) {
                oval(ctx, 0, 0, 0.76, 0.22, '#bbdaff');
                oval(ctx, -0.24, -0.14, 0.28, 0.22, '#f8fcff');
                oval(ctx, 0.12, -0.16, 0.41, 0.26, '#f8fcff');
                oval(ctx, 0, -0.045, 0.72, 0.16, '#f8fcff');
            }
            offsetY = -1.75;
            flower(ctx, 0, 0, 1, color, reduced ? 0 : Math.sin(t * 3.1) * 0.095);

            break;
        case 'balloon':
            offsetX = reduced ? 0 : Math.sin(t * 2.7) * 0.51;
            offsetY = -1.23 - (lift * clamp(t / 3.3)) / r;
            ctx.translate(offsetX, offsetY);
            balloon(ctx, reduced ? 0 : t, color);
            break;
        case 'fish':
            offsetY = -0.95 - (lift * clamp(Math.sin(t * 0.87)) * 0.72) / r;
            ctx.translate(0, offsetY);
            if (cx > w * 0.5) ctx.scale(-1, 1);
            fish(ctx, reduced ? 0 : t, color);
            break;
        case 'bee':
        case 'chick':
        case 'jelly':
            offsetY = -1.15 - (reduced ? 0 : 0.53 - 0.52 * Math.cos(3.43 * t));
            offsetX = reduced || shot.surprise === 'chick' ? 0 : Math.sin(2.62 * t) * 0.65;
            ctx.translate(offsetX, offsetY);
            if (shot.surprise === 'chick') chick(ctx, t, reduced);
            else if (shot.surprise === 'jelly') jelly(ctx, reduced ? 0 : t);
            else bee(ctx, reduced ? 0 : t);
            break;
        case 'stars':
            ctx.translate(0, offsetY);
            star(ctx, 0, 0, 0.98, reduced ? 0 : Math.sin(t * 3) * 0.18);
            smile(ctx, 0, -0.05, 0.75);
            for (let i = 0; i < 5; i++) {
                const a = (TAU * i) / 5 + (reduced ? 0 : t * 0.61);
                star(ctx, Math.cos(a) * 1.48, Math.sin(a) * 1.43, 0.34, a);
            }
    }
    if (t > 0.17 && ctx.globalAlpha > 0.35)
        game?.room.place(shot.toy, ox + scale * offsetX, oy + scale * offsetY, scale);
    ctx.restore();
}

export function butterfly(
    ctx: TContext,
    seconds: number,
    w: number,
    h: number,
    size: number,
    game: KidsGame,
) {
    const t = seconds * 0.34;
    const x = w * (0.48 + 0.32 * Math.sin(t)),
        y = h * (0.41 + Math.sin(2 * t + 0.45) * 0.054);
    game.room.place(game.room.butterfly, x, y, size * 1.35);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.21 * Math.cos(3 * t));
    ctx.scale(size, size);
    const stretch = 0.68 + 0.24 * Math.sin(16 * seconds);
    for (let i = -1; i <= 1; i += 2) {
        ctx.save();
        ctx.scale(i * stretch, 1);
        oval(ctx, 0.64, -0.25, 0.78, 0.45, '#824ab1', -0.58);
        oval(ctx, 0.64, -0.27, 0.64, 0.34, '#e197ee', -0.58);
        oval(ctx, 0.93, -0.42, 0.15, 0.13, '#fff5b4');
        oval(ctx, 0.53, 0.31, 0.52, 0.36, '#a94bb1', 0.58);
        oval(ctx, 0.51, 0.3, 0.41, 0.26, '#ffb3cf', 0.58);
        ctx.restore();
    }
    oval(ctx, 0, 0.03, 0.14, 0.53, INK);
    oval(ctx, 0, -0.44, 0.2, 0.2, INK);
    ctx.restore();
}
