import { clamp } from '../model/kids-game';
import { BOARD_MS, HATCH_MS, GIFT_MS, RETURN_MS, type Playroom } from '../model/playroom';
import { slide } from './bedtime';
import { oval, star } from './drawing';
import { gift, nest, ride } from './guests';
import { magicFade, paintWonder } from './wonders';

type TContext = CanvasRenderingContext2D;

export function paintStory(
    ctx: TContext,
    room: Playroom,
    now: number,
    w: number,
    h: number,
    calm: boolean,
    space: boolean,
) {
    const age = now - room.storyAt;
    const time = calm ? 0 : now / 1000;
    const phase = room.sky * Math.PI;
    const kind = room.journey;
    const r = Math.min(w * 0.101, h * 0.062, 68);
    const y = h * 0.864;
    const fade = magicFade(room, now);
    if (fade < 1) paintWonder(ctx, room, now, w, h, calm);
    if (fade <= 0) return;
    const open = slide((age - HATCH_MS) / 537);
    const boarding = slide((age - BOARD_MS) / 798);
    const out = slide((age - BOARD_MS - 662) / (RETURN_MS - BOARD_MS - 662));
    const returning = slide((age - RETURN_MS) / (GIFT_MS - RETURN_MS));
    const arrived = slide((age - GIFT_MS) / 703);
    const travel = out + returning;
    const move = calm ? 0 : Math.sin(travel * Math.PI);
    const dx = Math.min(w * 0.184, 2.88 * r);
    const x = w * 0.5 + move * dx - r * 0.877 * arrived;
    const bounce = calm ? 0 : Math.sin(time * 2.7 + phase) * 0.054;
    const top = y + (bounce - 0.7 * Math.abs(move)) * r;
    const selected = calm ? 0 : Math.sin(Math.PI * clamp((now - room.toy.touched) / 780));
    ctx.save();
    ctx.globalAlpha *= fade;
    oval(
        ctx,
        w / 2,
        y + r * 0.89,
        r * (1.121 + arrived),
        r * 0.18,
        space ? '#313c8966' : '#90472248',
    );
    if (boarding < 1) {
        // До первого касания виден сразу один из трёх закрытых домиков.
        const tilt = calm || age < 0 ? 0 : (1 - open) * Math.sin(age * 0.019) * 0.128;
        ctx.save();
        ctx.translate(x, top + (calm ? 0 : boarding * r * 1.012));
        ctx.rotate(tilt);
        ctx.globalAlpha *= 1 - boarding;
        ctx.scale(r * (1 + selected * 0.063), r * (1 - selected * 0.08));
        nest(ctx, kind, open, time, calm);
        ctx.restore();
        if (open === 0) {
            star(ctx, x - 1.05 * r, top - r * (0.808 + bounce), 0.192 * r, -0.17);
            star(ctx, x + 1.12 * r, top - r * (0.41 - bounce), 0.134 * r, 0.16);
        }
    }
    if (boarding > 0) {
        ctx.save();
        const scale = r * (0.833 - 0.25 * arrived);
        const px = x,
            py = top - (0.151 + selected * 0.106) * r + (calm ? 0 : 1 - boarding) * r;
        ctx.globalAlpha *= boarding;
        if (!calm && travel > 0 && travel < 2) {
            for (let i = 0; i < 6; i++) {
                const f = Math.max(0, travel - 0.056 * i);
                const trail = Math.sin(f * Math.PI);
                const d = r * (6 - i) * 0.023 * Math.abs(move);
                if (d > 0.25)
                    star(ctx, w / 2 + trail * dx, top + (0.53 + i * 0.118) * r, d, time + i);
            }
        }
        ctx.translate(px, py);
        ctx.rotate(move * (kind === 'chick' ? 0.684 : 0.167));
        ctx.scale(scale, scale);
        ride(ctx, kind, time, calm);
        ctx.restore();
    }
    room.place(room.toy, x, top - r * 0.13, r);
    if (arrived > 0) {
        const fx = w / 2 + arrived * r * 0.81;
        const fy = y - bounce * r;
        ctx.save();
        ctx.globalAlpha *= arrived;
        ctx.translate(fx, fy);
        const d = r * 0.815 * (calm ? 1 : arrived);
        ctx.scale(d, d);
        gift(ctx, kind, time);
        ctx.restore();
        room.place(room.reward, fx, fy, d);
    }
    ctx.restore();
}
