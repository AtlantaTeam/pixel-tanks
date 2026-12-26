import { clamp, dune, type TKidShot } from '../model/kids-game';
import { BLOOM_MS, growth, WATER_MS, type TogetherGame } from '../model/together-game';
import { heart, oval, star } from './drawing';
import { flower } from './surprises';

type TContext = CanvasRenderingContext2D;
const INK = '#2c2947';
const LEAVES = ['#11955e', '#14986b'];
const GARDEN = [
    { x: 0.215, y: 0.87, size: 1, left: 1, right: 0 },
    { x: 0.089, y: 0.82, size: 0.76, left: 2, right: 3 },
    { x: 0.348, y: 0.9, size: 0.83, left: 3, right: 4 },
];
const COLORS = [
    ['#50e5f1', '#ff7a96', '#138ab6', '#ca3761'],
    ['#a391ff', '#ffbf48', '#6c57bf', '#e47631'],
    ['#68e4b6', '#ff98e2', '#259977', '#c64490'],
];

// По обе стороны корня — лист-воронка. Цвет воды совпадает с игрушкой,
// которая вылетела из соответствующего ствола.
export function paintWater(
    ctx: TContext,
    s: TKidShot,
    now: number,
    w: number,
    h: number,
    size: number,
    reduced: boolean,
) {
    const t = (now - s.start - s.duration) / WATER_MS;
    if (t < 0 || t > 1) return;
    const dx = (s.toX < 0.5 ? -1 : 1) * size * 0.38;
    const x0 = s.toX * w,
        y0 = s.toY * h;
    const x1 = w / 2 + dx,
        y1 = h * dune(0.5) - size * 0.24;
    const lift = reduced ? 0 : Math.min(size, Math.abs(y0 - y1) * 0.25 + size * 0.4, y0 * 0.2);
    const r = Math.max(6, size * 0.098);
    ctx.save();
    for (let i = reduced ? 0 : 3; i >= 0; i--) {
        const p = clamp(t - i * 0.058);
        const x = x0 + (x1 - x0) * p,
            y = y0 + (y1 - y0) * p - 4 * lift * p * (1 - p);
        if (i === 0) {
            ctx.globalAlpha = clamp((1 - t) * 7);
            oval(ctx, x, y, r, r, '#fffde8');
            oval(ctx, x, y, r * 0.81, r * 0.81, dx < 0 ? '#29d4ee' : '#ff6994');
            oval(ctx, x - r * 0.2, y - r * 0.35, r * 0.22, r * 0.22, 'white');
        } else {
            ctx.globalAlpha = (4 - i) * 0.24;
            oval(ctx, x, y, r * (4 - i) * 0.17, r * (4 - i) * 0.17, '#fffcd6');
        }
    }
    ctx.restore();
}

function leaf(ctx: TContext, x: number, y: number, r: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-0.02, -0.73, 1.08, -0.56);
    ctx.quadraticCurveTo(0.78, 0.22, 0, 0);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.08, -0.21);
    ctx.quadraticCurveTo(0.32, -0.59, 0.925, -0.517);
    ctx.quadraticCurveTo(0.45, -0.48, 0.08, -0.21);
    ctx.fillStyle = '#73d96e';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.1, -0.03);
    ctx.quadraticCurveTo(0.37, -0.29, 0.81, -0.43);
    ctx.lineWidth = 0.052;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#a5ef6c';
    ctx.stroke();
    ctx.restore();
}

function petals(ctx: TContext, side: number, amount: number, palette: string[]) {
    const edge = palette[side + 2],
        light = palette[side];
    ctx.save();
    ctx.scale(side ? 1 : -1, 1);
    // Раскрывается та половинка, которую полили. Вторая остаётся бутоном.
    for (let i = 0; i < 6; i++) {
        const open = clamp(amount * 1.35 - Math.abs(2.5 - i) * 0.14);
        const angle = ((i - 2.5) * Math.PI) / 6;
        ctx.save();
        ctx.rotate(angle);
        const length = 0.14 + open * 0.31;
        const center = 0.37 + length * 0.68;
        oval(ctx, center, 0, length, 0.195, edge);
        oval(ctx, center, 0, length * 0.88, 0.154, light);
        oval(ctx, center + length * 0.52, -0.025, length * 0.19, 0.071, '#fffff0a6');
        ctx.restore();
    }
    ctx.restore();
}

function face(ctx: TContext, ready: boolean, gaze: number, blink: boolean) {
    oval(ctx, 0, 0, 0.505, 0.505, '#d67522');
    oval(ctx, 0, -0.025, 0.458, 0.455, '#ffb537');
    oval(ctx, 0, -0.049, 0.45, 0.405, '#ffdc53');
    oval(ctx, 0, -0.12, 0.39, 0.298, '#ffee83');
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.039;
    for (let sign = -1; sign <= 1; sign += 2) {
        const x = sign * 0.177;
        oval(ctx, sign * 0.292, 0.04, 0.09, 0.052, '#ff9271');
        if (blink) {
            ctx.beginPath();
            ctx.moveTo(x - 0.07, -0.05);
            ctx.quadraticCurveTo(x, -0.16, x + 0.07, -0.05);
            ctx.stroke();
        } else {
            oval(ctx, x + gaze, -0.079, 0.055, 0.082, INK);
            oval(ctx, x + gaze - 0.012, -0.111, 0.017, 0.021, '#fffdea');
        }
    }
    ctx.beginPath();
    ctx.moveTo(-0.106, 0.061);
    ctx.quadraticCurveTo(0, ready ? 0.34 : 0.21, 0.106, 0.061);
    if (ready) {
        ctx.fillStyle = INK;
        ctx.fill();
    }
    ctx.stroke();
    if (ready) oval(ctx, 0, 0.157, 0.061, 0.026, '#ff8692');
}

export function paintSharedFlower(
    ctx: TContext,
    team: TogetherGame,
    now: number,
    w: number,
    h: number,
    size: number,
    reduced: boolean,
) {
    const [left, right] = team.players;
    const time = now - team.bloomAt;
    const shrink = clamp((BLOOM_MS - time) / 1100);
    const l = growth(left, now) * shrink;
    const r = growth(right, now) * shrink;
    const total = (l + r) / 2;
    const ready = time >= 0 && shrink > 0.5;
    const open = total * (2 - total);
    const root = h * dune(0.5);
    const wave = reduced ? 0 : Math.sin(now / 780) * 0.046;
    const stem = h * (0.059 + 0.193 * open);
    const radius = Math.min(w * 0.192, h * 0.144, 133) * (0.23 + 0.77 * open);
    ctx.save();
    ctx.translate(w / 2, root);
    oval(ctx, 0, size * 0.04, size * 0.62, size * 0.133, '#a359304a');
    oval(ctx, 0, 0, size * 0.51, size * 0.1, '#ffdf82');
    oval(ctx, 0, size * 0.006, size * 0.43, size * 0.068, '#b06132');
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-radius * 0.14, -stem / 3, radius * 0.18, -stem * 0.72, stem * wave, -stem);
    ctx.strokeStyle = '#167353';
    ctx.lineWidth = size * 0.094;
    ctx.stroke();
    ctx.strokeStyle = '#7ed850';
    ctx.lineWidth = size * 0.053;
    ctx.stroke();
    for (const p of team.players) {
        const sign = p.side ? 1 : -1;
        const fill = p.side ? r : l;
        const pulse = clamp(1 - (now - p.lastWater) / 700);
        const ripples = p.lastWater <= now && !reduced ? Math.sin(Math.PI * pulse) : 0;
        ctx.save();
        ctx.scale(sign, 1);
        leaf(ctx, 0, -size * 0.032, size * (0.565 + 0.225 * fill + 0.08 * ripples), LEAVES[p.side]);
        const drop = size * 0.061;
        const x = size * (0.38 + fill * 0.122),
            y = -size * (0.243 + fill * 0.166 + 0.082 * ripples);
        oval(ctx, x, y, drop, drop, '#fffcde');
        oval(ctx, x, y, drop * 0.8, drop * 0.8, p.side ? '#ff6194' : '#48d7ff');
        if (fill > 0.01) leaf(ctx, -size * 0.02, -stem * 0.355, size * 0.465 * fill, '#49b839');
        ctx.restore();
    }
    team.game.room.place(team.game.room.bud, w * 0.5 + stem * wave, root - stem, radius);
    ctx.translate(stem * wave, -stem);
    ctx.rotate(wave * 1.76);
    ctx.scale(radius, radius);
    if (!total) {
        // Сонная семечка до первой капли.
        oval(ctx, 0, 0, 0.79, 0.93, '#117d59');
        oval(ctx, 0, -0.08, 0.7, 0.79, '#9ddd5e');
        oval(ctx, -0.19, -0.46, 0.18, 0.24, '#def993', 0.71);
        ctx.scale(1.45, 1.45);
    } else {
        petals(ctx, 0, l, COLORS[team.petals]);
        petals(ctx, 1, r, COLORS[team.petals]);
    }
    const newest = Math.max(left.lastWater, right.lastWater);
    const blink = ready && !reduced && time > 0 && time < 1020;
    const glance =
        newest <= now && now - newest < 1380
            ? left.lastWater > right.lastWater
                ? -0.038
                : 0.038
            : 0;
    face(ctx, ready, glance, blink);
    if (ready) {
        ctx.globalAlpha *= clamp(time / 360) * clamp((shrink - 0.5) * 2);
        for (let i = 0; i < 5; i++) {
            const angle = -Math.PI * 0.89 + i * 0.61;
            const distance = 1.28 + (reduced ? 0 : 0.06 * Math.sin(now / 450 + i * 1.4));
            if (i === 2) heart(ctx, Math.cos(angle) * distance, Math.sin(angle) * distance, 0.16);
            else star(ctx, Math.cos(angle) * distance, Math.sin(angle) * distance, 0.107, i * 0.43);
        }
    }
    ctx.restore();
}

/** У большого цветка семена летят попарно. Никаких очков или заданий —
 * после трёх цветений маленькая полянка просто остаётся под танчиками. */
export function paintGarden(
    ctx: TContext,
    team: TogetherGame,
    now: number,
    w: number,
    h: number,
    size: number,
    calm: boolean,
) {
    for (let i = 0; i < GARDEN.length; i++) {
        const age = now - team.seeds[i];
        if (age < 0) continue;
        const patch = GARDEN[i];
        const radius = Math.min(size * 0.212, h * 0.052) * patch.size;
        const t = calm ? 1 : clamp(age / 1450);
        const open = 1 - (1 - clamp((age - (calm ? 0 : 1320)) / 790)) ** 3;
        for (let sign = -1; sign <= 1; sign += 2) {
            const x = w * (0.5 + sign * (0.5 - patch.x)),
                y = h * patch.y;
            const color = sign === -1 ? patch.left : patch.right;
            if (t < 1) {
                const px = w * 0.5 + (x - w * 0.5) * t + sign * size * 0.14 * Math.sin(Math.PI * t);
                const py = h * (0.46 + (patch.y - 0.46) * t - 0.52 * t * (1 - t));
                ctx.save();
                ctx.globalAlpha *= clamp(t * 5) * clamp((1 - t) * 9);
                heart(ctx, px, py, radius * 0.61);
                ctx.restore();
            }
            if (open > 0) {
                const r = radius * open;
                team.game.room.place(
                    team.game.room.flowers[4 + 2 * i + (sign === 1 ? 1 : 0)],
                    x,
                    y - r * 1.75,
                    r,
                );
                oval(ctx, x, y, r * 1.24, r * 0.34, '#af5a3569');
                oval(ctx, x, y - r * 0.095, r * 0.87, r * 0.189, '#87512e88');
                flower(ctx, x, y, r, color, calm ? 0 : Math.sin(now / 564 + sign + i * 2) * 0.092);
            }
        }
    }
}
