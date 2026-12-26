import { clamp } from '../model/kids-game';
import { REPLY_MS, type Playroom } from '../model/playroom';
import { heart, oval, star } from './drawing';

type TContext = CanvasRenderingContext2D;

export function paintReplies(ctx: TContext, room: Playroom, now: number, calm: boolean) {
    for (const toy of room.visible) {
        const age = now - toy.touched;
        if (age < 0 || age >= REPLY_MS) continue;
        const t = age / REPLY_MS;
        const r = Math.max(26, toy.radius);
        const ratio = calm ? 0.57 : t;
        ctx.save();
        ctx.globalAlpha *= clamp(t * 10) * clamp((1 - t) * 3);
        ctx.translate(toy.x, toy.y);
        if (toy.reply === 0) {
            for (let i = 0; i < 5; i++) {
                const x = Math.cos(i * 3.1) * (r * (0.63 + 0.12 * i) + Math.sin(7 * ratio + i) * 6);
                const y = r * (0.32 - i * 0.33) - ratio * r;
                const d = r * (i % 2 ? 0.175 : 0.237);
                oval(ctx, x, y, d, d, '#e0fffdc9');
                oval(ctx, x, y, d * 0.855, d * 0.855, '#73bcffad');
                oval(ctx, x - d * 0.31, y - d * 0.4, d * 0.36, d * 0.195, 'white', -0.58);
            }
        } else if (toy.reply === 1) {
            for (let i = -1; i <= 1; i++)
                heart(
                    ctx,
                    r * i * 0.791,
                    -r * (0.68 + ratio * 0.863 - Math.abs(i) * 0.433),
                    r * (i ? 0.295 : 0.452),
                );
        } else {
            ctx.lineWidth = 1.65;
            ctx.strokeStyle = '#fff4a8ba';
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.53, r * 0.705, -0.48, 0, Math.PI * 2);
            ctx.stroke();
            ctx.rotate(-0.48);
            for (let i = 0; i < 5; i++) {
                const a = i * Math.PI * 0.4 + ratio * 3.39;
                star(ctx, Math.cos(a) * r * 1.53, Math.sin(a) * r * 0.705, r * 0.223, a);
            }
        }
        ctx.restore();
    }
}
