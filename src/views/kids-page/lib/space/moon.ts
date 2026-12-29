import { createSeededRandom, type TSeededRandom } from '@/shared/lib/random';
import { clamp, craterScale, dune, HEAL_MS, type TKidShot } from '../../model/kids-game';
import { oval } from '../drawing';

type TContext = CanvasRenderingContext2D;

function crater(ctx: TContext, x: number, y: number, r: number, deep: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    oval(ctx, -0.02, 0.13, 1.16, 0.39, '#4e4e9a43');
    oval(ctx, 0, 0.04, 1, 0.36, deep ? '#abc3ff' : '#f1e7ff');
    oval(ctx, 0, -0.035, 1, 0.35, deep ? '#7887d2' : '#b4c6ff');
    oval(ctx, 0, -0.033, 0.886, 0.283, deep ? '#393473' : '#7172c1');
    oval(ctx, -0.039, 0.037, 0.797, 0.195, deep ? '#5556a2' : '#919ce1');
    oval(ctx, -0.22, 0.103, 0.436, 0.096, deep ? '#737aca' : '#b6bdf1');
    oval(ctx, -0.46, -0.343, 0.292, 0.039, '#fff0f8ab', -0.17);
    ctx.restore();
}

function rock(ctx: TContext, x: number, y: number, r: number, rand: TSeededRandom) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r * (0.53 + rand() * 0.47), r * (0.35 + rand() * 0.51));
    oval(ctx, 0.23, 0.04, 1.14, 0.246, '#372d7766');
    ctx.fillStyle = '#595da6';
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(-0.65, -0.96);
    ctx.lineTo(0.39, -1.15);
    ctx.lineTo(0.74, -0.7);
    ctx.lineTo(1, 0.07);
    ctx.lineTo(-0.46, 0.19);
    ctx.fill();
    ctx.fillStyle = '#bab9f9';
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(-0.65, -0.96);
    ctx.lineTo(0.39, -1.15);
    ctx.lineTo(-0.086, -0.59);
    ctx.lineTo(0, 0.09);
    ctx.fill();
    ctx.fillStyle = '#ffe4f9';
    ctx.beginPath();
    ctx.moveTo(-0.91, -0.27);
    ctx.lineTo(-0.65, -0.96);
    ctx.lineTo(0.39, -1.15);
    ctx.lineTo(-0.086, -0.7);
    ctx.fill();
    ctx.restore();
}

function geode(ctx: TContext, x: number, y: number, size: number, right: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(right ? -size : size, size);
    oval(ctx, 0, 0, 0.94, 0.166, '#4e4d9d77');
    for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(i === 0 ? -0.1 : i === 1 ? -0.31 : 0.25, 0);
        const scale = i === 0 ? 1 : i === 1 ? 0.6 : 0.725;
        ctx.scale(scale, scale);
        ctx.rotate(i === 0 ? -0.09 : i === 1 ? -0.55 : 0.56);
        const purple = right ? i !== 2 : i === 1;
        ctx.beginPath();
        ctx.moveTo(-0.24, 0);
        ctx.lineTo(-0.32, -1.21);
        ctx.lineTo(0.023, -1.69);
        ctx.lineTo(0.33, -1.186);
        ctx.lineTo(0.239, -0.038);
        ctx.lineTo(0, 0.062);
        ctx.closePath();
        ctx.fillStyle = purple ? '#9850d8' : '#2689cb';
        ctx.fill();
        ctx.strokeStyle = '#e2e7ff';
        ctx.lineWidth = 0.041;
        ctx.stroke();
        ctx.fillStyle = purple ? '#eb82ff' : '#55e7ef';
        ctx.beginPath();
        ctx.moveTo(-0.24, 0);
        ctx.lineTo(-0.32, -1.21);
        ctx.lineTo(0.023, -1.69);
        ctx.lineTo(0.09, -1.05);
        ctx.lineTo(0, 0.062);
        ctx.fill();
        ctx.fillStyle = purple ? '#ffdbff' : '#edfff8';
        ctx.beginPath();
        ctx.moveTo(-0.32, -1.21);
        ctx.lineTo(0.023, -1.69);
        ctx.lineTo(0.33, -1.186);
        ctx.lineTo(0.09, -1.05);
        ctx.fill();
        ctx.fillStyle = '#fffdffbe';
        ctx.beginPath();
        ctx.moveTo(-0.32, -1.21);
        ctx.lineTo(-0.151, -1.142);
        ctx.lineTo(-0.096, -0.246);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
}

export function paintMoon(ctx: TContext, w: number, h: number, variant: number) {
    const random = createSeededRandom('moon-' + variant);
    const unit = Math.min(w, h);
    // Дальний край кратера и пыль на горизонте видны между стартовыми площадками.
    ctx.save();
    const arc = ctx.createLinearGradient(0, h * 0.49, 0, h * 0.72);
    arc.addColorStop(0, '#ffb8ec');
    arc.addColorStop(0.41, '#8e82eb');
    arc.addColorStop(1, '#6152ba');
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 112; i++) {
        const x = i / 112;
        const y = 0.545 + 0.098 * (x - 0.44) ** 2 + Math.sin(x * 22) * 0.014 + random() * 0.008;
        ctx.lineTo(w * x, h * y);
    }
    ctx.lineTo(w, h);
    ctx.fillStyle = arc;
    ctx.fill();
    ctx.strokeStyle = '#ffdbfb8f';
    ctx.lineWidth = unit * 0.005;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, h * 0.535);
    ctx.quadraticCurveTo(w * 0.3, h * 0.663, w, h * 0.564);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fillStyle = '#5e59bd85';
    ctx.fill();
    for (let j = 0; j < 28; j++) {
        const x = random() * w;
        oval(
            ctx,
            x,
            h * (0.565 + random() * 0.118),
            random() * unit * 0.058,
            unit * 0.005,
            '#524fa92e',
        );
    }

    const shade = ctx.createLinearGradient(0, h * 0.59, w * 0.04, h);
    shade.addColorStop(0, '#fff4fc');
    shade.addColorStop(0.096, '#ddd8ff');
    shade.addColorStop(0.264, '#bfcbff');
    shade.addColorStop(0.535, '#a5aff0');
    shade.addColorStop(0.79, '#898cd5');
    shade.addColorStop(1, '#6766b4');
    ctx.beginPath();
    ctx.moveTo(-unit, h * 2);
    for (let x = -unit * 0.1; x <= w + unit * 0.1; x += 2) ctx.lineTo(x, h * dune(x / w));
    ctx.lineTo(w + unit, h * 2);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.clip();
    ctx.lineWidth = unit * 0.024;
    ctx.strokeStyle = '#ffffff7a';
    ctx.stroke();
    ctx.lineWidth = unit * 0.011;
    ctx.strokeStyle = '#fff4c9';
    ctx.stroke();
    // Литые языки лунной пыли повторяют объём светлых уступов.
    for (let j = 0; j < 7; j++) {
        ctx.beginPath();
        const y = h * (0.616 + j * 0.074 + random() * 0.024);
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.34, y - h * 0.185, w * 0.31, y + h * 0.213, w, y - h * 0.023);
        ctx.bezierCurveTo(w * 0.31, y + h * 0.258, w * 0.34, y - h * 0.103, 0, y + h * 0.059);
        ctx.fillStyle = j % 2 ? '#f5f4ff20' : '#565bab18';
        ctx.fill();
    }
    for (let i = 0; i < Math.min(7000, (w * h) / 100); i++) {
        const x = random() * w,
            y = h * (0.603 + random() * 0.397);
        const r = 0.23 + random() ** 3 * 1.35;
        ctx.fillStyle = i % 3 ? '#3d3d9b21' : '#fff6fb80';
        ctx.fillRect(x, y, r * 1.64, r);
    }
    for (let i = 0; i < 64; i++) {
        const x = random(),
            y = 0.628 + random() * 0.392;
        if (y < dune(x) + 0.029) continue;
        if (Math.abs(x - 0.122) < 0.135 && Math.abs(y - 0.785) < 0.09) continue;
        if (Math.abs(x - 0.821) < 0.12 && Math.abs(y - 0.874) < 0.071) continue;
        const r = Math.min(w * 0.037, h * 0.053) * (0.12 + random() ** 4);
        crater(ctx, x * w, y * h, r, y > 0.81);
    }
    crater(ctx, 0.122 * w, 0.785 * h, 0.116 * unit, false);
    crater(ctx, 0.821 * w, 0.874 * h, 0.092 * unit, true);
    crater(ctx, 0.324 * w, 0.979 * h, 0.103 * unit, true);
    crater(ctx, 0.755 * w, 0.696 * h, 0.055 * unit, false);
    crater(ctx, 0.962 * w, 0.995 * h, 0.18 * unit, true);
    for (let i = 0; i < 39; i++) {
        const x = random(),
            y = 0.631 + random() * 0.398;
        if (y > dune(x) + 0.024)
            rock(ctx, x * w, y * h, unit * (0.003 + random() ** 3 * 0.017), random);
    }
    for (let side = 0; side < 2; side++) {
        const x = side ? 0.941 : 0.059;
        const y = Math.max(0.705, dune(x) + 0.054) * h;
        geode(ctx, x * w, y, unit * 0.053, side === 1);
        rock(ctx, x * w - unit * 0.019, y + unit * 0.009, unit * 0.029, random);
        rock(ctx, x * w + unit * 0.011, y + unit * 0.008, unit * 0.02, random);
    }
    ctx.restore();
}

export function moonDust(
    ctx: TContext,
    shots: readonly TKidShot[],
    now: number,
    w: number,
    h: number,
    size: number,
    reduced: boolean,
) {
    for (const s of shots) {
        const age = now - s.start - s.duration;
        if (s.hit || age < 0 || age >= HEAL_MS || s.toY < dune(s.toX) - 0.02) continue;
        const x = s.toX * w,
            y = s.toY * h;
        const r = craterScale(age) * size * 0.318;
        if (r < 0.6) continue;
        crater(ctx, x, y, r, true);
        if (reduced || age > 1950) continue;
        const t = clamp(age / 1950);
        ctx.save();
        ctx.globalAlpha *= 1 - t * t;
        for (let i = 0; i < 7; i++) {
            const l = (i - 3) / 3;
            const py =
                y -
                r * 4 * t * (1 - t) * (1.33 - 0.55 * l * l + 0.231 * Math.sin(i * 3.1 + s.color));
            oval(
                ctx,
                x + l * r * (1 + t * 1.54),
                py,
                r * 0.096,
                r * 0.083,
                i % 2 ? '#a3a2f3' : '#fffad6',
            );
        }
        ctx.restore();
    }
}
