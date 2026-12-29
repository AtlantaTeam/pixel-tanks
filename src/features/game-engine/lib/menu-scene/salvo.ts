import { createSeededRandom } from '@/shared/lib/random';
import { HERO_ATLAS, ROCKS } from '../wow/hero-atlas';
import { makeBlastArt } from '../wow/blast-art';
import { surface } from '../wow/pixel-art';
import { clamp01, smooth, type TMenuLayout } from './composition';
import type { TOrdnance } from '../wow/worlds/t-world-art';

// Силуэты разделены в чёрных швах оригинальной вывески. Обломки сохраняют
// свои скосы, глубину металла и начало движения именно в точке удара.
const LETTERS = [
    [415, 123, 583, 88, 617, 120, 626, 194, 587, 234, 526, 252, 532, 268, 431, 285],
    [617, 88, 707, 79, 722, 260, 630, 271],
    [
        710, 79, 798, 73, 814, 107, 836, 73, 916, 78, 921, 107, 869, 161, 915, 228, 915, 259, 837,
        259, 815, 204, 782, 260, 723, 260, 716, 227, 761, 161, 713, 113,
    ],
    [920, 74, 1102, 98, 1073, 271, 910, 256],
    [1103, 97, 1189, 114, 1171, 209, 1257, 228, 1242, 294, 1079, 270],
    [281, 321, 538, 271, 554, 351, 477, 369, 510, 509, 405, 533, 378, 390, 300, 417],
    [508, 505, 568, 272, 701, 255, 771, 459, 686, 472, 679, 448, 603, 458, 596, 490],
    [
        757, 256, 841, 252, 880, 320, 884, 257, 977, 262, 966, 473, 883, 468, 841, 408, 851, 468,
        772, 463,
    ],
    [
        977, 265, 1073, 273, 1064, 318, 1094, 273, 1194, 292, 1109, 377, 1159, 454, 1151, 491, 1081,
        478, 1052, 420, 1044, 476, 963, 467,
    ],
    [
        1152, 481, 1159, 413, 1182, 413, 1155, 380, 1171, 320, 1206, 289, 1388, 321, 1362, 409,
        1330, 404, 1364, 439, 1345, 503, 1286, 534,
    ],
];

function splitLogo(logo: HTMLImageElement) {
    return LETTERS.map((coords, i) => {
        const xs = coords.filter((_, k) => k % 2 === 0);
        const ys = coords.filter((_, k) => k % 2 === 1);
        const x = Math.min(...xs),
            y = Math.min(...ys);
        const w = Math.max(...xs) - x,
            h = Math.max(...ys) - y;
        const plate = surface(w, h);
        plate.beginPath();
        for (let k = 0; k < xs.length; k++) plate.lineTo(xs[k] - x, ys[k] - y);
        plate.closePath();
        plate.clip();
        plate.drawImage(logo, 265 - x, 60 - y);
        return {
            image: plate.canvas,
            x: x - 265 + w / 2,
            y: y - 60 + h / 2,
            spin: (i % 2 ? -1 : 1) * (0.6 + (i % 3)) * 1.8,
        };
    });
}

export class Salvo {
    material?: TOrdnance;
    private readonly sprites;
    private readonly letters;
    private readonly debris;
    private readonly shine;
    private fromX = 0;
    private fromY = 0;
    private targetX = 0;
    private targetY = 0;
    private lift = 0;
    private fired = -Infinity;
    private flight = 800;
    private breaksLogo = false;
    private heading = 0;

    constructor(
        private readonly sheet: HTMLImageElement,
        private readonly logo: HTMLImageElement,
    ) {
        this.sprites = makeBlastArt(sheet);
        this.letters = splitLogo(logo);
        const shine = surface(logo.width, logo.height);
        shine.drawImage(logo, 0, 0);
        // По чёрным швам блик не идёт. Маска металла считается один раз.
        const mask = shine.getImageData(0, 0, logo.width, logo.height);
        for (let i = 0; i < mask.data.length; i += 4) {
            const light = Math.max(mask.data[i], mask.data[i + 1], mask.data[i + 2]);
            mask.data[i + 3] *= clamp01((light - 66) / 145);
            mask.data[i] = mask.data[i + 1] = mask.data[i + 2] = 255;
        }
        shine.putImageData(mask, 0, 0);
        this.shine = shine.canvas;
        const random = createSeededRandom('title-debris');
        this.debris = Array.from({ length: 76 }, (_, i) => {
            const a = (i / 76) * Math.PI * 2;
            const v = 0.48 + random() * 1.28;
            return {
                vx: Math.cos(a) * v,
                vy: Math.sin(a) * v - 0.7,
                spin: random() * 9 - 4.5,
                life: 0.45 + random() * 0.72,
                size: 0.036 + random() * 0.068,
            };
        });
    }

    reset() {
        this.fired = -Infinity;
        this.breaksLogo = false;
    }

    launch(
        time: number,
        x: number,
        y: number,
        angle: number,
        tx: number,
        ty: number,
        flight: number,
        breaksLogo: boolean,
    ) {
        this.fired = time;
        this.flight = flight;
        this.heading = angle;
        this.fromX = x;
        this.fromY = y;
        this.targetX = tx;
        this.targetY = ty;
        this.lift = Math.max(0, (ty - y - Math.tan(angle) * (tx - x)) * 0.25);
        this.breaksLogo = breaksLogo;
    }

    title(ctx: CanvasRenderingContext2D, l: TMenuLayout, now: number, pulse: number) {
        const age = (now - this.fired - this.flight) * 0.001;
        ctx.save();
        ctx.translate(l.logoX, l.logoY);
        ctx.scale(l.logoWidth / 1140, l.logoHeight / 490);
        if (!this.breaksLogo || age < 0) {
            ctx.translate(0, -pulse * 3);
            ctx.drawImage(this.logo, 0, 0);
            const gleam = (now % 9200) / 1540;
            if (gleam > 0 && gleam < 1) {
                const x = gleam * 1550 - 190;
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x + 96, 0);
                ctx.lineTo(x - 117, 490);
                ctx.lineTo(x - 213, 490);
                ctx.closePath();
                ctx.clip();
                ctx.globalCompositeOperation = 'screen';
                ctx.globalAlpha = 0.23;
                ctx.drawImage(this.shine, 0, 0);
                ctx.restore();
            }
            if (pulse > 0) {
                ctx.globalCompositeOperation = 'screen';
                ctx.globalAlpha = 0.085 * pulse;
                ctx.drawImage(this.shine, 0, 0);
            }
        } else if (age < 1.1) {
            const ox = ((this.targetX - l.logoX) * 1140) / l.logoWidth;
            const oy = ((this.targetY - l.logoY) * 490) / l.logoHeight;
            for (const plate of this.letters) {
                const dx = plate.x - ox,
                    dy = plate.y - oy;
                const radius = Math.max(90, Math.hypot(dx, dy));
                const t = Math.max(0, age - radius * 0.00014);
                ctx.save();
                ctx.globalAlpha = 1 - smooth((t - 0.35) / 0.48);
                ctx.translate(
                    plate.x + (dx / radius) * t * 870,
                    plate.y + ((dy / radius) * 840 - 590) * t + 1470 * t * t,
                );
                ctx.rotate(plate.spin * t);
                ctx.scale(1 + t * 0.9, 1 + t * 0.9);
                ctx.drawImage(plate.image, -plate.image.width * 0.5, -plate.image.height * 0.5);
                ctx.restore();
            }
        }
        ctx.restore();
    }

    draw(ctx: CanvasRenderingContext2D, l: TMenuLayout, time: number) {
        const elapsed = time - this.fired;
        if (elapsed < 0 || elapsed > this.flight + 1390) return;
        const t = elapsed / this.flight;
        const unit = l.hull;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (elapsed < 175) {
            ctx.save();
            ctx.translate(this.fromX, this.fromY);
            ctx.rotate(this.heading);
            ctx.globalAlpha = 1 - elapsed / 175;
            ctx.drawImage(
                this.material?.heat ?? this.sprites.heat,
                -unit * 0.48,
                -unit * 0.48,
                unit * 0.96,
                unit * 0.96,
            );
            ctx.drawImage(
                this.material?.flame ?? this.sprites.flame,
                0,
                -unit * 0.13,
                unit * 0.44,
                unit * 0.26,
            );
            ctx.restore();
        }
        // Трасса зависит от времени с момента выстрела, а не от частоты кадров.
        const dx = this.targetX - this.fromX,
            dy = this.targetY - this.fromY;
        const d = Math.max(2, unit * 0.024);
        for (let i = 0; i < 24; i++) {
            const p = t - i * 0.024;
            if (p < 0 || p > 1) continue;
            const x = this.fromX + dx * p,
                y = this.fromY + dy * p - 4 * this.lift * p * (1 - p);
            ctx.globalAlpha = clamp01(1 - i * 0.044) * (1 - smooth((t - 1) * 3));
            ctx.drawImage(this.sprites.light, x - 4 * d, y - 4 * d, 8 * d, 8 * d);
            ctx.fillStyle = i % 2 ? '#ffbf2c' : '#fff79a';
            ctx.fillRect(Math.round(x - d / 2), Math.round(y - d / 2), d, d);
            if (!i) {
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(Math.atan2(dy - 4 * this.lift * (1 - 2 * p), dx));
                const round = this.material?.rounds?.burst;
                if (round) ctx.drawImage(round.sprite, -3.15 * d, -1.7 * d, 6.3 * d, 3.4 * d);
                else
                    ctx.drawImage(
                        this.sheet,
                        ...HERO_ATLAS.shell,
                        -3.15 * d,
                        -1.7 * d,
                        6.3 * d,
                        3.4 * d,
                    );
                ctx.restore();
            }
        }
        ctx.restore();
        if (t >= 1)
            this.blast(ctx, (elapsed - this.flight) / 1000, unit * (this.breaksLogo ? 1.52 : 0.69));
    }

    private blast(ctx: CanvasRenderingContext2D, age: number, size: number) {
        const x = this.targetX,
            y = this.targetY;
        ctx.save();
        ctx.translate(x, y);
        if (this.material && !this.breaksLogo) {
            this.material.burst(ctx, age, size * 0.66, 'burst', false, false);
            ctx.restore();
            return;
        }
        for (let i = 0; i < 4; i++) {
            ctx.globalAlpha = 0.62 * smooth(age * 4) * (1 - smooth(age - 0.25));
            const s = size * (0.35 + age * 0.64);
            ctx.drawImage(
                this.sprites.smoke[i % 3],
                (i - 2) * s * 0.5,
                -s * (1 + age * 0.35),
                s,
                s,
            );
        }
        if (age < 0.64) {
            const k = size * (0.41 + smooth(age * 7)) * (1 - age * 0.74);
            ctx.globalAlpha = 1 - smooth(age * 1.6);
            ctx.drawImage(this.sprites.heat, -k, -k * 1.4, 2 * k, 2 * k);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
                this.sprites.fire[Math.floor(15 * age)],
                -k * 0.65,
                -k * 0.84,
                k * 1.3,
                k * 1.03,
            );
            ctx.fillStyle = '#fffcc5';
            ctx.globalAlpha = 1 - smooth(age * 6);
            ctx.fillRect(-k * 0.23, -k * 0.22, k * 0.46, k * 0.28);
        }
        for (let i = 0; i < this.debris.length; i++) {
            const p = this.debris[i];
            if (age > p.life) continue;
            const px = p.vx * age * size,
                py = (p.vy * age + 1.94 * age * age) * size;
            ctx.globalAlpha = 1 - smooth(age / p.life);
            if (i % 5 === 0) {
                const [sx, sy, sw, sh] = ROCKS[i % 3],
                    s = size * p.size;
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(p.spin * age);
                ctx.drawImage(this.sheet, sx, sy, sw, sh, -s / 2, -s / 2, s, s);
                ctx.restore();
            } else {
                ctx.fillStyle = i % 2 ? '#ff8b1f' : '#fff88e';
                ctx.fillRect(px, py, size * 0.022, size * 0.016);
            }
        }
        ctx.restore();
    }
}
