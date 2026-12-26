import { clamp, dune, FRIEND_X, PLAYER_X, type KidsGame } from '../../model/kids-game';
import type { TogetherGame } from '../../model/together-game';
import { nightcap, slide } from '../bedtime';
import { heart, oval, star, shape } from '../drawing';

type TContext = CanvasRenderingContext2D;
const BLUE = '#172154';
const MINT = {
    trim: '#15ceb8',
    shadow: '#0973a9',
    dark: '#215494',
    gleam: '#94ffec',
    fire: '#68f6fc',
};
const ROSE = {
    trim: '#ff5272',
    shadow: '#d73772',
    dark: '#933880',
    gleam: '#ffc09f',
    fire: '#ffb177',
};

function face(
    ctx: TContext,
    now: number,
    rest: number,
    laugh: boolean,
    tilt: number,
    calm: boolean,
    gaze: number,
) {
    ctx.save();
    // Внутреннее стекло на подвесе. При резком повороте улыбка остаётся сверху.
    ctx.rotate(-tilt * 0.86);
    oval(ctx, 0, 0, 25.3, 25.3, '#c7e7fa');
    oval(ctx, 0, 0, 23.5, 23.5, BLUE);
    oval(ctx, 0, 0, 21.8, 21.8, '#5794d6');
    oval(ctx, 0, -0.65, 20.55, 20.55, '#1c346e');
    oval(ctx, 0, -3.6, 19.5, 16.9, '#245389');
    shape(ctx, 'M-19 -5Q-11 -28 9 -18Q-9 -18 -19 -5', '#99eeff98');
    oval(ctx, 12.5, -13.1, 3.8, 1.22, '#cdffff8b', 0.71);
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        oval(ctx, Math.cos(a) * 24.1, Math.sin(a) * 24.1, 0.68, 0.68, '#7292ba');
    }
    const blink = !calm && now % 4613 > 4432;
    const sleeping = rest > 0.215;
    const yawn = Math.sin(Math.PI * clamp((rest - 0.058) / 0.67));
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#fff9e0';
    ctx.lineCap = 'round';
    for (let sign = -1; sign <= 1; sign += 2) {
        const x = sign * 9 + gaze;
        if (blink || sleeping || laugh) {
            ctx.beginPath();
            ctx.moveTo(x - 3.71, -2.14);
            ctx.quadraticCurveTo(x, sleeping || blink ? 2.5 : -9.91, x + 3.71, -2.14);
            ctx.stroke();
        } else {
            oval(ctx, x, -3.3, 3.46, 5.92, '#a5eaff');
            oval(ctx, x, -4.03, 3.35, 5.19, '#fffada');
            oval(ctx, x + 0.98, -6.5, 1.92, 1.76, '#ffffff');
        }
        oval(ctx, sign * 14.1 + gaze * 0.6, 4.441, 3.6, 1.99, '#ff93ad', -sign * 0.16);
    }
    if (yawn > 0.17) oval(ctx, 0, 6, 3, 1 + 4 * yawn, '#ffdbb0');
    else if (laugh && !rest) {
        shape(ctx, 'M-5 5Q0 6 5 5Q5 16 0 15Q-5 16-5 5', '#101840', '#fff2c4', 1.31);
        oval(ctx, 0, 11.3, 3.4, 2.38, '#ff899e');
    } else {
        ctx.beginPath();
        ctx.moveTo(-4.3, 5.1);
        ctx.quadraticCurveTo(0, sleeping ? 8.6 : 12.5, 4.3, 5.1);
        ctx.stroke();
    }
    ctx.restore();
}

function booster(
    ctx: TContext,
    right: boolean,
    t: number,
    push: number,
    sleep: number,
    calm: boolean,
) {
    const paint = right ? ROSE : MINT;
    const power = (1 - sleep) * (0.76 + push * 0.58 + (calm ? 0 : Math.sin(t * 0.014) * 0.071));
    if (power > 0) {
        ctx.save();
        ctx.translate(0, 39.3);
        ctx.scale(1, power);
        oval(ctx, 0, 6, 18, 18, '#fcaf6933');
        shape(ctx, 'M-12 0C-13 12 -5 19 0 25C3 20 15 13 12 0', paint.fire);
        shape(ctx, 'M-8 0Q-9 13 0 19Q8 10 8 0', '#ffda64');
        shape(ctx, 'M-5 0Q-6 7 0 13Q7 7 5 0', '#fffde0');
        if (!calm && push > 0.1) {
            for (let i = -1; i <= 1; i++) {
                const f = (t * 0.003 + (i + 1) * 0.31) % 1;
                oval(
                    ctx,
                    i * (8 + f * 10),
                    18 + f * 19,
                    3.67 * (1 - f),
                    4.1 * (1 - f),
                    '#fffac0c4',
                );
            }
        }
        ctx.restore();
    }
    shape(ctx, 'M-13 23L-17 39Q-3 45 17 39L13 23Z', '#557db1', BLUE, 2.7);
    shape(ctx, 'M-11 30L-14 38L-7 39L-6 30', '#b8e4fe');
    shape(ctx, 'M0 30L0 40L8 39L7 30', '#345a97');
}

function ship(
    ctx: TContext,
    right: boolean,
    t: number,
    push: number,
    fin: number,
    rest: number,
    calm: boolean,
) {
    const paint = right ? ROSE : MINT;
    booster(ctx, right, t, push, rest, calm);
    for (let sign = -1; sign <= 1; sign += 2) {
        ctx.save();
        ctx.scale(sign, 1);
        ctx.translate(18, 8);
        ctx.rotate(sign === -1 ? -fin : 0.19 * push);
        shape(ctx, 'M-9 -6Q24 -2 23 30Q23 37 18 34Q7 23 -6 21Z', paint.shadow, BLUE, 2.8);
        shape(ctx, 'M-7 -4Q17 -4 21 24Q7 12 -6 12Z', paint.trim);
        shape(ctx, 'M3 -1Q14 1 17 12Q11 7 6 8', paint.gleam);
        ctx.restore();
    }
    shape(
        ctx,
        'M0 -56C-11 -52 -42 -20 -24 28Q-23 36 0 36Q23 36 24 28C42 -20 11 -52 0 -56Z',
        '#bfd8f1',
        BLUE,
        3.5,
    );
    shape(ctx, 'M0 -55C-17 -41 -36 -16 -22 22Q1 32 19 20Q31 -18 0 -55Z', '#fff5dc');
    shape(ctx, 'M-22 5Q-26 -34 0 -54Q-7 -37 -11 -4Z', '#fff');
    shape(ctx, 'M-24 22Q0 31 24 22L22 30Q3 39 -22 30Z', paint.trim);
    shape(ctx, 'M13 25L24 22L22 30L12 33Z', paint.shadow);
    shape(ctx, 'M-24 -28Q-13 -50 0 -56Q13 -50 24 -28Q0 -32 -24 -28Z', paint.shadow, BLUE, 2.1);
    shape(ctx, 'M-22 -30Q-12 -49 0 -55Q7 -50 13 -33Q0 -35 -22 -30Z', paint.trim);
    shape(ctx, 'M-17 -34Q-10 -48 -2 -51Q-9 -41 -9 -36Z', paint.gleam);
    oval(ctx, -10.9, -39.2, 3.81, 1.26, '#ffffffd6', -0.78);
    star(ctx, 1, -39, 5.46, 0.093);
}

export function paintRockets(
    ctx: TContext,
    game: KidsGame,
    team: TogetherGame | undefined,
    now: number,
    w: number,
    h: number,
    size: number,
    sleep: number,
    calm: boolean,
) {
    const travel = calm ? (sleep < 0.295 ? 0 : 1) : slide((sleep - 0.04) / 0.5);
    const rest = slide((sleep - 0.345) / 0.655);
    const awake = 1 - slide(sleep / 0.31);
    for (let side = 0; side < 2; side++) {
        const right = side === 1,
            sign = right ? -1 : 1;
        const pilot = team?.players[side];
        const anchor = right ? FRIEND_X : PLAYER_X;
        const x = anchor * w + (w * 0.5 - sign * size * 0.397 - anchor * w) * travel;
        const y = h * (dune(x / w) + (dune(0.5) - dune(x / w)) * travel * travel);
        const toy = game.room.pilots[side];
        const touch = now - toy.touched;
        const age = now - (pilot?.firedAt ?? (right ? -Infinity : game.lastShot));
        const caught = now - (pilot?.caughtAt ?? -Infinity);
        const gotStar = now - (pilot?.starAt ?? -Infinity);
        const hit = now - game.lastImpact;
        const friend = right && !team;
        const motion = calm ? 0 : awake;
        const jump =
            motion *
            (friend
                ? game.friendMotion(now, 'hop') * 0.66
                : Math.sin(Math.PI * clamp(caught / 700)) * 0.13);
        const peek = friend ? motion * game.friendMotion(now, 'peek') * 0.322 : 0;
        const smooth = slide((age - 404) / 690);
        const push = motion * (1 - clamp(age / 480)) ** 2;
        const angle = pilot?.angle ?? game.angle;
        const aim = Math.atan2(Math.cos(angle), -Math.sin(angle));
        const idle = 0.246 + motion * Math.sin(now / 1490 + side) * 0.063;
        const bob = motion * Math.sin(now / 712 + side * 2) * 0.025;
        const nod =
            motion * Math.sin(Math.PI * clamp(touch / 880)) * (toy.reply === 1 ? -0.15 : 0.18);
        const tilt =
            ((friend ? idle : aim + (idle - aim) * smooth) + nod + 0.068 * push) * (1 - travel) +
            0.089 * travel;
        const waving = friend && (hit < 1320 ? game.reaction === 'wave' : now % 7800 < 1600);
        const fin = waving
            ? motion * (1.46 + Math.sin(now * 0.009) * 0.4)
            : motion * (0.17 + Math.sin(now / 601 + side) * 0.14);
        const laugh =
            !sleep &&
            (touch < 1060 ||
                (friend && hit < 890) ||
                caught < 650 ||
                gotStar < 970 ||
                now - (team?.pairedAt ?? -Infinity) < 1150);
        const cy = y + size * (-0.58 + rest * 0.139 + bob - jump + peek + push * 0.049);
        ctx.save();
        if (calm) ctx.globalAlpha = slide(Math.abs(sleep - 0.295) / 0.18);
        ctx.translate(x, y);
        ctx.scale(size * sign, size);
        oval(ctx, 0, 0.016, 0.448 - jump * 0.2, 0.082, '#3631844d');
        oval(ctx, 0, 0.016, 0.335 - jump * 0.22, 0.051, '#493a9568');
        ctx.translate(-push * 0.055, (cy - y) / size);
        ctx.save();
        ctx.rotate(tilt);
        ctx.scale(0.01, 0.01);
        ship(ctx, right, now, push, fin, rest, calm);
        face(
            ctx,
            now + side * 1109,
            rest,
            laugh,
            tilt,
            calm,
            (1 - rest) * (age < 645 ? Math.cos(angle) * 1.6 : 1.04),
        );
        ctx.restore();
        if (travel > 0) {
            ctx.save();
            ctx.translate(0.076, 0.23);
            ctx.scale(1.158, 1.158);
            nightcap(ctx, right, slide((sleep - 0.483) / 0.21));
            ctx.restore();
            const puff = Math.sin(Math.PI * clamp((rest - 0.58) / 0.42));
            if (puff > 0.002) {
                oval(ctx, 0.17, -0.048 - 0.28 * puff, 0.097 * puff, 0.102 * puff, '#bdeeffb9');
                oval(ctx, 0.14, -0.071 - 0.28 * puff, 0.03 * puff, 0.016 * puff, '#fff');
            }
        }
        if (!sleep && gotStar < 2450) {
            ctx.globalAlpha = clamp(gotStar / 180) * clamp((2450 - gotStar) / 610);
            star(ctx, -0.399, -0.403, 0.147, -0.22);
        }
        if (friend && game.reaction === 'hop' && hit < 1760) {
            ctx.globalAlpha = clamp((1760 - hit) / 594) * awake;
            heart(ctx, 0, -0.726 - (calm ? 0 : hit * 0.00026), 0.16);
        }
        ctx.restore();
        game.room.place(toy, x, cy, size * 0.49);
    }
}
