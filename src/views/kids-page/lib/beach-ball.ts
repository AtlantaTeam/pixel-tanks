import type { Playroom } from '../model/playroom';
import { clamp } from '../model/kids-game';
import {
    ballX,
    ballY,
    CATCH_MS,
    guiding,
    TOSS_MS,
    type TogetherGame,
    type TPlaymate,
} from '../model/together-game';
import { oval, star, heart, smile } from './drawing';

type TContext = CanvasRenderingContext2D;
const INK = '#203054';
const COLORS = ['#ff616c', '#ffda46', '#46cdeb', '#fff9ec', '#fe8f3c', '#64da90'];

export function beachBall(
    ctx: TContext,
    x: number,
    y: number,
    r: number,
    turn: number,
    squash: number,
) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r * (1 + squash), r * (1 - squash));
    ctx.rotate(turn);
    oval(ctx, 0, 0, 1.075, 1.075, '#304b74');
    oval(ctx, 0, 0, 1.025, 1.025, 'white');
    ctx.save();
    // Изогнутые швы сходятся в клапане мяча.
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(-0.17, -0.28);
    for (const color of COLORS) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(0.32, -0.87, 0, -1.69);
        ctx.lineTo(1.47, -1.14);
        ctx.lineTo(1.464, -0.845);
        ctx.quadraticCurveTo(0.913, -0.158, 0, 0);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 0.024;
        ctx.strokeStyle = '#fff9dc';
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
    }
    oval(ctx, 0, 0, 0.224, 0.19, '#fffada');
    oval(ctx, 0, 0, 0.101, 0.082, '#f3ab53');
    ctx.restore();
    // Блик остаётся сверху, пока поворачивается рисунок.
    ctx.rotate(-turn);
    const shade = ctx.createRadialGradient(-0.31, -0.42, 0.09, 0, 0, 1.03);
    shade.addColorStop(0, '#fffade6b');
    shade.addColorStop(0.57, '#fffade00');
    shade.addColorStop(1, '#44156c40');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    oval(ctx, -0.4, -0.578, 0.279, 0.105, '#ffffffcd', -0.55);
    oval(ctx, -0.665, -0.333, 0.074, 0.077, '#ffffffc0');
    ctx.restore();
}

function glove(ctx: TContext, x: number, y: number, r: number, right: boolean, stretch: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(right ? -r : r, r);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.079;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.56, 1.67);
    ctx.bezierCurveTo(-0.17, 1.49, -0.69, 1.24, -0.26, 0.98);
    ctx.stroke();
    ctx.fillStyle = right ? '#ff6287' : '#4ad6a1';
    ctx.beginPath();
    ctx.roundRect(-0.67, 0.82, 0.86, 0.46, 0.115);
    ctx.fill();
    ctx.stroke();
    ctx.scale(1, stretch);
    ctx.beginPath();
    ctx.moveTo(-0.55, 0.98);
    ctx.bezierCurveTo(-0.76, 0.83, -1.14, 0.28, -1.04, -0.11);
    ctx.quadraticCurveTo(-0.99, -0.304, -0.833, -0.113);
    ctx.bezierCurveTo(-0.75, 0.228, -0.415, 0.43, 0.01, 0.404);
    ctx.bezierCurveTo(0.33, 0.384, 0.57, 0.239, 0.772, -0.063);
    ctx.quadraticCurveTo(0.997, -0.215, 1.002, 0.01);
    ctx.quadraticCurveTo(1.035, 0.371, 0.762, 0.536);
    ctx.quadraticCurveTo(0.975, 0.824, 0.526, 0.862);
    ctx.quadraticCurveTo(0.491, 1.111, -0.55, 0.98);
    ctx.fillStyle = '#fffbec';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

export function paintBall(
    ctx: TContext,
    team: TogetherGame,
    now: number,
    w: number,
    h: number,
    size: number,
    calm: boolean,
) {
    const ball = team.position(now, w, h, calm);
    if (!ball || team.sender === undefined) return;
    team.game.room.place(team.game.room.ball, ball.x, ball.y, size * 0.239);
    const elapsed = now - team.sentAt;
    const remaining = TOSS_MS - elapsed;
    const target = team.players[1 - team.sender];
    const arrive = clamp(-remaining / CATCH_MS);
    const catchPulse = calm ? 0 : Math.sin(arrive * Math.PI);
    const r = size * 0.224;
    const side = team.sideCatch(w, h);
    const x = ballX(target, w, size, side),
        y = ballY(target, h, size, team.game.rockets && !side);
    const mitt = Math.max(
        clamp(1 - remaining / 425),
        team.returning ? clamp((now - target.gloveAt) / 175) : 0,
    );
    const turn = (team.sender === 0 ? ball.progress : 1 - ball.progress) * 4.8;
    const hover = calm
        ? 0
        : clamp((-remaining - CATCH_MS) / 300) * Math.sin(now / 530) * size * 0.038;
    ctx.save();
    const thrower = team.players[team.sender];
    if (thrower.caughtAt !== -Infinity && elapsed < 275 && !calm) {
        ctx.save();
        ctx.globalAlpha *= 1 - clamp(elapsed / 275);
        glove(
            ctx,
            ballX(thrower, w, size, side),
            ballY(thrower, h, size, team.game.rockets && !side) +
                r * (0.65 + (0.54 * elapsed) / 275),
            r,
            thrower.side === 1,
            1,
        );
        ctx.restore();
    }
    if (mitt > 0) {
        ctx.save();
        ctx.globalAlpha *= mitt;
        glove(ctx, x, y + r * (0.65 + catchPulse * 0.19), r, target.side === 1, 1);
        ctx.restore();
    }
    if (!calm && ball.progress < 1) {
        const direction = team.sender === 0 ? 1 : -1;
        for (let j = 1; j <= 4; j++) {
            const l = j * r * 0.595;
            oval(
                ctx,
                ball.x - l * direction,
                ball.y + (1 - 2 * ball.progress) * l * 0.65,
                r * (5 - j) * 0.05,
                r * (5 - j) * 0.05,
                '#fffce4ac',
            );
        }
    }
    const lift = calm ? 1 : clamp(elapsed / 240);
    const departure = team.players[team.sender].caughtAt === -Infinity ? lift : 1;
    beachBall(
        ctx,
        ball.x,
        ball.y + r * (0.22 * catchPulse + 1.75 * (1 - departure)) + hover,
        r * (0.68 + 0.32 * departure),
        calm ? 0 : turn,
        0.103 * catchPulse,
    );
    if (arrive > 0 && arrive < 1) {
        ctx.globalAlpha *= Math.sin(Math.PI * arrive);
        for (let i = -1; i <= 1; i += 2)
            heart(ctx, x + i * r * 1.35, y - r * (0.95 + (calm ? 0 : 0.41 * arrive)), r * 0.39);
    }
    ctx.restore();
}

export function paintGuide(
    ctx: TContext,
    p: TPlaymate,
    now: number,
    w: number,
    h: number,
    size: number,
    calm: boolean,
    room: Playroom,
) {
    if (!guiding(p, now)) return;
    const r = size * 0.229;
    const x = p.lightX * w,
        y = p.lightY * h;
    room.place(room.lights[p.side], x, y, r);
    const age = now - p.lightAt;
    ctx.save();
    ctx.globalAlpha *= clamp(age / 280);
    ctx.translate(x, y);
    ctx.scale(r, r);
    // Вместо вспышки тёплый круг, который ползёт вслед за пальцем.
    oval(ctx, 0, 0, 2.17, 2.17, '#ffe18130');
    oval(ctx, 0, 0, 1.73, 1.73, '#ffed932e');
    oval(ctx, 0, 0, 1.24, 1.24, '#fff09157');
    const flap = calm ? 0 : Math.sin(age / 86) * 0.22;
    for (let i = -1; i <= 1; i += 2) {
        oval(ctx, 0.8 * i, -0.41, 0.355, 0.564, '#fffbe9e6', i * (0.89 + flap));
        oval(ctx, 0.8 * i, 0.075, 0.335, 0.426, '#dbfffbce', i * (1.71 + flap));
        ctx.lineWidth = 0.081;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(0.22 * i, -0.46);
        ctx.lineTo(0.41 * i, -0.91);
        ctx.stroke();
        oval(ctx, 0.41 * i, -0.91, 0.121, 0.121, INK);
    }
    oval(ctx, 0, 0, 0.748, 0.764, '#c7811f');
    oval(ctx, 0, -0.071, 0.668, 0.665, '#ffec70');
    smile(ctx, 0, -0.104, 0.741);
    oval(ctx, -0.335, -0.46, 0.1, 0.132, '#fff', 0.87);
    star(ctx, -1.31, -0.85, 0.238, 0);
    star(ctx, 1.02, 1.21, 0.165, 0.36);
    ctx.restore();
}
