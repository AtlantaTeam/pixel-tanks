import { createSeededRandom } from '@/shared/lib/random';
import { surface, halo } from '../../pixel-art';
import type { TStage } from '../t-world-art';
import { clamp, noiseMap, ellipse, sparkle } from '../illustration';
import { planet } from './planets';

type TContext = CanvasRenderingContext2D;

function nebula(ctx: TContext, stage: TStage) {
    const { width: w, height: h, zone, seed, sky } = stage;
    const random = createSeededRandom(seed + '::deep-field');
    const noise = noiseMap(seed + '::spiral');
    const unit = Math.max(1.6, Math.max(w, h) / 600);
    const cols = Math.ceil((w + 32) / unit),
        rows = Math.ceil((h + 32) / unit);
    const layer = surface(cols, rows);
    const im = layer.createImageData(cols, rows);
    const d = im.data;
    const dusk = sky === 'sunset',
        day = sky === 'day';
    const scale = Math.max(1, zone.height);
    const bend = 0.34 * (random() - 0.5);
    for (let j = 0; j < rows; j++) {
        const v = (j * unit - 16 - zone.top) / scale;
        for (let i = 0; i < cols; i++) {
            const u = (i * unit - 16) / w;
            const x = (u * w) / scale;
            const index = (j * cols + i) * 4;
            const base = noise(x * 3, v * 3);
            const swirl =
                noise(x * 8 + base, v * 9) +
                0.5 * noise(x * 17, v * 19) +
                0.18 * noise(x * 46, v * 46) +
                0.08 * random();
            const milky = v + 0.39 * (u - 0.5) + bend - 0.19 + 0.13 * (base - 0.5);
            const core = Math.max(0, 1 - Math.abs(milky + 0.028 * swirl) * 5.85);
            const dust = clamp(0.24 + swirl * 0.66 - 0.88 * base);
            const ray = core * core * dust + (core * 0.33 + 0.095) * clamp(swirl - 0.34);
            const rim = clamp(1 - Math.abs(v - 0.54) * 2.5);
            const back = clamp(0.43 - u * 0.28 + v * 0.3) * base;
            const star = clamp(0.9 - 1.6 * Math.abs(u - 0.69)) * rim ** 3;
            const flare = star * (0.68 + swirl * 0.25);
            const night = clamp(0.91 + v * 1.41);
            d[index] =
                4 +
                (ray * (dusk ? 234 : day ? 71 : 136) +
                    rim ** 2 * (dusk ? 95 : 13) +
                    flare * (dusk ? 230 : day ? 90 : 77)) *
                    night;
            d[index + 1] =
                6 +
                (ray * (dusk ? 35 : day ? 146 : 55) +
                    rim * (day ? 51 : 20) +
                    flare * (day ? 166 : 49) +
                    back * 8) *
                    night;
            d[index + 2] =
                20 +
                (ray * (dusk ? 99 : 210) +
                    rim * (dusk ? 51 : day ? 67 : 48) +
                    flare * (dusk ? 40 : 151) +
                    back * 25) *
                    night;
            d[index + 3] = 255;
        }
    }
    layer.putImageData(im, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layer.canvas, -16, -16, w + 32, h + 32);
    const stars = ['#e9ffff', '#b3ccff', '#ffe8cb', '#c8aeff'];
    for (let i = 0; i < Math.min(1777, 240 + (w * scale) / 509); i++) {
        const x = Math.floor(random() * (w + 32)) - 16;
        const y = Math.floor(zone.top + scale * (random() * 1.04 - 0.33));
        const size = random() > 0.915 ? 2 : 1;
        ctx.globalAlpha = 0.13 + random() * 0.78;
        ctx.fillStyle = stars[i % 4];
        ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
}

function spheres(ctx: TContext, stage: TStage) {
    const {
        width,
        zone: { top, height: h },
        sky,
        menu,
    } = stage;
    const giant = planet(false, sky),
        home = planet(true, sky);
    const narrow = width < 620;
    const scale = Math.min(width, h);
    const narrowGap = menu?.portrait;
    const low = menu?.short && !menu.portrait;
    const ceiling = menu ? menu.logoY + menu.logoHeight : 0;
    const room = menu ? menu.ridge - 0.57 * menu.hull - ceiling : 0;
    const satX = menu
        ? width * (narrowGap ? 0.203 : low ? 0.856 : 0.153)
        : width * (narrow ? 0.29 : 0.226);
    const satY = menu
        ? narrowGap
            ? ceiling + room * 0.48
            : menu.height * (low ? 0.308 : 0.253)
        : top + h * (narrow ? 0.235 : 0.271);
    const size = menu
        ? Math.min(
              menu.height * 0.224,
              narrowGap
                  ? Math.min(width * 0.19, Math.max(0.115 * width, room * 0.81))
                  : width * 0.139,
          )
        : Math.min(width * 0.26, scale * 0.328);
    const tilt = menu ? -0.29 : -0.34;
    const atmosphere = halo(sky === 'sunset' ? '#3ca2ff' : '#fa6948');
    const blue = halo('#169aff');
    ctx.save();
    ctx.translate(satX, satY);
    ctx.rotate(tilt);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42;
    ctx.drawImage(atmosphere, -size, -size, size * 2, size * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(giant, -size * 1.02, -size * 0.52, size * 2.04, size * 1.04);
    ctx.restore();
    const earth = menu ? size * 0.51 : Math.min(width * 0.13, scale * 0.172);
    const x = width * (menu ? (low ? 0.225 : 0.834) : 0.808);
    const y = menu
        ? narrowGap
            ? satY
            : menu.height * (low ? 0.37 : 0.265)
        : top + h * (narrow ? 0.174 : 0.292);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    ctx.drawImage(blue, -earth, -earth, earth * 2, earth * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(home, -earth * 0.5, -earth * 0.5, earth, earth);
    ctx.restore();
}

/** Видна дуга дальней кромки кратера. Над ней — тонкая полоска рассвета.
 * Силуэты обсерватории и ретранслятора не попадают в геометрию боя. */
function horizon(ctx: TContext, stage: TStage) {
    const { width: w, height: h, zone, sky, seed, menu } = stage;
    const dusk = sky === 'sunset',
        day = sky === 'day';
    const rng = createSeededRandom(seed + '::limb');
    const edge = dusk ? '#ff9b62' : day ? '#7fffff' : '#a788f8';
    const unit = Math.max(1, Math.round(Math.min(w, zone.height) / 249));
    const base = menu ? menu.ridge - menu.hull * 0.22 : zone.top + zone.height * 0.509;
    const scale = Math.min(w, zone.height);
    const noise = noiseMap(seed + '::rim');
    const land = (x: number) =>
        base +
        scale *
            (0.18 * (x / w - 0.58) ** 2 +
                0.017 * noise(x / 153, 0) +
                0.017 * noise(x / 40, 21) +
                0.014 * noise(x / 11, 5));
    const sunX = Math.round(w * 0.63);
    const y0 = land(sunX);
    const radius = scale * (dusk ? 0.076 : 0.048);
    ctx.save();
    if (day || dusk) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(halo(edge), sunX - radius * 4, y0 - radius * 4, radius * 8, radius * 8);
        ctx.fillStyle = dusk ? '#ffe9a7' : '#ceffff';
        for (let i = -Math.floor(radius / unit); i <= 0; i++) {
            const length = Math.floor(Math.sqrt(radius * radius - i * i * unit * unit) / unit);
            ctx.fillRect(sunX - length * unit, y0 + i * unit, 2 * length * unit, unit);
        }
        ctx.globalCompositeOperation = 'source-over';
    }
    for (let x = -16; x < w + 16; x += unit) {
        const y = Math.floor(land(x) / unit) * unit;
        ctx.fillStyle = day ? '#1a4167' : dusk ? '#542453' : '#271d53';
        ctx.fillRect(x, y, unit, h + 18 - y);
        const length = unit * Math.floor(rng() * 6);
        ctx.fillStyle = day ? '#315880' : dusk ? '#803663' : '#34286d';
        ctx.fillRect(x, y, unit, length);
        ctx.fillStyle = edge;
        ctx.globalAlpha = 0.15 + rng() * 0.52;
        ctx.fillRect(x, y, unit, unit);
        ctx.globalAlpha = 1;
        const bottom = y + scale * 0.063 + noise(x / 60, 4) * scale * 0.061;
        ctx.fillStyle = '#0a0c29';
        ctx.fillRect(x, bottom, unit, h + 16 - bottom);
    }
    // Земля слушает эфир.
    const u = Math.max(1, Math.round(scale / 345));
    const x0 = Math.floor(w * 0.163);
    ctx.translate(x0, Math.round(land(x0)));
    ctx.scale(u, u);
    ctx.fillStyle = '#100e2b';
    ctx.fillRect(-21, -3, 66, 8);
    ctx.fillRect(-9, -7, 14, 7);
    ctx.fillRect(-2, -18, 3, 20);
    ctx.fillRect(22, -12, 1, 15);
    ctx.fillRect(21, -10, 3, 3);
    ctx.fillStyle = '#ffc479';
    ctx.fillRect(22, -14, 1, 2);
    ctx.fillRect(-7, -5, 2, 1);
    ctx.fillRect(-3, -5, 2, 1);
    ctx.translate(0, -21);
    ctx.rotate(-0.53);
    ctx.fillStyle = '#15122e';
    for (let i = 0; i < 7; i++) ctx.fillRect(-11 + i, i, 22 - 2 * i, 1);
    ctx.fillRect(-1, -6, 1, 7);
    ctx.fillRect(-2, -7, 3, 2);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 12, 1);
    ctx.restore();
}

export function spaceSky(stage: TStage) {
    const layer = surface(stage.width + 32, stage.height + 32);
    layer.translate(16, 16);
    nebula(layer, stage);
    spheres(layer, stage);
    horizon(layer, stage);
    layer.fillStyle = '#09031312';
    for (let i = -16; i < stage.height + 16; i += 4) layer.fillRect(-16, i, stage.width + 32, 1);
    return layer.canvas;
}

// То же созвездие, что засыпает над детской Луной. Движение идёт
// от плавника к хвосту. Остальные звёзды поднимаются, как пузырьки.
const NODES = [
    [-54, 1],
    [-28, -13],
    [-5, -29],
    [22, -38],
    [47, -34],
    [67, -21],
    [74, 0],
    [69, 18],
    [46, 32],
    [10, 36],
    [-22, 29],
    [-51, 13],
    [-66, -5],
    [-88, -11],
    [-98, -33],
    [-80, -30],
    [-67, -19],
    [-64, -39],
    [-45, -50],
    [-48, -29],
    [-59, -12],
    [-54, 1],
];
function swim(
    ctx: TContext,
    glow: HTMLCanvasElement,
    time: number,
    width: number,
    x: number,
    y: number,
) {
    const k = width / 174;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.rotate(0.042 * Math.sin(time * 1.9));
    ctx.lineWidth = 1.2 / k;
    ctx.strokeStyle = '#ade8ffbd';
    ctx.fillStyle = '#72aef21e';
    ctx.beginPath();
    for (let i = 0; i < NODES.length; i++) {
        const [u, v] = NODES[i];
        const py = v + Math.sin(time * 2.2 + u * 0.026) * Math.max(0, -u - 14) * 0.21;
        if (!i) ctx.moveTo(u, py);
        else ctx.lineTo(u, py);
    }
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-34, 28);
    ctx.lineTo(-17, 31);
    ctx.closePath();
    ctx.fillStyle = '#97cae79c';
    ctx.fill();
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NODES.length - 1; i++) {
        const [u, v] = NODES[i];
        const py = v + Math.sin(time * 2.2 + u * 0.026) * Math.max(0, -u - 14) * 0.21;
        const r = (i % 3 ? 2.45 : 3.85) / Math.sqrt(k);
        ctx.drawImage(glow, u - r * 3, py - r * 3, r * 6, r * 6);
        ellipse(ctx, u, py, r, r, i % 4 ? '#bce3ff' : '#ffc675');
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(19, -4);
    ctx.quadraticCurveTo(25, 4, 31, -4);
    ctx.moveTo(47, -4);
    ctx.quadraticCurveTo(53, 4, 59, -4);
    ctx.moveTo(34, 5);
    ctx.quadraticCurveTo(39, 12, 44, 5);
    ctx.strokeStyle = '#fff5cb';
    ctx.lineWidth = 3.1;
    ctx.stroke();
    const t = (time * 0.64) % 1;
    const drop = clamp(1 - t);
    ctx.translate(22, -40 - 39 * t);
    ctx.scale(0.8 + drop * 0.5, 0.8 + drop * 0.5);
    ctx.fillStyle = '#ff84b4';
    ctx.fillRect(-7, -4, 5, 4);
    ctx.fillRect(2, -4, 5, 4);
    ctx.fillRect(-8, 0, 16, 4);
    ctx.fillRect(-5, 4, 10, 3);
    ctx.fillRect(-2, 7, 4, 3);
    ctx.restore();
}

function comet() {
    const t = surface(124, 32);
    for (let i = 0; i < 18; i++) {
        const y = ((i * 47) % 23) - 11;
        t.fillStyle = i % 2 ? '#9fbdff82' : '#89fff486';
        t.globalAlpha = 0.85 - i * 0.036;
        t.fillRect(i * 5, 16 + y * 0.8, Math.max(2, 103 - i * 5), 1);
    }
    t.globalAlpha = 1;
    t.drawImage(halo('#60caff'), 91, 1, 29, 29);
    sparkle(t, 106, 16, 5, '#fffada');
    return t.canvas;
}

export function orbitalLife(stage: TStage) {
    const { zone, width: w, reduced, menu, seed } = stage;
    const rand = createSeededRandom(seed + '::night-visitor');
    const whale = !menu && rand() < 0.26;
    const count = Math.floor(14 + Math.min(26, w / 58));
    const h = zone.height;
    const starLight = halo('#75cffc');
    const tail = comet();
    const stars = Array.from({ length: count }, () => ({
        x: Math.floor(rand() * w),
        y: Math.floor(zone.top + rand() * h * 0.535),
        pulse: rand() * 8,
        scale: 1 + Math.floor(rand() * 2.5),
    }));
    const sweep = rand() * 7;
    const journey = 16 + rand() * 8;
    const size = Math.max(68, Math.min(w * 0.265, h * 0.272));
    return (
        ctx: TContext,
        seconds: number,
        wind: number,
        pulse: number,
        flash: number,
        x: number,
    ) => {
        if (reduced) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of stars) {
            const glow = clamp(Math.sin(s.pulse + seconds * (0.75 + s.scale * 0.33)) - 0.42);
            if (!glow) continue;
            ctx.globalAlpha = glow;
            const r = s.scale * 3.4;
            ctx.drawImage(starLight, s.x - r, s.y - r, r * 2, r * 2);
            sparkle(ctx, s.x, s.y, s.scale, '#85ceff');
        }
        const t = (seconds + sweep) % 13;
        if (t < 4.4) {
            const length = Math.max(66, Math.min(h * 0.26, w * 0.22));
            ctx.save();
            ctx.globalAlpha = 0.77;
            ctx.translate(
                w + length - ((w + length * 2) * t) / 4.4,
                zone.top + h * (0.07 + t * 0.066),
            );
            ctx.rotate(-0.26);
            ctx.scale(-1, 1);
            ctx.drawImage(tail, -length, -length * 0.125, length, 0.25 * length);
            ctx.restore();
        }
        ctx.globalCompositeOperation = 'source-over';
        if (whale && seconds > 2 && seconds < journey + 2) {
            const q = (seconds - 2) / journey;
            ctx.globalAlpha = 0.86 * clamp(q * 7) * clamp((1 - q) * 7);
            swim(
                ctx,
                starLight,
                seconds,
                size,
                -size * 0.42 + (w + size) * q,
                zone.top +
                    h * (0.341 - 0.195 * Math.sin(Math.PI * q) + 0.033 * Math.sin(seconds * 1.17)),
            );
        }
        if (flash > 0) {
            ctx.globalAlpha = flash ** 3 * 0.36;
            ctx.drawImage(starLight, x - h * 0.3, zone.top + h * 0.42, h * 0.6, h * 0.24);
        }
        ctx.restore();
    };
}
