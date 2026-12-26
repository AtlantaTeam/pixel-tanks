import { clamp } from '../model/kids-game';
import { JOURNEYS, WONDER_MS, type Playroom } from '../model/playroom';
import { slide } from './bedtime';
import { heart, oval, shape, star } from './drawing';
import { guest } from './guests';

type TContext = CanvasRenderingContext2D;
const BLUE = '#262758';
const CARS = ['#26d2bc', '#ff6687', '#916ef2'];

function wheel(ctx: TContext, x: number, t: number) {
    oval(ctx, x, 0.622, 0.244, 0.244, BLUE);
    oval(ctx, x, 0.622, 0.165, 0.165, '#fffada');
    oval(ctx, x + Math.sin(t) * 0.051, 0.622 + Math.cos(t) * 0.051, 0.078, 0.078, '#ee8041');
}

function train(ctx: TContext, i: number, t: number) {
    if (i === 2) {
        for (let j = 0; j < 3; j++) {
            const p = (t * 0.52 + j / 3) % 1;
            ctx.save();
            ctx.globalAlpha *= Math.sin(p * Math.PI);
            heart(ctx, 1.129 - p * 0.531, -0.79 - p * 1.05, 0.111 + p * 0.21);
            ctx.restore();
        }
        shape(ctx, 'M.581 .349V-.204H1.536V.349Z', '#ffba39', BLUE, 0.065);
        shape(ctx, 'M.983 -.179L.902 -.671H1.329L1.244 -.179Z', '#44e0d9', BLUE, 0.071);
        oval(ctx, 1.474, 0.048, 0.137, 0.316, '#ee5548');
        oval(ctx, 1.517, 0, 0.089, 0.176, '#fff084');
        wheel(ctx, 1.118, t);
    }
    shape(ctx, 'M-.993 .139H-.675V.345H-.993Z', BLUE);
    shape(ctx, 'M-.884 -.11H.836L.718 .626H-.721Z', CARS[i], BLUE, 0.074);
    shape(ctx, 'M-.854 .109H.788V.249H-.819Z', '#ffffff61');
    star(ctx, 0, 0.27, 0.235, t * 0.058);
    wheel(ctx, -0.46, t);
    wheel(ctx, 0.43, t);
}

function balloons(ctx: TContext, i: number, t: number) {
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 0.041;
    for (let n = -1; n <= 1; n++) {
        const x = n * 0.54 + Math.sin(2 * t + i + n) * 0.064;
        const y = -1.42 + Math.abs(n) * 0.336;
        ctx.beginPath();
        ctx.moveTo(0, 0.199);
        ctx.lineTo(x, y);
        ctx.stroke();
        oval(ctx, x, y, 0.503, 0.651, BLUE);
        oval(ctx, x, y, 0.439, 0.587, CARS[(i + n + 4) % 3]);
        oval(ctx, x - 0.169, y - 0.27, 0.11, 0.188, '#fff9ecbb', 0.57);
    }
}

export function paintWonder(
    ctx: TContext,
    room: Playroom,
    now: number,
    w: number,
    h: number,
    calm: boolean,
) {
    const age = now - room.wonderAt;
    if (!room.wonder || age < 0 || age >= WONDER_MS) return;
    const trainRide = room.wonder === 'starTrain';
    const enter = slide(age / 2070),
        leave = slide((age - WONDER_MS + 2050) / 2050);
    const r = Math.min(w * 0.121, h * 0.067, 78);
    const t = calm ? 0 : age / 1000;
    const x0 =
        w / 2 - (trainRide ? r * 0.289 : 0) + (calm ? 0 : (leave + enter - 1) * (w / 2 + r * 3.86));
    ctx.save();
    ctx.globalAlpha *= slide(age / 610) * slide((WONDER_MS - age) / 740);
    if (trainRide) {
        const y = h * 0.912;
        oval(ctx, w / 2, y, w * 0.621, 0.106 * r, '#43386d40');
        for (let x = 0; x < w + r; x += 0.68 * r)
            oval(ctx, x, y + 0.065 * r, 0.205 * r, 0.059 * r, '#fcecb1');
        ctx.fillStyle = BLUE;
        ctx.fillRect(0, y - r * 0.043, w, r * 0.084);
    }
    for (let i = 0; i < 3; i++) {
        const x = x0 + (i - 1) * r * (trainRide ? 1.705 : 2.455);
        const y = trainRide
            ? h * 0.912 - 0.87 * r
            : h * 0.881 + Math.sin(2.78 * t + i * 1.49) * r * 0.259;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(r, r);
        if (!trainRide) balloons(ctx, i, t);
        ctx.save();
        ctx.translate(0, (trainRide ? -0.491 : 0.19) + 0.041 * Math.sin(6.7 * t + i));
        ctx.scale(0.742, 0.742);
        guest(ctx, JOURNEYS[i], t, calm);
        ctx.restore();
        if (trainRide) train(ctx, i, calm ? 0 : 9 * (enter + leave));
        else heart(ctx, 0, 0.62, 0.322);
        ctx.restore();
        room.place(room.parade[i], x, y - r * (trainRide ? 0.235 : 0.534), r);
    }
    ctx.restore();
    // Снова появляется подарок. Новая поездка начнётся только по касанию.
}

export function magicFade(room: Playroom, now: number) {
    const age = now - room.wonderAt;
    if (age < 0 || age >= WONDER_MS) return 1;
    return clamp(1 - age / 540) + clamp((age - WONDER_MS + 540) / 540);
}
