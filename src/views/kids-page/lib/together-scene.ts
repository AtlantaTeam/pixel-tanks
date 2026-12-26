import type { TTankSkinImages } from '@/entities/tank-skins';
import { clamp, dune, HEAL_MS, pairSize, type TKidShot } from '../model/kids-game';
import { type TPlaymate, type TogetherGame } from '../model/together-game';
import type { SpaceScene } from './space/space-scene';
import { paintBody } from './friends';
import { heart, oval, star } from './drawing';
import { butterfly, flower, paintShot, paintTap } from './surprises';
import { paintRainbow } from './rainbow';
import { paintSharedFlower, paintWater, paintGarden } from './shared-flower';
import { blanket, nightcap, pillow, slide } from './bedtime';
import { paintBall, paintGuide } from './beach-ball';

type TContext = CanvasRenderingContext2D;

function paintMate(
    ctx: TContext,
    images: TTankSkinImages,
    player: TPlaymate,
    now: number,
    w: number,
    h: number,
    size: number,
    sleep: number,
    reduced: boolean,
    linked: number,
) {
    const right = player.side === 1;
    const sign = right ? -1 : 1;
    // При ограничении движения мягко меняем две неподвижные позы.
    const travel = reduced ? (sleep < 0.295 ? 0 : 1) : slide((sleep - 0.04) / 0.5);
    const rest = slide((sleep - 0.345) / 0.655);
    const to = w / 2 - sign * size * 0.506;
    const x = player.anchor * w + (to - player.anchor * w) * travel;
    const surface = dune(x / w);
    const y = h * (surface + (dune(0.5) - surface) * travel * travel);
    const fired = now - player.firedAt;
    const caught = now - player.caughtAt;
    const glad = now - player.starAt;
    const recoil = reduced ? 0 : clamp(1 - fired / 235) ** 2 * (1 - travel);
    const bounce = reduced ? 0 : Math.sin(Math.PI * clamp(caught / 700)) * 0.107 * (1 - travel);
    const relax = reduced ? 0 : slide((fired - 490) / 585);
    const tilt = player.angle * (1 - travel) * (1 - relax) - 0.21 * (travel + (1 - travel) * relax);
    ctx.save();
    if (reduced) ctx.globalAlpha = slide(Math.abs(sleep - 0.295) / 0.18);
    ctx.translate(x, y);
    ctx.scale(size * sign, size);
    oval(ctx, 0, 0.012, 0.57 - bounce, 0.063, '#78462251');
    ctx.translate(-0.044 * recoil, -bounce);
    paintBody(ctx, images, recoil, tilt, rest, caught < 610 || glad < 970 || linked < 1200);
    nightcap(ctx, right, slide((sleep - 0.483) / 0.21));
    if (rest > 0.6) {
        const puff = Math.sin(Math.PI * clamp((rest - 0.6) / 0.4));
        oval(ctx, 0.107, -0.428 - 0.16 * puff, 0.076 * puff, 0.081 * puff, '#e5faffce');
        oval(ctx, 0.122, -0.445 - 0.16 * puff, 0.019 * puff, 0.018 * puff, 'white');
    }
    ctx.restore();
    if (sleep > 0 || glad >= 2540) return;
    ctx.save();
    ctx.globalAlpha = clamp(glad / 220) * clamp((2540 - glad) / 700);
    // Пойманный светлячок превращается в звёздочку на башне.
    const d = size * 0.16;
    star(
        ctx,
        x - sign * size * 0.29,
        y - size * (0.695 + bounce),
        d,
        reduced ? 0 : Math.sin(now / 208) * 0.23,
    );
    ctx.restore();
}

function paintSideFlowers(
    ctx: TContext,
    now: number,
    w: number,
    h: number,
    size: number,
    team: TogetherGame,
    awake: number,
    reduced: boolean,
) {
    for (let side = 0; side < 2; side++) {
        const flip = side === 1;
        const x = flip ? 0.944 : 0.056;
        const sway = reduced ? 0 : 0.074 * Math.sin(now / 530 + side) * awake;
        team.game.room.place(team.game.room.flowers[side * 2], w * x, dune(x) * h, size * 0.143);
        team.game.room.place(
            team.game.room.flowers[side * 2 + 1],
            w * (flip ? 0.892 : 0.108),
            dune(x) * h + size * 0.126,
            size * 0.092,
        );
        flower(ctx, x * w, dune(x) * h + size * 0.219, size * 0.139, flip ? 0 : 1, sway);
        flower(
            ctx,
            w * (flip ? 0.892 : 0.108),
            dune(x) * h + size * 0.285,
            size * 0.087,
            flip ? 2 : 3,
            -sway,
        );
    }
}

export function paintTogether(
    ctx: TContext,
    team: TogetherGame,
    shots: readonly TKidShot[],
    left: TTankSkinImages | undefined,
    right: TTankSkinImages | undefined,
    now: number,
    w: number,
    h: number,
    sleep: number,
    reduced: boolean,
    space?: SpaceScene,
) {
    const size = pairSize(w, h);
    const awake = 1 - slide(sleep / 0.31);
    const age = now - team.pairedAt;
    if (awake > 0) {
        ctx.save();
        ctx.globalAlpha = awake;
        if (!space && !reduced && team.sender === undefined)
            butterfly(ctx, now / 1000, w, h, size * 0.131, team.game);
        paintRainbow(ctx, team, now, w, h, reduced);
        paintGarden(ctx, team, now, w, h, size, reduced);
        ctx.restore();
        for (const s of shots) {
            const elapsed = now - s.start - s.duration;
            if (elapsed > HEAL_MS || s.start === -Infinity) continue;
            if (elapsed < 0) continue;
            const sizeFactor = w > h ? 0.76 : 0.69;
            const y = s.toY * h;
            if (!space && y >= dune(s.toX) * h && elapsed < 3450) {
                const k = clamp((3450 - elapsed) / 1400) * clamp(elapsed / 240);
                oval(ctx, s.toX * w, y, size * 0.201 * k, size * 0.079 * k, '#ad613a81');
            }
            if (elapsed < 1650)
                paintShot(
                    ctx,
                    s,
                    now,
                    w,
                    h,
                    size * sizeFactor,
                    reduced,
                    awake * clamp((1650 - elapsed) / 625),
                    team.game,
                );
        }
        ctx.save();
        ctx.globalAlpha = awake;
        paintSharedFlower(ctx, team, now, w, h, size, reduced);
        ctx.restore();
    }
    if (!space) paintSideFlowers(ctx, now, w, h, size, team, awake, reduced);
    pillow(ctx, w, h, size, sleep);
    if (space) space.rockets(ctx, team.game, team, now, w, h, size, sleep, reduced);
    else if (left && right) {
        for (const p of team.players)
            team.game.room.place(
                team.game.room.pilots[p.side],
                p.anchor * w,
                dune(p.anchor) * h - size * 0.251,
                size * 0.412,
            );
        paintMate(ctx, left, team.players[0], now, w, h, size, sleep, reduced, age);
        paintMate(ctx, right, team.players[1], now, w, h, size, sleep, reduced, age);
    }
    blanket(ctx, w, h, size, sleep);
    if (awake > 0) {
        ctx.save();
        ctx.globalAlpha = awake;
        paintBall(ctx, team, now, w, h, size, reduced);
        for (const s of shots) {
            if (now - s.start > HEAL_MS) continue;
            if (now < s.start + s.duration)
                paintShot(ctx, s, now, w, h, size, reduced, awake, team.game);
            else paintWater(ctx, s, now, w, h, size, reduced);
            if (!sleep) paintTap(ctx, s, now, w, h, size, reduced);
        }
        if (!ctx.canvas.hasAttribute('data-holding'))
            for (const p of team.players)
                paintGuide(ctx, p, now, w, h, size, reduced, team.game.room);
        ctx.restore();
    }
    if (!sleep && age >= 0 && age < 970) {
        ctx.save();
        ctx.globalAlpha = Math.sin((Math.PI * age) / 980);
        for (const player of team.players) {
            heart(
                ctx,
                w * player.anchor,
                dune(player.anchor) * h -
                    size * ((space ? 1.17 : 0.7) + (reduced ? 0 : age * 0.00085)),
                size * 0.135,
            );
        }
        ctx.restore();
    }
}
