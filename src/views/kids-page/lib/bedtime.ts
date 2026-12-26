import { clamp, dune } from '../model/kids-game';
import { heart, oval, star } from './surprises';

type TContext = CanvasRenderingContext2D;

export function slide(t: number) {
    const f = clamp(t);
    return f * f * (3 - 2 * f);
}

export function nightcap(ctx: TContext, right: boolean, t: number) {
    if (t <= 0) return;
    ctx.save();
    ctx.globalAlpha *= t;
    ctx.translate(-0.08, -0.465 - 0.19 * (1 - t));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.024;
    ctx.fillStyle = right ? '#ea82b7' : '#4fcfc9';
    ctx.strokeStyle = '#263656';
    ctx.beginPath();
    ctx.moveTo(-0.224, -0.025);
    ctx.bezierCurveTo(-0.24, -0.24, -0.45, -0.08, -0.504, 0.014);
    ctx.quadraticCurveTo(-0.327, -0.54, 0.02, -0.252);
    ctx.quadraticCurveTo(0.169, -0.162, 0.184, -0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.198, -0.094);
    ctx.quadraticCurveTo(0, -0.116, 0.184, -0.088);
    ctx.strokeStyle = right ? '#d15290' : '#239fb9';
    ctx.lineWidth = 0.038;
    ctx.stroke();
    star(ctx, -0.097, -0.21, 0.062, -0.14);
    oval(ctx, -0.498, 0.021, 0.081, 0.073, '#e1e9ff');
    oval(ctx, -0.511, 0.007, 0.063, 0.056, '#fffada');
    ctx.fillStyle = '#fff9ed';
    ctx.beginPath();
    ctx.roundRect(-0.263, -0.069, 0.48, 0.088, 0.046);
    ctx.fill();
    ctx.restore();
}

export function pillow(ctx: TContext, w: number, h: number, size: number, t: number) {
    const open = slide((t - 0.35) / 0.31);
    if (!open) return;
    ctx.save();
    ctx.translate(w * 0.5, dune(0.5) * h);
    ctx.scale(size, size);
    ctx.globalAlpha = open;
    oval(ctx, 0, 0.098, 1.35, 0.2, '#4e305455');
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, i * 0.81, -0.224, 0.416, 0.34, '#c7e4ff');
        oval(ctx, i * 0.967, -0.307, 0.223, 0.181, '#effaff');
    }
    ctx.restore();
}

export function blanket(ctx: TContext, w: number, h: number, size: number, t: number) {
    const open = slide((t - 0.425) / 0.265);
    if (!open) return;
    ctx.save();
    ctx.globalAlpha = open;
    ctx.translate(w * 0.5, dune(0.5) * h);
    ctx.scale(size, size);
    ctx.translate(0, 0.39 * (1 - open));
    ctx.fillStyle = '#695ece';
    ctx.strokeStyle = '#253867';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(-1.07, -0.186);
    ctx.quadraticCurveTo(-0.55, -0.258, 0, -0.18);
    ctx.quadraticCurveTo(0.54, -0.258, 1.07, -0.186);
    ctx.quadraticCurveTo(1.34, 0.14, 1.038, 0.226);
    ctx.quadraticCurveTo(0, 0.324, -1.038, 0.226);
    ctx.quadraticCurveTo(-1.34, 0.14, -1.07, -0.186);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    for (let i = -4; i <= 4; i++) {
        const x = i * 0.28 - 0.14;
        ctx.fillStyle = i % 2 ? '#736ce7' : '#4d9acf';
        ctx.fillRect(x, -0.29, 0.28, 0.75);
        ctx.fillStyle = i % 2 ? '#fff5ed30' : '#13265832';
        ctx.fillRect(x, 0.079, 0.28, 0.14);
    }
    ctx.restore();
    for (let i = -3; i <= 3; i++) {
        if (i === 0) heart(ctx, 0, 0.045, 0.147);
        else star(ctx, i * 0.319, 0.05, 0.077, i * 0.58);
    }
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.068, -0.163);
    ctx.quadraticCurveTo(-0.59, -0.207, 0, -0.146);
    ctx.quadraticCurveTo(0.59, -0.207, 1.068, -0.163);
    ctx.lineWidth = 0.113;
    ctx.strokeStyle = '#eff6ff';
    ctx.stroke();
    ctx.lineWidth = 0.016;
    ctx.strokeStyle = '#b4cde8';
    ctx.stroke();
    ctx.restore();
}
