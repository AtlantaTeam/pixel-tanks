import { dune, type KidsGame } from '../../model/kids-game';
import { MAGIC_MS, type TogetherGame } from '../../model/together-game';
import { REPLY_MS, type Playroom, Toy } from '../../model/playroom';
import { slide } from '../bedtime';
import { oval, smile, star, shape } from '../drawing';
import { moonDust, paintMoon } from './moon';
import { paintGalaxy, paintPlanet } from './planets';
import { paintWhale, whaleConstellation } from './whale';
import { paintRockets } from './rockets';

type TContext = CanvasRenderingContext2D;

function comet(ctx: TContext, x: number, y: number, size: number, time: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.rotate(-0.406);
    shape(
        ctx,
        'M0 -0.78Q-2 -0.6 -6.6 -0.54Q-5 -0.19 -2.2 0L-5.3 0.16Q-2.6 0.83 0 0.77',
        '#ff94ba90',
    );
    shape(
        ctx,
        'M0 -0.49Q-3 -0.35 -4.7 -0.38Q-3.8 -0.09 -1.7 0.06L-3.8 0.21Q-2.4 0.47 0 0.46',
        '#ffe986',
    );
    for (let i = 0; i < 5; i++) {
        const u = (time * 0.52 + i * 0.2) % 1;
        const r = (1 - u) * 0.128;
        oval(ctx, -1 - u * 5, Math.sin(i * 129) * 0.966, r, r, '#fffce7');
    }
    star(ctx, 0, 0, 1.05, 0.776);
    smile(ctx, 0.068, -0.071, 0.772);
    ctx.restore();
}

function planetFace(ctx: TContext, toy: Toy, now: number, blue: boolean) {
    const age = now - toy.touched;
    if (age >= REPLY_MS * 1.85) return;
    ctx.save();
    ctx.globalAlpha *= slide(age / 230) * slide((REPLY_MS * 1.85 - age) / 460);
    ctx.translate(toy.x, toy.y);
    ctx.scale(toy.radius, toy.radius);
    oval(ctx, 0, -0.022, 0.767, 0.478, blue ? '#cefaffbd' : '#ffe6aedf');
    smile(ctx, 0, -0.155, 0.911);
    for (let sign = -1; sign <= 1; sign += 2)
        oval(ctx, sign * 0.536, 0.096, 0.147, 0.084, '#ff839c');
    ctx.restore();
}

export class SpaceScene {
    private readonly saturn = new Toy('stars', 'planetSmile');
    private readonly earth = new Toy('bee', 'planetSmile');
    private readonly whale = new Toy('fish', 'whaleFountain');
    private readonly comet = new Toy('stars', 'comet');
    private readonly stones = [new Toy('jelly', 'crystalChime'), new Toy('jelly', 'crystalChime')];
    private created = Date.now();

    wake(now: number) {
        this.created = now;
        this.saturn.touched = this.earth.touched = -Infinity;
        this.whale.clear();
        this.comet.clear();
        for (const stone of this.stones) stone.clear();
    }

    prepare(ground: TContext, sky: TContext, w: number, h: number, room: Playroom) {
        const margin = Math.min(w * 0.228, h * 0.263);
        const unit = Math.min(w, h);
        paintGalaxy(sky, w, h, room.variant, room.sky);
        this.saturn.x = room.variant % 2 ? margin : w - margin;
        this.saturn.y = Math.min(h * 0.178, unit * 0.331);
        this.saturn.radius = unit * (w > h ? 0.119 : 0.105);
        this.earth.x = room.variant % 2 ? w - margin * 0.791 : margin * 0.791;
        this.earth.y = Math.min(h * 0.209, unit * 0.422);
        this.earth.radius = unit * 0.082;
        if (w > h && h < 580) {
            this.saturn.y = this.saturn.x < w / 2 ? 0.267 * h : 0.186 * h;
            this.earth.y = this.earth.x < w / 2 ? 0.245 * h : 0.189 * h;
        }
        paintPlanet(sky, this.saturn.x, this.saturn.y, this.saturn.radius, false);
        paintPlanet(sky, this.earth.x, this.earth.y, this.earth.radius, true);
        paintMoon(ground, w, h, room.variant);
    }

    sky(
        ctx: TContext,
        game: KidsGame,
        team: TogetherGame | undefined,
        now: number,
        w: number,
        h: number,
        sleep: number,
        calm: boolean,
    ) {
        const room = game.room;
        const unit = Math.min(w, h);
        const time = calm ? 0 : (Math.min(game.deadline, now) - this.created) / 1000;
        const age = now - (team?.magicAt ?? -Infinity);
        const rainbow = slide(age / 500) * slide((MAGIC_MS - age) / 740);
        const awake = 1 - slide(sleep / 0.4);
        for (let i = 0; i < 18; i++) {
            const x = w * ((0.411 + i * 0.71 + room.sky * 0.27) % 1);
            const y = h * (0.024 + ((i * 0.1019 + room.sky) % 0.46));
            const size =
                (0.49 + 0.38 * Math.sin(time * 1.82 + i * 13)) * unit * (i % 3 ? 0.0097 : 0.014);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(size, size);
            shape(
                ctx,
                'M0 -1.42Q.09 -.13 1 0Q.09 .13 0 1.42Q-.09 .13 -1 0Q-.09 -.13 0 -1.42',
                i % 3 ? '#e7eaff' : '#fff4c9',
            );
            ctx.restore();
        }
        if (rainbow > 0) {
            ctx.fillStyle = '#16124e';
            ctx.globalAlpha = rainbow * 0.557;
            ctx.fillRect(0, 0, w, h * 0.72);
            ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.globalAlpha = awake * (1 - rainbow);
        if (rainbow < 0.5) {
            room.place(this.saturn, this.saturn.x, this.saturn.y, this.saturn.radius);
            room.place(this.earth, this.earth.x, this.earth.y, this.earth.radius);
        }
        planetFace(ctx, this.saturn, now, false);
        planetFace(ctx, this.earth, now, true);
        const travel = (time / 24 + 0.466 + room.sky * 0.099) % 1;
        const x = w * (travel * 1.47 - 0.19);
        const y = Math.max(
            unit * 0.053 + (54 - unit * 0.006) * slide((228 - x) / 115),
            h * (0.174 - 0.155 * travel),
        );
        if (rainbow < 0.5) room.place(this.comet, x, y, unit * 0.04);
        comet(ctx, x, y, unit * 0.042, time);
        const dir = room.sky > 0.5 ? 1 : -1;
        const t = (time / 34 + 0.5 + (room.sky - 0.5) * 0.141) % 1;
        const wx = w * (0.5 + dir * (t - 0.5) * 1.6);
        const wy = h * ((w > h ? 0.261 : 0.329) + 0.029 * Math.sin(time * 0.497 + room.sky * 4));
        const radius = unit * (w > h ? 0.112 : 0.144);
        if (game.started && rainbow < 0.98 && awake > 0) {
            room.place(this.whale, wx, wy, radius);
            paintWhale(ctx, this.whale, time + 1.63, now, dir, calm, sleep);
        }
        ctx.restore();
    }

    surface(
        ctx: TContext,
        game: KidsGame,
        now: number,
        w: number,
        h: number,
        size: number,
        reduced: boolean,
    ) {
        moonDust(ctx, game.shots, now, w, h, size, reduced);
        for (let i = 0; i < 2; i++) {
            const x = i ? 0.941 : 0.059;
            const r = Math.min(w, h) * 0.054;
            const y = Math.max(0.705, dune(x) + 0.054) * h - r * 0.88;
            game.room.place(this.stones[i], x * w, y, r);
        }
    }

    rockets = paintRockets;
    bedtime = whaleConstellation;
}
