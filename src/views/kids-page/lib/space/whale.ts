import { clamp } from '../../model/kids-game';
import { REPLY_MS, type Toy } from '../../model/playroom';
import { heart, oval, star, shape } from '../drawing';

type TContext = CanvasRenderingContext2D;
const INK = '#14285a';

function fountain(ctx: TContext, t: number, kind: number) {
    if (t > 1 || t < 0) return;
    for (let i = -2; i <= 2; i++) {
        const f = clamp(t * 1.35 - Math.abs(i) * 0.154);
        const size = Math.sin(Math.PI * f) * 10.7;
        if (size < 0.035) continue;
        const x = 21 + f * i * 29;
        const y = -30 - f * (1 - f) * (230 - i * i * 21);
        if (kind === 1) heart(ctx, x, y, size);
        else if (kind === 2) star(ctx, x, y, size, t * 2 + i);
        else {
            oval(ctx, x, y, size, size, '#c7ffff');
            oval(ctx, x, y, size * 0.84, size * 0.84, '#5dcaf5');
            oval(
                ctx,
                x - size * 0.26,
                y - size * 0.38,
                size * 0.261,
                size * 0.14,
                '#fffada',
                -0.64,
            );
        }
    }
}

/** Летит хвостом по синусоиде. У хвоста и плавника свой такт.
 * Струйки меняются, когда гладят кита. */
export function paintWhale(
    ctx: TContext,
    toy: Toy,
    time: number,
    now: number,
    direction: number,
    calm: boolean,
    sleep: number,
) {
    const age = now - toy.touched;
    const glad = age < REPLY_MS;
    const swish = calm ? 0 : Math.sin(time * 2.7);
    ctx.save();
    ctx.translate(toy.x, toy.y);
    ctx.scale((direction * toy.radius) / 65, toy.radius / 65);
    ctx.rotate(swish * 0.082 + (glad && !calm ? Math.sin((Math.PI * age) / REPLY_MS) * -0.173 : 0));
    ctx.save();
    ctx.translate(-47, 3);
    ctx.rotate(-0.2 + swish * 0.23);
    shape(
        ctx,
        'M10 15C-28 17 -25 -5 -41 -9Q-57 -12 -56 -33Q-29 -38 -28 -18Q-28 -44 -7 -41Q-2 -20 -21 -11Q-16 0 7 -3Z',
        '#479bfa',
        INK,
        2.4,
    );
    shape(
        ctx,
        'M-54 -29Q-49 -13 -34 -13Q-44 -20 -54 -29M-9 -38Q-9 -23 -20 -19Q-20 -34 -9 -38',
        '#9bfffc',
    );
    ctx.restore();
    shape(ctx, 'M-62 6C-35 2 -29 -36 14 -36C64 -38 80 7 47 28Q-14 54 -62 12Z', '#3793ef', INK, 2.4);
    shape(
        ctx,
        'M-59 8Q-45 5 -33 -11Q-3 -46 36 -30Q52 -22 55 -14Q32 -26 9 -15Q-27 4 -59 8',
        '#60d8fe',
    );
    shape(ctx, 'M-61 11Q-28 24 6 13Q39 0 58 13Q50 37 10 36Q-33 36 -61 11', '#fff5d8');
    shape(ctx, 'M-46 19Q-23 32 18 29Q39 28 51 20Q32 37 3 35Q-20 34 -46 19', '#9cdcef');
    ctx.save();
    ctx.translate(-10, 16);
    ctx.rotate((calm ? 0 : Math.sin(time * 3.1) * 0.213) + (glad ? 0.57 : 0));
    shape(ctx, 'M0 -3C-18 -14 -55 14 -40 19C-28 26 -1 11 0 -3', '#357ee0', INK, 1.9);
    shape(ctx, 'M-2 -3Q-23 -7 -40 15Q-17 4 -2 -3', '#77edfb');
    ctx.restore();
    for (let i = -1; i <= 1; i += 2) {
        const x = 26 + i * 15;
        if (glad || sleep > 0.4 || (!calm && time % 5.8 < 0.21)) {
            ctx.lineWidth = 3.35;
            ctx.lineCap = 'round';
            ctx.strokeStyle = INK;
            ctx.beginPath();
            ctx.moveTo(x - 4, -3);
            ctx.quadraticCurveTo(x, sleep > 0.4 ? 3 : -11, x + 4, -3);
            ctx.stroke();
        } else {
            oval(ctx, x, -4, 4.6, 6.37, INK);
            oval(ctx, x + 1, -6, 1.9, 2.12, '#fff');
        }
        oval(ctx, 26 + i * 20, 3.8, 6.9, 3.6, '#ff9bb5');
    }
    shape(ctx, 'M21 2Q26 10 31 2Q32 11 26 11Q20 11 21 2', INK);
    oval(ctx, 26, 8.5, 2.97, 1.64, '#ff8fa2');
    oval(ctx, -10, -21, 9.3, 2.82, '#fbfff4ab', -0.44);
    oval(ctx, -23, -13, 3.18, 2.37, '#e1ffffab', -0.47);
    star(ctx, -31, 2, 7.44, 0.28);
    if (!sleep) {
        const f = calm ? 0.42 : glad ? age / REPLY_MS : (time % 7.5) / 2.462;
        fountain(ctx, f, glad ? toy.reply : 2);
    }
    ctx.restore();
}

// Кит засыпает вместе с экипажем. Ломаная повторяет взмах
// хвоста и нос из дневного силуэта. После засыпания кадр неподвижен.
const STARS = [
    [-60, 2],
    [-34, -6],
    [-9, -34],
    [29, -42],
    [64, -28],
    [80, -6],
    [77, 18],
    [56, 34],
    [9, 40],
    [-22, 33],
    [-55, 16],
    [-72, -3],
    [-96, -12],
    [-105, -35],
    [-85, -33],
    [-72, -21],
    [-69, -44],
    [-49, -54],
    [-51, -30],
    [-64, -16],
    [-60, 2],
] as const;

export function whaleConstellation(ctx: TContext, w: number, h: number, sleep: number) {
    if (sleep <= 0.32) return;
    const reveal = clamp((sleep - 0.32) / 0.55);
    const scale = Math.min(w * 0.00224, h * 0.00207, 1.95);
    ctx.save();
    ctx.globalAlpha = reveal * 0.91;
    ctx.translate(w * 0.5 + scale * 7, h * (w > h ? 0.256 : 0.328));
    ctx.scale(scale, scale);
    ctx.lineWidth = 1.47;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x, y] of STARS) ctx.lineTo(x, y);
    ctx.fillStyle = '#73beff19';
    ctx.fill();
    ctx.strokeStyle = '#a5d6ffb5';
    ctx.stroke();
    shape(ctx, 'M19 11L-8 9L-32 19L-42 38L-16 36Z', '#89a9ed', '#c4e6fc', 1.37);
    for (let i = 0; i < STARS.length - 1; i++) {
        const [x, y] = STARS[i];
        const radius = i % 3 === 0 ? 4.26 : 2.81;
        oval(ctx, x, y, radius * 2.45, radius * 2.45, '#ffd97915');
        oval(ctx, x, y, radius, radius, i % 4 === 0 ? '#ffe77c' : '#fffbe6');
    }
    ctx.lineWidth = 2.83;
    ctx.strokeStyle = '#ffefb6';
    for (let x = 28; x <= 60; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x - 6, -4);
        ctx.quadraticCurveTo(x, 4, x + 6, -4);
        ctx.stroke();
        oval(ctx, x + (x === 28 ? -6 : 6), 5, 5.3, 2.1, '#ffb6b993');
    }
    ctx.beginPath();
    ctx.moveTo(39, 7);
    ctx.quadraticCurveTo(44, 13, 49, 7);
    ctx.stroke();
    star(ctx, -23, 10, 7.23, -0.14);
    heart(ctx, 28, -67, 9.49);
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, 28 + i * 8, -52, 2.4, 2.4, '#ffe898');
        oval(ctx, 28 + i * 16, -59, 1.86, 1.86, '#fffada');
    }
    ctx.restore();
}
