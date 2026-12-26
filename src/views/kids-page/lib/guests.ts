import { clamp } from '../model/kids-game';
import type { TJourney } from '../model/playroom';
import { beachBall } from './beach-ball';
import { heart, oval, shape, smile, star } from './drawing';
import { chick } from './little-friends';
import { passenger } from './rainbow';
import { fish } from './surprises';

type TContext = CanvasRenderingContext2D;
const BLUE = '#233064';

export function guest(ctx: TContext, kind: TJourney, time: number, calm: boolean) {
    if (kind === 'chick') {
        chick(ctx, time, calm);
        return;
    }
    ctx.save();
    ctx.scale(1.34, 1.34);
    const bunny = kind === 'bunny';
    oval(ctx, 0, 0.277, 0.524, 0.46, bunny ? '#9d6892' : '#ac6250');
    oval(ctx, 0, 0.26, 0.479, 0.415, bunny ? '#fff7e2' : '#ffb96a');
    oval(ctx, 0, 0.312, 0.37, 0.348, '#fff8e6');
    ctx.save();
    ctx.translate(0, 0.269);
    passenger(ctx, bunny ? 0 : 2, time, !bunny, 1, calm);
    ctx.restore();
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, i * 0.388, 0.524, 0.201, 0.166, bunny ? '#a16a80' : '#9e5639');
        oval(ctx, i * 0.388, 0.516, 0.171, 0.131, '#fff5de');
        oval(ctx, i * 0.388, 0.54, 0.094, 0.059, '#ffb0ac');
    }
    ctx.restore();
}

function pot(ctx: TContext, sprout: number) {
    shape(ctx, 'M-.87 -.1L-.62 .73Q0 .94 .62 .73L.87 -.1Z', '#ef675c', '#833849', 0.085);
    shape(ctx, 'M-.68 0L-.51 .69Q-.17 .77 .21 .735L.42 0Z', '#ff9d59');
    ctx.fillStyle = '#ffba60';
    ctx.strokeStyle = '#9e3b46';
    ctx.lineWidth = 0.075;
    ctx.beginPath();
    ctx.roundRect(-0.997, -0.23, 1.994, 0.408, 0.127);
    ctx.fill();
    ctx.stroke();
    if (sprout > 0.01) {
        ctx.save();
        ctx.scale(sprout, sprout);
        for (let i = -1; i <= 1; i += 2) {
            oval(ctx, i * 0.404, -0.515, 0.588, 0.29, '#237e58', i * -0.659);
            oval(ctx, i * 0.384, -0.563, 0.507, 0.223, '#80d738', i * -0.659);
            oval(ctx, i * 0.471, -0.689, 0.34, 0.09, '#dbff70', i * -0.659);
        }
        ctx.restore();
    }
    heart(ctx, 0, 0.451, 0.218);
}

function shell(ctx: TContext, high: number) {
    ctx.save();
    ctx.scale(1, high);
    for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.translate(0, 0.192);
        ctx.rotate(i * 0.48);
        oval(ctx, 0, -0.766, 0.457, 0.812, '#a64488');
        oval(ctx, 0, -0.724, 0.396, 0.77, i % 2 ? '#f078ba' : '#ffaace');
        oval(ctx, -0.07, -1.309, 0.166, 0.074, '#ffecf6', -0.372);
        ctx.restore();
    }
    ctx.restore();
}

/** После открытия цыплёнок выглядывает из того же мяча,
 * котёнок из ракушки, а заячьи ушки продолжают листочки. */
export function nest(ctx: TContext, kind: TJourney, opened: number, time: number, calm: boolean) {
    const turn = calm ? 0 : Math.sin(time * 1.93) * 0.156;
    ctx.save();
    ctx.rotate(turn * (1 - opened));
    if (kind === 'chick') {
        ctx.save();
        ctx.translate(-opened * 0.837, -opened * 0.47);
        ctx.rotate(-opened * 1.317);
        ctx.globalAlpha *= 1 - clamp(opened * 1.33);
        ctx.beginPath();
        ctx.rect(-1.3, -1.3, 2.6, 1.616);
        ctx.clip();
        beachBall(ctx, 0, 0, 0.975, -0.224, 0);
        ctx.restore();
    } else if (kind === 'kitten') {
        ctx.translate(0, 0.209);
        shell(ctx, 0.79 + 0.12 * opened);
    }
    if (opened > 0.001) {
        ctx.save();
        ctx.translate(0, 0.21 - 0.65 * opened);
        ctx.scale(opened * 0.959, opened * 0.959);
        guest(ctx, kind, time, calm);
        ctx.restore();
    }
    if (kind === 'chick') {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-1.4, -0.024);
        for (let i = 0; i < 8; i++)
            ctx.lineTo(-1.16 + i * 0.34, 0.09 + (i % 2 === 0 ? -0.164 : 0.171) * opened);
        ctx.lineTo(1.36, 1.45);
        ctx.lineTo(-1.36, 1.45);
        ctx.clip();
        beachBall(ctx, 0, 0, 0.975, -0.224, 0);
        ctx.restore();
    } else if (kind === 'kitten') {
        shape(
            ctx,
            'M-1.11 -.03 Q-1 .717 0 .761 Q1 .717 1.11 -.03Q0 .314 -1.11 -.03',
            '#f783bb',
            '#87356d',
            0.077,
        );
        for (let i = -2; i <= 2; i++)
            oval(ctx, i * 0.315, 0.389 - i * i * 0.039, 0.079, 0.183, '#ffbedb', i * 0.38);
        oval(ctx, 0, 0.506, 0.206, 0.199, '#fffee9');
        oval(ctx, 0.021, 0.387, 0.078, 0.086, '#fff');
    } else pot(ctx, 1 - opened);
    ctx.restore();
}

function cabin(ctx: TContext, kind: TJourney, t: number) {
    if (kind === 'chick') {
        const pulse = 0.056 * Math.sin(16 * t);
        shape(
            ctx,
            'M-.421 .627Q-.439 1.18 0 1.58Q.439 1.18 .421 .627',
            '#ff8269',
            '#a83d67',
            0.077,
        );
        oval(ctx, 0, 1.017, 0.215, 0.334 + pulse, '#fff07a');
        shape(
            ctx,
            'M-.711 .13Q-1.271 .286-1.297 1.179Q-.65 .811 0 .911Q.65 .811 1.297 1.179Q1.271 .286 .711 .13',
            '#33d0da',
            BLUE,
            0.087,
        );
        shape(
            ctx,
            'M0 -1.609Q-1.323 -.683 -.601 .966Q0 1.115 .601 .966Q1.323 -.683 0 -1.609Z',
            '#fff2c6',
            BLUE,
            0.09,
        );
        shape(
            ctx,
            'M-.588 -.945Q-.41 -1.307 0 -1.609Q.41 -1.307 .588 -.945Q0 -1.034 -.588 -.945',
            '#ff6683',
            BLUE,
            0.068,
        );
        oval(ctx, 0, -0.076, 0.764, 0.764, BLUE);
        oval(ctx, 0, -0.076, 0.71, 0.71, '#71e6fb');
        oval(ctx, 0, -0.076, 0.618, 0.622, '#2d4d95');
        star(ctx, 0, 0.847, 0.146, 0.2);
    } else if (kind === 'bunny') {
        ctx.beginPath();
        ctx.moveTo(-0.581, 0.484);
        ctx.lineTo(-1.04, -1.011);
        ctx.lineTo(0.94, -1.011);
        ctx.lineTo(0.597, 0.484);
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 0.082;
        ctx.stroke();
        oval(ctx, 0, -1.225, 1.407, 1.225, BLUE);
        oval(ctx, 0, -1.225, 1.326, 1.138, '#ff5079');
        oval(ctx, 0, -1.225, 0.936, 1.138, '#ffbd54');
        oval(ctx, 0, -1.225, 0.493, 1.138, '#fff6b8');
        oval(ctx, -0.734, -1.962, 0.295, 0.111, '#fff9e2', -0.54);
    } else {
        shape(ctx, 'M-.04 -1.48L-.04 .511H.04V-1.48Z', BLUE);
        shape(ctx, 'M.073 -1.296L1.253 -.252L.073 -.203Z', '#fff7cc', BLUE, 0.078);
        shape(ctx, 'M-.065 -1.508L-1.273 -1.108L-.065 -.943Z', '#ff6981', BLUE, 0.067);
    }
}

export function ride(ctx: TContext, kind: TJourney, t: number, calm: boolean) {
    ctx.save();
    if (kind === 'bunny') ctx.scale(0.718, 0.718);
    cabin(ctx, kind, t);
    ctx.save();
    const scale = kind === 'chick' ? 0.593 : 0.807;
    ctx.translate(0, kind === 'chick' ? -0.048 : 0.253);
    ctx.scale(scale, scale);
    guest(ctx, kind, t, calm);
    ctx.restore();
    if (kind === 'bunny') {
        shape(ctx, 'M-.881 .504H.881L.604 1.288H-.621Z', '#ffaa51', BLUE, 0.09);
        shape(ctx, 'M-.876 .477H.876V.708H-.876Z', '#ff774a', BLUE, 0.046);
        heart(ctx, 0, 0.934, 0.234);
    } else if (kind === 'kitten') {
        shape(
            ctx,
            'M-1.44 .195L.9 .577L1.479 .247L.756 1.014L-.788 1.022Z',
            '#ebf9ff',
            BLUE,
            0.078,
        );
        shape(ctx, 'M1.479 .247L.756 1.014H-.802Z', '#94ddff', BLUE, 0.062);
        heart(ctx, 0.343, 0.78, 0.154);
    }
    ctx.restore();
}

export function gift(ctx: TContext, kind: TJourney, time: number) {
    if (kind === 'chick') {
        star(ctx, 0, 0, 1.024, 0.056 * Math.sin(time * 4));
        smile(ctx, 0, -0.078, 0.714);
        for (let i = -1; i <= 1; i += 2) oval(ctx, i * 0.463, 0.094, 0.105, 0.06, '#ff8b67');
    } else if (kind === 'bunny') {
        for (let i = -1; i <= 1; i++)
            oval(ctx, i * 0.276, -0.841, 0.209, 0.503, i ? '#38b66b' : '#75d449', i * 0.834);
        shape(
            ctx,
            'M0 1.086Q-.51 .638-.708 -.242Q-.811 -.794 0 -.781Q.828 -.795 .711 -.221Q.558 .424 0 1.086',
            '#ff9b37',
            '#b05124',
            0.099,
        );
        smile(ctx, 0, -0.221, 0.644);
        oval(ctx, -0.279, 0.335, 0.12, 0.032, '#ce5825');
        oval(ctx, 0.085, 0.624, 0.161, 0.04, '#ce5825');
    } else {
        ctx.scale(0.705, 0.705);
        fish(ctx, time, 1);
    }
}
