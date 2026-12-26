import { createSeededRandom } from '@/shared/lib/random';
import { oval, shape } from '../drawing';

type TContext = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;

function glow(ctx: TContext, x: number, y: number, r: number, color: string) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function ball(ctx: TContext, core: string, edge: string) {
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, TAU);
    const base = ctx.createRadialGradient(-40, -39, 18, -23, -24, 132);
    base.addColorStop(0, core);
    base.addColorStop(1, edge);
    ctx.fillStyle = base;
    ctx.fill();
    ctx.clip();
}

function shade(ctx: TContext, dark: string, light: string) {
    const night = ctx.createRadialGradient(-40, -51, 49, -16, -29, 135);
    night.addColorStop(0, '#fffedb29');
    night.addColorStop(0.35, '#ffc6d100');
    night.addColorStop(0.69, dark);
    night.addColorStop(0.86, light + '61');
    night.addColorStop(0.99, light);
    ctx.fillStyle = night;
    ctx.fillRect(-101, -101, 202, 202);
    ctx.beginPath();
    ctx.arc(0, 0, 98, 0, TAU);
    ctx.lineWidth = 5;
    ctx.strokeStyle = light + 'bf';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 94, Math.PI * 1.05, Math.PI * 1.499);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#fffee19c';
    ctx.stroke();
}

function earth(ctx: TContext) {
    glow(ctx, 0, 0, 165, '#2bfaffcd');
    ctx.save();
    ball(ctx, '#72fff6', '#3556de');
    ctx.rotate(0.14);
    shape(
        ctx,
        'M-86 -47L-80 -69L-40 -92L-6 -94L3 -83L22 -79L23 -66L9 -57L14 -47L37 -44L44 -59L67 -62L86 -69L103 -34L80 -14L66 -19L67 -32L42 -38L37 -20L19 -15L6 -23L-6 -15L-15 -28L-38 -19L-55 -25L-75 -14L-84 -32L-73 -40Z',
        '#96e968',
    );
    shape(
        ctx,
        'M-82 -18L-52 -26L-28 -13L-23 1L0 6L5 17L-12 37L-11 60L-29 75L-44 66L-45 47L-56 34L-50 17L-78 13L-90 2Z',
        '#67d37a',
    );
    shape(ctx, 'M-78 -17L-53 -22L-35 -13L-32 0L-14 3L-28 14L-49 14L-67 4Z', '#d4e577');
    shape(ctx, 'M34 10L63 9L86 29L86 39L72 42L67 49L52 37L39 35L29 25Z', '#70d994');
    shape(
        ctx,
        'M-67 -73 Q-48 -99 12 -108L35 -87Q-25 -92 -21 -72L-44 -78ZM-62 85Q-46 76 0 84T59 74L28 114H-63Z',
        '#e7ffff',
    );
    shape(
        ctx,
        'M-109 -24Q-68 -71 -13 -50Q-35 -52 -47 -46Q-12 -45 -3 -32Q-50 -54 -109 -8ZM-3 -18Q26 -36 66 -16C42 -18 50 -11 73 -9Q6 -8 19 -19ZM-90 1Q-54 42 -27 36Q-45 43 -76 24ZM-3 62Q78 69 98 18Q82 59 44 59Q57 54 57 51Q45 57 -3 62Z',
        '#f3ffffd9',
    );
    shade(ctx, '#2226889e', '#b2f6ff');
    ctx.restore();
}

function rings(ctx: TContext, front: boolean) {
    ctx.save();
    ctx.scale(1, 0.235);
    const ring = ctx.createLinearGradient(-165, 0, 165, 0);
    ring.addColorStop(0, '#ffb0ac');
    ring.addColorStop(0.37, '#fffbc9');
    ring.addColorStop(0.83, '#ffda78');
    ring.addColorStop(1, '#ff948e');
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, [115, 132, 151, 164, 177][i], front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.strokeStyle = i === 1 ? ring : ['#ffe48eaf', '', '#fff2dc', '#ff8d97', '#ffe0d78f'][i];
        ctx.lineWidth = [4, 23, 6, 9, 3][i];
        ctx.stroke();
    }
    ctx.restore();
}

function saturn(ctx: TContext) {
    glow(ctx, 0, 0, 175, '#ff7b827f');
    ctx.rotate(-0.334);
    rings(ctx, false);
    ctx.save();
    ball(ctx, '#fff6a2', '#ff685d');
    shape(
        ctx,
        'M-95 -53Q-66 -98 92 -60Q-10 -69 -95 -31ZM-112 12Q-28 -27 98 6L101 28Q0 -8 -106 32Z',
        '#ff934d',
    );
    shape(
        ctx,
        'M-99 -23Q-42 -61 91 -27Q-22 -63 -102 -37ZM-116 41Q0 6 120 52Q0 34 -113 62Z',
        '#ffec8e',
    );
    shape(
        ctx,
        'M-113 65Q-25 29 120 79L112 104Q-52 69 -85 81ZM-93 -71Q22 -83 97 -52L59 -85L-43 -96Z',
        '#ee5e6f',
    );
    for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(-31 + i * 30, -59 + i * 8);
        oval(ctx, 0, 0, 10 - i * 2.7, 3.8 - i * 0.83, '#fffbe6b3');
        ctx.restore();
    }
    shade(ctx, '#a624748f', '#ffc081');
    shape(ctx, 'M-106 23Q0 53 106 23L107 41Q0 75 -106 31Z', '#88346757');
    ctx.restore();
    rings(ctx, true);
    oval(ctx, -147, -32, 12, 12, '#fa9c8b');
    oval(ctx, -150, -36, 8, 7, '#ffe792');
    oval(ctx, 129, 54, 6, 6, '#ffe4b4');
}

export function paintGalaxy(ctx: TContext, w: number, h: number, variant: number, phase: number) {
    const random = createSeededRandom('stars-' + variant);
    const unit = Math.min(w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.677);
    sky.addColorStop(0, '#120e46');
    sky.addColorStop(0.37, '#232174');
    sky.addColorStop(0.636, '#4c42ae');
    sky.addColorStop(0.82, '#a571de');
    sky.addColorStop(1, '#ffd3fb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Рассыпчатый изгиб Млечного Пути с цветными волокнами.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 94; i++) {
        const x = random();
        const y = 0.41 - x * 0.34 + 0.036 * Math.sin(x * 6 + phase * 2) + (random() - 0.5) * 0.145;
        const r = unit * (0.058 + random() * 0.32);
        glow(ctx, x * w, y * h, r, i % 3 === 0 ? '#38c4ff15' : i % 2 ? '#9155cd2c' : '#f762ba1c');
    }
    for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-2, h * (0.42 + i * 0.011));
        ctx.bezierCurveTo(
            w * 0.34,
            h * 0.47,
            w * 0.7,
            h * (0.132 + i * 0.04),
            w * 1.18,
            h * (-0.059 + i * 0.04),
        );
        ctx.bezierCurveTo(
            w * 0.76,
            h * 0.163,
            w * 0.23,
            h * (0.472 + i * 0.04),
            -2,
            h * (0.34 + i * 0.045),
        );
        ctx.fillStyle = i % 2 ? '#c178f61c' : '#71cefc13';
        ctx.fill();
    }
    const count = Math.floor(1100 + (w * h) / 540);
    for (let i = 0; i < count; i++) {
        const x = random();
        const y =
            i % 3 === 0
                ? random() * 0.61
                : 0.41 -
                  x * 0.34 +
                  0.036 * Math.sin(x * 6 + phase * 2) +
                  (random() + random() - 1) * 0.116;
        const r = random() ** 5 * (i % 3 ? 0.81 : 1.65) + 0.23;
        ctx.globalAlpha = 0.18 + 0.79 * random();
        ctx.fillStyle = i % 4 ? '#cce0ff' : '#ffe4d5';
        ctx.fillRect(x * w, y * h, r, r);
    }
    ctx.restore();
    for (let i = 0; i < 18; i++) {
        const x = random() * w;
        const y = random() * h * 0.5;
        const d = unit * (0.003 + random() * 0.008);
        glow(ctx, x, y, 3 * d, '#aaaaff9c');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(d, d);
        shape(
            ctx,
            'M0 -1.32Q.09 -.13 1 0Q.09 .13 0 1.32Q-.09 .13 -1 0Q-.09 -.13 0 -1.32',
            i % 3 ? '#ffffff' : '#ffeba4',
        );
        ctx.restore();
    }
}

export function paintPlanet(ctx: TContext, x: number, y: number, r: number, blue: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 100, r / 100);
    if (blue) earth(ctx);
    else saturn(ctx);
    ctx.restore();
}
