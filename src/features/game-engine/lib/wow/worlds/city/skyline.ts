import { APP_NAME } from '@/shared/config';
import { createSeededRandom } from '@/shared/lib/random';
import { halo, surface, stamp } from '../../pixel-art';
import type { TStage } from '../t-world-art';
import { clamp, ellipse, ramp, sparkle } from '../illustration';

type TContext = CanvasRenderingContext2D;

const INK = '#0a0920';
const MINT = '#56f2ff';
const PINK = '#ff489e';
const WARM = '#ffbe57';

const SKIES = {
    night: ['#030923', '#12134a', '#512b9e', '#f064b2', '#1b1344'],
    sunset: ['#1b1037', '#742076', '#fe5056', '#ffb54d', '#922763'],
    day: ['#0c3576', '#377adc', '#f08fc7', '#ffcf9c', '#5a5cc0'],
};
const WINDOWS = [WARM, '#b67bff', MINT, '#fff3b7', '#ff6572', '#659cff'];

function sign() {
    const ctx = surface(184, 88);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, 184, 88);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PINK;
    ctx.strokeRect(4, 4, 176, 80);
    ctx.fillStyle = '#280f3d';
    ctx.fillRect(7, 7, 170, 74);
    const words = APP_NAME.toUpperCase().split(' ');
    ctx.textAlign = 'center';
    ctx.transform(1, -0.027, -0.13, 1, 6, 2);
    ctx.font = 'italic 1000 43px Montserrat, sans-serif';
    for (let i = 0; i < 2; i++) {
        const color = i ? PINK : MINT;
        ctx.fillStyle = i ? '#aa0f77' : '#01679b';
        ctx.fillText(words[i], 92, 40 + i * 36, 147);
        ctx.fillStyle = color;
        ctx.fillText(words[i], 92, 37 + i * 36, 147);
        ctx.fillStyle = i ? '#ffd4ff' : '#eaffff';
        ctx.fillText(words[i], 92, 35 + i * 36, 147);
    }
    ctx.resetTransform();
    ctx.fillStyle = '#1601194d';
    for (let y = 0; y < 88; y += 5) ctx.fillRect(0, y, 184, 1);
    return ctx.canvas;
}

/** Здесь ходят поезда даже ночью. Готовый вагон перерисовывается
 * только при изменении размера окна. */
function express() {
    const ctx = surface(83, 18);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 3, 80, 13);
    ctx.fillRect(4, 1, 72, 16);
    ctx.fillRect(78, 6, 5, 9);
    ctx.fillStyle = '#414066';
    ctx.fillRect(2, 4, 74, 8);
    ctx.fillStyle = '#ec779d';
    ctx.fillRect(3, 3, 74, 1);
    ctx.fillStyle = '#f33b7b';
    ctx.fillRect(2, 12, 78, 2);
    for (let i = 0; i < 9; i++) {
        const x = 6 + 8 * i;
        ctx.fillStyle = i % 3 ? '#ffe174' : '#80ddff';
        ctx.fillRect(x, 5, 6, 5);
        ctx.fillStyle = '#4b3075';
        ctx.fillRect(x + (i % 5), 7 + (i % 2), 3, 3);
    }
    ctx.fillStyle = '#fff9b7';
    ctx.fillRect(79, 10, 4, 2);
    return ctx.canvas;
}

function cat(awake: boolean) {
    const ctx = surface(31, 21);
    stamp(ctx, { k: '#07091a', s: '#453176', p: '#ff7ebf', w: '#ffcf69' }, 1, 0, [
        '  s                    ss',
        '  ks                  sks',
        '  kks                skks',
        '  kpks   sssssss    skpks',
        '  kppkssskkkkkkkssss kpps',
        '  kkkkkkkkkkkkkkkkkkkkkks',
        '  kkkkkkkkkkkkkkkkkkkkkks',
        ' skkkkkkkkkkkkkkkkkkkkkkks',
        ' skkkkkkkkkkkkkkkkkkkkkkks',
        ' kkkkkkkkkkkkkkkkkkkkkkkkk',
        ' kkkkkkkkkkkppkkkkkkkkkkkk',
        ' kkkkkkkkkkkkpkkkkkkkkkkkk',
        '  kkkkkkkkkkkkkkkkkkkkkkk',
        '   kkkkkkkkkkkkkkkkkkkkk',
        '    kkkkkkkkkkkkkkkkkk',
        '      kkkkkkkkkkkkkk',
        '    kkkkkkkkkkkkkkkkkk',
        '   kkkwkkkkkkkkkkkwkkkk',
    ]);
    for (const x of [6, 17]) {
        ctx.fillStyle = '#fff794';
        if (awake) {
            ctx.fillRect(x, 7, 6, 5);
            ctx.fillStyle = INK;
            ctx.fillRect(x + 3, 7, 2, 4);
        } else ctx.fillRect(x, 10, 6, 1);
    }
    if (awake) {
        ctx.fillStyle = WARM;
        ctx.fillRect(28, 0, 2, 5);
        ctx.fillRect(28, 7, 2, 2);
    }
    return ctx.canvas;
}

function bands(ctx: TContext, width: number, stage: TStage, top: number, field: number) {
    const sky = stage.sky;
    const random = createSeededRandom(stage.seed + '::neon-clouds');
    const y = top + field * (stage.menu ? 0.382 : 0.29);
    const x = width * (stage.menu ? 0.78 : sky === 'day' ? 0.36 : 0.545);
    const radius = Math.min(field * 0.172, width * 0.139) * (sky === 'night' ? 0.85 : 1);
    const g = ramp(ctx, top - field * 0.16, top + field * 0.746, ...SKIES[sky]);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, width + 40, ctx.canvas.height + 40);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = halo(sky === 'day' ? '#ff8b49' : '#ff414c');
    ctx.globalAlpha = 0.6;
    ctx.drawImage(glow, x - 2.6 * radius, y - 2.6 * radius, 5.2 * radius, 5.2 * radius);
    for (let i = 0; i < width * 0.31; i++) {
        ctx.globalAlpha = 0.25 + 0.45 * random();
        ctx.fillStyle = '#cfedff';
        ctx.fillRect(
            Math.floor(random() * width),
            Math.floor(top + field * (random() * 0.33 - 0.12)),
            1,
            1,
        );
    }
    ctx.restore();
    // Полосатый диск отражается в верхних рядах окон.
    const color = sky === 'night' ? '#ff5ad4' : '#ff7e31';
    ctx.fillStyle = ramp(ctx, y - radius, y + radius, '#fffed9', '#ffda7c', color);
    for (let i = -Math.floor(radius); i <= radius; i++) {
        if (i > 0 && i % 7 < 1 + (4 * i) / radius) continue;
        const span = Math.round(Math.sqrt(radius * radius - i * i));
        ctx.fillRect(Math.round(x) - span, Math.ceil(y) + i, span * 2, 1);
    }
    for (let i = 0; i < 21; i++) {
        const xx = Math.floor(random() * width);
        const yy = Math.floor(top + (0.07 + random() * 0.29) * field);
        ctx.fillStyle = i % 3 ? '#ffc89431' : '#7a3d8e74';
        ctx.fillRect(
            xx - 15,
            yy,
            Math.floor(random() * width * 0.24),
            1 + Math.floor(random() * 2),
        );
        if (i % 4 === 0) ctx.fillRect(xx, yy - 2, 26, 2);
    }
}

// Отдельная маска освещённых окон. Взрыв гасит часть города на
// последующих кадрах, независимых от разрушения крыши на переднем плане.
export function skyline(stage: TStage) {
    const { width: w, height: h, zone, menu, sky, seed, reduced } = stage;
    const random = createSeededRandom(seed + '::roof');
    const unit = Math.max(1.25, Math.min(3, Math.max(w, h) / 545));
    const cols = Math.ceil((w + 32) / unit),
        rows = Math.ceil((h + 32) / unit);
    const skyline = surface(cols, rows),
        light = surface(cols, rows);
    const W = w / unit;
    const H = (menu ? h : zone.height) / unit;
    const top = (menu ? 0 : zone.top) / unit;
    const floor = top + (menu ? menu.ridge / unit : H * 0.635);
    const ink = sky === 'day' ? '#141c4c' : '#100f32';
    const bright = sky === 'day' ? '#e59ee9' : '#f13b9d';
    const colors =
        sky === 'day'
            ? ['#975eac', '#55469d', '#2d3476', ink]
            : sky === 'sunset'
              ? ['#c34467', '#793572', '#3a205e', ink]
              : ['#8738a2', '#4d2a93', '#1d1b63', ink];
    skyline.translate(16 / unit, 16 / unit);
    light.translate(16 / unit, 16 / unit);
    bands(skyline, W, stage, top, H);
    const skylineY = (x: number) => Math.abs(x / W - 0.5);
    function block(x: number, y: number, width: number, layer: number) {
        const color = colors[layer];
        const wall = layer === 3 ? INK : colors[layer + 1];
        const roof = layer > 1 ? Math.floor(random() * 5) : 0;
        const edge = x < W * 0.5;
        const neon = random() < 0.5 ? MINT : PINK;
        const height = rows - y;
        light.clearRect(x, y - roof, width, height + roof);
        const wing = Math.max(2, Math.floor(width * 0.22));
        skyline.fillStyle = color;
        skyline.fillRect(x, y, width, height);
        skyline.fillRect(x + 2, y - roof, width - 5, roof);
        skyline.fillStyle = wall;
        const back = edge ? x : x + width - wing;
        skyline.fillRect(back, y, wing, height);
        skyline.fillStyle = '#fc9fcd72';
        skyline.fillRect(x, y, width, 1);
        if (layer < 1) return;
        skyline.fillStyle = wall;
        skyline.fillRect(x + 2, y - roof - 8, 1, 8);
        const size = layer < 3 ? 1 : 2;
        const pitch = size + 2 + Math.floor(random() * 2);
        // Лифтовая шахта и окна этажей.
        for (let i = x + 2; i < x + width - size; i += pitch) {
            const lit = random();
            for (let j = y + 4; j < Math.min(rows, floor + H * 0.09); j += pitch) {
                skyline.fillStyle = wall;
                skyline.fillRect(i, j, size, size);
                if (lit < 0.22 || random() > 0.43) continue;
                light.fillStyle = WINDOWS[Math.floor(random() * WINDOWS.length)];
                light.globalAlpha = 0.26 + random() * 0.52;
                light.fillRect(i, j, size, size);
            }
        }
        light.globalAlpha = 1;
        if (layer > 1) {
            light.fillStyle = neon;
            light.fillRect(edge ? x + width - 1 : x, y, 1, Math.min(H * 0.23, height));
            if (roof > 1) light.fillRect(x + 2, y - roof, width - 4, 1);
        }
        if (layer === 3) {
            for (let i = 0; i < 2; i++) {
                const len = 2 + Math.floor(random() * 10);
                const xx = x + Math.floor(width * 0.63) + i * 3;
                skyline.fillStyle = INK;
                skyline.fillRect(xx, y - len - 2, 1, len + 3);
                light.fillStyle = '#f4527b';
                light.fillRect(xx, y - len - 2, 1, 1);
            }
            if (random() < 0.44) {
                const k = Math.round(y + H * 0.04);
                skyline.fillStyle = ink;
                skyline.fillRect(back - 1, k, 6, 18);
                light.fillStyle = neon;
                light.fillRect(back, k, 4, 17);
                light.fillStyle = ink;
                for (let i = 0; i < 3; i++) light.fillRect(back + 1, k + 2 + 5 * i, 2, 3);
            }
        }
    }
    for (let layer = 0; layer < 4; layer++) {
        for (let x = -15; x < W + 19;) {
            const width = Math.round((7 + random() * 11) * (1 + layer * 0.52));
            const rim = skylineY(x + width / 2);
            const base = top + H * (0.369 + layer * 0.051);
            const y = Math.floor(
                base - H * (0.1 + 0.28 * rim) * random() + H * 0.03 * Math.sin(x * 0.17),
            );
            block(x, y, width, layer);
            x += width + Math.floor(random() * (2 + layer * 3));
        }
    }
    // Передние высотки со ступенчатым шпилем и светящимися часами.
    for (let j = 0; j < 2; j++) {
        const x = Math.floor(W * (j ? 0.853 : 0.112));
        const y = Math.floor(top + H * (j ? 0.212 : 0.258));
        const d = Math.max(7, Math.floor(Math.min(W * 0.044, H * 0.061)));
        block(x - d, y, d * 2, 3);
        light.clearRect(x - d + 3, y - d + 2, 2 * d - 6, d);
        skyline.fillStyle = ink;
        skyline.fillRect(x - d + 3, y - d + 2, 2 * d - 6, d);
        skyline.fillRect(x - 2, y - d - 8, 4, 10);
        skyline.fillRect(x, y - d - 15, 1, 9);
        light.fillStyle = j ? PINK : MINT;
        light.fillRect(x - 1, y - d - 16, 3, 2);
        light.fillRect(x - d + 3, y - d + 2, 2 * d - 6, 1);
        light.fillRect(x - d + 3, y - d + 2, 1, d);
        light.fillRect(x + d - 4, y - d + 2, 1, d);
        if (!j) {
            const r = Math.floor(d * 0.67);
            ellipse(skyline, x, y + d, r + 2, r + 2, INK);
            ellipse(light, x, y + d, r, r, '#ffd978');
            light.fillStyle = INK;
            light.fillRect(x, y + d - r + 1, 1, r);
            light.fillRect(x, y + d, r - 1, 1);
        }
    }
    const rail = Math.round(floor - H * 0.085);
    skyline.fillStyle = INK;
    skyline.fillRect(-16, rail, W + 32, 4);
    skyline.fillStyle = '#3d286d';
    skyline.fillRect(-16, rail + 2, W + 32, 1);
    light.fillStyle = bright;
    light.fillRect(-16, rail, W + 32, 1);
    for (let x = 0; x < W; x += 31) {
        skyline.fillStyle = INK;
        skyline.fillRect(x, rail + 3, 3, 19);
        for (let j = 0; j < 6; j++) skyline.fillRect(x - 6 + j, rail + 3 + j, 15 - 2 * j, 1);
    }
    // В проёмах между крышами город уходит далеко вниз.
    const fade = skyline.createLinearGradient(0, rail, 0, floor + H * 0.29);
    fade.addColorStop(0, '#0e0b2400');
    fade.addColorStop(0.42, '#080719bd');
    fade.addColorStop(1, '#090719');
    skyline.fillStyle = fade;
    skyline.fillRect(-16, rail, W + 32, rows);
    const base = surface(w + 32, h + 32);
    base.imageSmoothingEnabled = false;
    base.drawImage(skyline.canvas, 0, 0, cols * unit, rows * unit);
    const train = express(),
        sleep = cat(false),
        wake = cat(true);
    const board = sign();
    const tex = light.canvas;
    const shine = halo('#b51e8a'),
        front = halo('#fff5b4');
    const bw = Math.min(w * 0.175, zone.height * 0.185);
    const by = menu ? menu.ridge * 0.78 : zone.top + zone.height * 0.398;
    const bx = menu ? (w - bw) * 0.5 : w * 0.707;
    const cx = menu ? w * 0.097 : w * 0.317;
    const cy = menu ? menu.ridge - 0.67 * menu.hull - 10 : zone.top + zone.height * 0.31;
    const size = Math.max(2.4, Math.min(w, h) * 0.006);
    const puffs = Array.from({ length: Math.min(128, Math.ceil(w / 8)) }, () => ({
        x: random(),
        y: random(),
        rate: 0.8 + random() * 0.32,
    }));
    base.fillStyle = '#02031414';
    for (let y = 0; y < h + 32; y += 4) base.fillRect(0, y, w + 32, 1);
    base.translate(16, 16);
    base.fillStyle = INK;
    base.fillRect(bx, by, bw, bw * 0.5);
    base.fillRect(bx + bw * 0.42, by + bw * 0.4, bw * 0.13, bw * 0.55);
    if (!menu) {
        base.fillRect(cx - 3, cy, size * 13, size * 0.87);
        base.fillRect(cx + size * 5, cy, size * 1.35, H * 0.13 * unit);
    }
    const haze = base.createLinearGradient(0, top * unit, 0, floor * unit);
    haze.addColorStop(0.21, '#110e2600');
    haze.addColorStop(0.75, '#160d3536');
    haze.addColorStop(1, '#0c0a266e');
    base.fillStyle = haze;
    base.fillRect(0, 0, w + 32, h + 32);
    let drift = 0,
        previous = 0;
    return {
        sky: base.canvas,
        animate(ctx: TContext, t: number, wind: number, pulse: number, flash: number, x: number) {
            const energy = reduced ? 0 : flash;
            const y = Math.round(rail * unit);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            const off = Math.sin(Math.PI * clamp(energy * 1.12));
            const zoneX = clamp(x / w);
            const wave = off * W * 0.39;
            const a = Math.max(0, Math.floor(zoneX * W + 16 / unit - wave));
            const b = Math.min(cols, Math.ceil(zoneX * W + 16 / unit + wave));
            ctx.globalAlpha = menu ? 0.53 : 0.68;
            // Обе границы отключения проходят по этажам в исходной сетке.
            if (off > 0 && b > a) {
                if (a > 0) ctx.drawImage(tex, 0, 0, a, rows, -16, -16, a * unit, rows * unit);
                if (b < cols)
                    ctx.drawImage(
                        tex,
                        b,
                        0,
                        cols - b,
                        rows,
                        b * unit - 16,
                        -16,
                        (cols - b) * unit,
                        rows * unit,
                    );
            } else ctx.drawImage(tex, -16, -16, cols * unit, rows * unit);
            ctx.globalAlpha = 0.88;
            const dx = ((t * w * 0.075) % (w + unit * 179)) - unit * 130;
            ctx.drawImage(train, dx, y - 14 * unit, 66 * unit, 14 * unit);
            ctx.drawImage(train, dx + 65 * unit, y - 14 * unit, 66 * unit, 14 * unit);
            ctx.globalAlpha = 0.75;
            ctx.drawImage(front, dx + 116 * unit, y - 18 * unit, 28 * unit, 28 * unit);
            ctx.globalAlpha = 1;
            const startled = energy > 0.082;
            if (!startled || energy > 0.76 || energy < 0.22) {
                ctx.globalAlpha = 0.54 + 0.35 * pulse;
                ctx.drawImage(shine, bx - bw * 0.6, by - bw * 0.65, bw * 2.2, bw * 1.8);
                ctx.globalAlpha = 1;
                if (!menu) ctx.drawImage(board, bx, by, bw, bw * 0.49);
            }
            const hop = startled ? Math.sin(energy * Math.PI) * size * 2 : 0;
            if (menu) {
                ctx.fillStyle = INK;
                ctx.fillRect(bx, by, bw, bw * 0.5);
                ctx.fillStyle = startled ? MINT : PINK;
                ctx.fillRect(bx + 1, by + 1, bw - 2, bw * 0.5 - 2);
                ctx.fillStyle = '#331447';
                ctx.fillRect(bx + 3, by + 3, bw - 6, bw * 0.5 - 6);
                ctx.drawImage(
                    startled ? wake : sleep,
                    bx + bw * 0.22,
                    by + 0.051 * bw - hop * 0.33,
                    bw * 0.61,
                    bw * 0.41,
                );
            } else {
                ctx.fillStyle = INK;
                ctx.fillRect(cx - 3, cy, size * 13, size * 0.87);
                ctx.fillRect(cx + size * 5, cy, size * 1.35, H * 0.13 * unit);
                ctx.drawImage(
                    startled ? wake : sleep,
                    cx - 3,
                    cy - size * 7.45 - hop,
                    size * 13,
                    size * 8.6,
                );
                if (startled && energy > 0.66)
                    sparkle(ctx, Math.floor(cx + size * 14), Math.floor(cy - 6 * size), 4, WARM);
            }
            if (!reduced) {
                drift += Math.max(0, Math.min(0.2, t - previous)) * 0.035 * (wind - 0.23);
                previous = t;
                ctx.globalAlpha = 0.27;
                ctx.strokeStyle = sky === 'day' ? '#cff7ff' : '#f7c9f9';
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (const p of puffs) {
                    const px = ((p.x + drift + 200) % 1) * w;
                    const py = zone.top + ((p.y + t * 0.46 * p.rate) % 1) * zone.height;
                    ctx.moveTo(px, py);
                    ctx.lineTo(px + wind * 3 - 1, py + p.rate * 5);
                }
                ctx.stroke();
            }
            ctx.restore();
        },
    };
}
