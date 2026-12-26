type TContext = CanvasRenderingContext2D;

// У всех фигур здесь постоянный силуэт в локальных координатах.
// Перемещение и мимика меняют матрицу, контур строим один раз.
const paths = new Map<string, Path2D>();

export function shape(
    ctx: TContext,
    outline: string,
    fill: string | CanvasGradient,
    stroke?: string,
    width = 1,
) {
    let path = paths.get(outline);
    if (!path) {
        path = new Path2D(outline);
        paths.set(outline, path);
    }
    ctx.fillStyle = fill;
    ctx.fill(path);
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.stroke(path);
    }
}

const TAU = Math.PI * 2;
const INK = '#263252';
export function oval(
    ctx: TContext,
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    angle = 0,
) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
}

export function star(ctx: TContext, x: number, y: number, r: number, angle: number) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + angle;
        const radius = r * (i % 2 ? 0.55 : 1);
        ctx.lineTo(x + Math.sin(a) * radius, y - Math.cos(a) * radius);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c97625';
    ctx.lineWidth = r * 0.21;
    ctx.stroke();
    ctx.fillStyle = '#ffde44';
    ctx.fill();
    oval(ctx, x - r * 0.22, y - r * 0.21, r * 0.105, r * 0.14, '#fffada', 0.55);
}

export function smile(ctx: TContext, x: number, y: number, size: number) {
    oval(ctx, x - size * 0.43, y, size * 0.115, size * 0.166, INK);
    oval(ctx, x + size * 0.43, y, size * 0.115, size * 0.166, INK);
    ctx.beginPath();
    ctx.moveTo(x - size * 0.26, y + size * 0.23);
    ctx.quadraticCurveTo(x, y + size * 0.59, x + size * 0.26, y + size * 0.23);
    ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.12;
    ctx.lineCap = 'round';
    ctx.stroke();
}

export function heart(ctx: TContext, x: number, y: number, r: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(0, 0.92);
    ctx.bezierCurveTo(-2, -0.44, -0.58, -1.47, 0, -0.57);
    ctx.bezierCurveTo(0.58, -1.47, 2, -0.44, 0, 0.92);
    ctx.strokeStyle = '#ffedd9';
    ctx.lineWidth = 0.2;
    ctx.stroke();
    ctx.fillStyle = '#ef496b';
    ctx.fill();
    oval(ctx, -0.48, -0.4, 0.11, 0.17, '#ffbfc3', 0.61);
    ctx.restore();
}
