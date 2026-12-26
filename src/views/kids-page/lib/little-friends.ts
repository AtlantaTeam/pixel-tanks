import { oval, smile } from './drawing';

type TContext = CanvasRenderingContext2D;
const INK = '#2c234c';

export function chick(ctx: TContext, t: number, calm: boolean) {
    const wave = calm ? 0 : Math.sin(t * 7.7);
    ctx.save();
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, 0.28 * i, 0.679, 0.261, 0.127, '#de6a21', -i * 0.14);
        oval(ctx, i * 0.694, 0.16, 0.423, 0.235, '#cb6c1b', i * (0.62 * wave - 0.09));
        oval(ctx, i * 0.702, 0.11, 0.383, 0.209, '#ffb229', i * (0.62 * wave - 0.09));
    }
    oval(ctx, 0, 0.187, 0.714, 0.581, '#cc7824');
    oval(ctx, 0, 0.178, 0.656, 0.536, '#ffda45');
    oval(ctx, 0, 0.29, 0.479, 0.369, '#fff1a4');
    oval(ctx, 0, -0.149, 0.842, 0.719, '#d37b1e');
    oval(ctx, 0, -0.175, 0.794, 0.663, '#ffbd23');
    oval(ctx, 0, -0.239, 0.761, 0.588, '#ffe055');
    oval(ctx, -0.126, -0.428, 0.566, 0.371, '#ffec76');
    oval(ctx, -0.089, -0.887, 0.113, 0.268, '#ffa723', -0.31);
    oval(ctx, 0.121, -0.856, 0.102, 0.239, '#ffd43c', 0.71);
    for (let i = -1; i <= 1; i += 2) {
        const x = i * 0.324;
        oval(ctx, x, -0.142, 0.093, 0.135, INK);
        oval(ctx, x + 0.021, -0.193, 0.032, 0.052, '#fff');
        oval(ctx, i * 0.517, 0.054, 0.13, 0.067, '#ff976c');
    }
    oval(ctx, 0, 0.098, 0.155, 0.109 + wave * 0.027, '#b64419');
    oval(ctx, 0, 0.126, 0.113, 0.056, '#fd8c44');
    oval(ctx, 0, 0.015, 0.202, 0.1, '#e7651e');
    oval(ctx, -0.012, -0.006, 0.16, 0.066, '#ff9730');
    oval(ctx, -0.419, -0.586, 0.132, 0.053, '#fffbc9', -0.48);
    ctx.restore();
}

export function bee(ctx: TContext, t: number) {
    ctx.save();
    const flap = Math.sin(16 * t);
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, i * 0.619, -0.54, 0.381 + flap * 0.086, 0.664, '#5989d2', i * 0.73);
        oval(ctx, i * 0.619, -0.54, 0.345 + flap * 0.086, 0.621, '#eaffff', i * 0.73);
        oval(ctx, i * 0.619, -0.54, 0.25 + flap * 0.086, 0.495, '#9bfbff', i * 0.73);
    }
    oval(ctx, 0, 0.28, 0.55, 0.712, INK);
    oval(ctx, 0, 0.47, 0.462, 0.119, '#ffc635');
    oval(ctx, 0, 0.79, 0.312, 0.114, '#ffc635');
    oval(ctx, 0, -0.159, 0.746, 0.636, INK);
    oval(ctx, 0, -0.163, 0.682, 0.559, '#ffe350');
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, i * 0.365, -0.797, 0.04, 0.236, INK, -i * 0.561);
        oval(ctx, i * 0.493, -0.973, 0.105, 0.105, INK);
        oval(ctx, 0.482 * i, 0.012, 0.11, 0.06, '#ff9b74');
    }
    smile(ctx, 0, -0.166, 0.673);
    ctx.restore();
}

export function jelly(ctx: TContext, t: number) {
    ctx.save();
    ctx.strokeStyle = '#6b46b6';
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
        const s = Math.sin(5.2 * t + i * 0.93) * 0.109;
        const x = i * 0.301;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x - 3 * s, 0.479, x + 3 * s, 0.604, x - s, 1 + s - Math.abs(i) * 0.1);
        ctx.lineWidth = 0.178;
        ctx.strokeStyle = '#6b46b6';
        ctx.stroke();
        ctx.strokeStyle = i % 2 ? '#ff8fd8' : '#d9b8ff';
        ctx.lineWidth = 0.109;
        ctx.stroke();
    }
    oval(ctx, 0, -0.184, 0.902, 0.797, '#913daa');
    oval(ctx, 0, -0.194, 0.853, 0.717, '#f77abc');
    oval(ctx, 0, -0.366, 0.785, 0.558, '#ffaede');
    for (let i = -2; i <= 2; i++)
        oval(ctx, i * 0.331, 0.164 - i * i * 0.013, 0.241, 0.257, '#f77abc');
    oval(ctx, -0.41, -0.64, 0.215, 0.091, '#fff2e4', -0.584);
    oval(ctx, -0.172, -0.742, 0.074, 0.054, 'white');
    smile(ctx, 0, -0.263, 0.759);
    ctx.restore();
}
