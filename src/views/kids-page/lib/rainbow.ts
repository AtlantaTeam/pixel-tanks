import { clamp, PLAYER_X } from '../model/kids-game';
import { MAGIC_MS, type TogetherGame } from '../model/together-game';
import { heart, oval, star } from './drawing';

type TContext = CanvasRenderingContext2D;
const BANDS = ['#ff7789', '#ffa459', '#ffdf61', '#8be07c', '#58daec', '#a794ff'];
const INK = '#392c49';
const FUR = ['#fff8e9', '#ffca7e', '#ffd6ab'];
const TRIM = ['#9e6d80', '#a85536', '#bb6d49'];

function ears(ctx: TContext, kind: number, turn: number) {
    for (let i = -1; i <= 1; i += 2) {
        ctx.save();
        ctx.scale(i, 1);
        ctx.translate(0.35, -0.41);
        ctx.rotate(turn);
        if (kind === 0) {
            oval(ctx, 0, -0.24, 0.194, 0.464, TRIM[kind]);
            oval(ctx, 0, -0.24, 0.151, 0.421, FUR[kind]);
            oval(ctx, 0, -0.22, 0.088, 0.322, '#ffb5c3');
        } else if (kind === 1) {
            oval(ctx, 0.071, 0.012, 0.251, 0.25, TRIM[kind]);
            oval(ctx, 0.071, 0.012, 0.197, 0.2, FUR[kind]);
            oval(ctx, 0.071, 0.012, 0.141, 0.14, '#dc8956');
        } else {
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(-0.26, 0.035);
            ctx.quadraticCurveTo(0.13, -0.511, 0.18, -0.341);
            ctx.lineTo(0.216, 0.26);
            ctx.closePath();
            ctx.fillStyle = FUR[kind];
            ctx.strokeStyle = TRIM[kind];
            ctx.lineWidth = 0.1;
            ctx.stroke();
            ctx.fill();
            oval(ctx, 0.077, -0.049, 0.087, 0.178, '#ff918c', 0.15);
        }
        ctx.restore();
    }
}

export function passenger(
    ctx: TContext,
    kind: number,
    t: number,
    right: boolean,
    show: number,
    calm: boolean,
) {
    const color = right ? '#ff6487' : '#28c697';
    const turn = calm ? 0 : Math.sin(t * 5.7 + (right ? 1 : 0));
    const blink = !calm && Math.sin(t * 5.5 + 0.65) > 0.88;
    ctx.save();
    ctx.scale(right ? -1 : 1, 1);
    ctx.translate(0, 0.1 - show * (0.515 + 0.046 * turn));
    ctx.rotate(0.08 + 0.086 * turn);
    ears(ctx, kind, 0.18 + 0.16 * turn);
    oval(ctx, 0, 0, 0.66, 0.571, TRIM[kind]);
    oval(ctx, 0, 0, 0.607, 0.519, FUR[kind]);
    oval(ctx, 0.026, 0.136, 0.558, 0.353, '#fff9ec');
    if (kind === 2) {
        for (let i = -1; i <= 1; i++)
            oval(ctx, i * 0.135, -0.426, 0.042, 0.083, '#d78955', -0.15 * i);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.044;
    ctx.strokeStyle = INK;
    for (let i = -1; i <= 1; i += 2) {
        const x = i * 0.237 + 0.04;
        if (blink) {
            ctx.beginPath();
            ctx.moveTo(x - 0.08, -0.012);
            ctx.quadraticCurveTo(x, -0.131, x + 0.08, -0.012);
            ctx.stroke();
        } else {
            oval(ctx, x, -0.016, 0.063, 0.098, INK);
            oval(ctx, x - 0.011, -0.051, 0.022, 0.028, '#fff');
        }
        oval(ctx, i * 0.39, 0.115, 0.115, 0.075, '#ffafac');
        ctx.beginPath();
        ctx.moveTo(0.04, 0.137);
        ctx.quadraticCurveTo(0.04 + i * 0.084, 0.247, 0.04 + i * 0.137, 0.155);
        ctx.stroke();
    }
    oval(ctx, 0.04, 0.095, 0.075, 0.052, kind === 0 ? '#e26f82' : INK);
    // Пара одинаковых бантов цвета гусениц хозяев.
    oval(ctx, -0.55, -0.41, 0.148, 0.106, color, 0.66);
    oval(ctx, -0.302, -0.39, 0.148, 0.106, color, -0.66);
    oval(ctx, -0.43, -0.365, 0.082, 0.08, '#ffdb5b');
    ctx.restore();
}

function cloud(
    ctx: TContext,
    x: number,
    y: number,
    r: number,
    right: boolean,
    show: number,
    kind: number,
    t: number,
    calm: boolean,
) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    if (show > 0) {
        ctx.save();
        ctx.globalAlpha *= show;
        passenger(ctx, kind, t, right, show, calm);
        ctx.restore();
    }
    oval(ctx, 0, 0.117, 1.02, 0.315, '#b3dcff');
    oval(ctx, -0.743, 0.01, 0.368, 0.31, '#def7ff');
    oval(ctx, 0.742, 0.018, 0.396, 0.32, '#d6f1ff');
    oval(ctx, 0, 0.069, 0.978, 0.235, '#fff');
    oval(ctx, -0.55, -0.056, 0.269, 0.216, 'white');
    oval(ctx, 0.524, -0.061, 0.3, 0.2, 'white');
    if (show > 0) {
        ctx.globalAlpha *= show;
        for (let i = -1; i <= 1; i += 2) {
            oval(ctx, i * 0.349, -0.11, 0.161, 0.132, TRIM[kind]);
            oval(ctx, i * 0.349, -0.118, 0.133, 0.105, FUR[kind]);
        }
    }
    ctx.restore();
}

/** Две половинки моста поднимаются из своих облаков и встречаются
 * в небе. Обе зверушки остаются на стороне того, кто их позвал. */
export function paintRainbow(
    ctx: TContext,
    team: TogetherGame,
    now: number,
    w: number,
    h: number,
    calm: boolean,
) {
    const age = now - team.magicAt;
    if (age < 0 || age >= MAGIC_MS) return;
    const t = age / 1000;
    const show = clamp(age / 480) * clamp((MAGIC_MS - age) / 900);
    const open = calm ? 1 : 1 - (1 - clamp(age / 990)) ** 2;
    const emerge = calm ? 1 : clamp((age - 230) / 420) * clamp((MAGIC_MS - age - 150) / 680);
    const low = w > h && h < 590;
    const unit = Math.min(w * 0.121, h * (low ? 0.084 : 0.107), 97);
    const radius = w * (0.5 - PLAYER_X);
    const edge = h * (low ? 0.294 : w > h ? 0.251 : 0.287);
    const top = h * (low ? 0.125 : 0.099);
    const breadth = unit * 0.82;
    ctx.save();
    ctx.globalAlpha *= show;
    ctx.lineCap = 'round';
    ctx.lineWidth = breadth / BANDS.length + 1.6;
    for (let i = 0; i < BANDS.length; i++) {
        const apex = top + ((i + 0.5) * breadth) / BANDS.length - breadth * 0.35;
        const offset = (i - 2.5) * unit * 0.084;
        ctx.strokeStyle = BANDS[i];
        ctx.beginPath();
        for (let dir = -1; dir <= 1; dir += 2) {
            // Отрезок параболы от облачка до текущей вершины дуги.
            const x = dir * (radius - offset);
            const end = 1 - open;
            ctx.moveTo(w / 2 + x, edge);
            ctx.quadraticCurveTo(
                w / 2 + x * (1 + end) * 0.5,
                apex + (edge - apex) * end,
                w / 2 + x * end,
                apex + (edge - apex) * end * end,
            );
        }
        ctx.stroke();
    }
    for (let i = -1; i <= 1; i += 2) {
        const bob = calm ? 0 : Math.sin(t * 2.35 + i) * unit * 0.062;
        const x = w / 2 + radius * i;
        const y = edge + bob;
        team.game.room.place(team.game.room.animals[i === 1 ? 1 : 0], x, y - unit * 0.54, unit);
        cloud(
            ctx,
            x,
            y,
            unit * (calm ? 1 : 0.75 + 0.25 * show),
            i === 1,
            emerge,
            team.company,
            t,
            calm,
        );
        const u = (calm ? 0.43 : t * 0.52) % 1;
        const px = w / 2 + radius * i * (0.18 + 0.44 * u);
        star(
            ctx,
            px,
            top + (edge - top) * (0.18 + 0.44 * u) ** 2 + unit * 0.68,
            unit * 0.173,
            calm ? 0 : t + i,
        );
    }
    const meet = calm ? 1 : clamp((age - 665) / 380);
    if (meet > 0)
        heart(
            ctx,
            w / 2,
            top + unit * 0.07,
            unit * meet * (0.495 + (calm ? 0 : 0.038 * Math.sin(5.1 * t))),
        );
    ctx.restore();
}
