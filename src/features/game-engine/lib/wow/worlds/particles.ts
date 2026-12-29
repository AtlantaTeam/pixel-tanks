import { createSeededRandom } from '@/shared/lib/random';
import { surface } from '../pixel-art';
import { ellipse, ramp } from './illustration';

export function haze(color: string, shade: string) {
    return Array.from({ length: 3 }, (_, j) => {
        const c = surface(48, 48);
        const rng = createSeededRandom('dust-' + j);
        const fill = ramp(c, 7, 40, color, shade);
        for (let i = 0; i < 60; i++) {
            const x = rng() - 0.5,
                y = rng() - 0.5;
            const size = 12 * (1.12 - Math.min(1, Math.hypot(x, y) * 1.62));
            c.globalAlpha = 0.07 + rng() * 0.13;
            ellipse(c, 24 + x * 36, 24 + y * 36, size, size, fill);
        }
        return c.canvas;
    });
}

export function plume(color: string, tint: string) {
    const c = surface(48, 23);
    const rng = createSeededRandom('ignition');
    for (let i = 0; i < 23; i++) {
        const d = Math.abs(11 - i);
        const size = Math.round((15 + rng() * 32) * (1 - d / 12));
        c.fillStyle = color;
        c.fillRect(0, i, size, 1);
        c.fillStyle = tint;
        c.fillRect(1, i, size * 0.61, 1);
        if (d <= 5) {
            c.fillStyle = '#fffeee';
            c.fillRect(1, i, size * 0.42, 1);
        }
    }
    return c.canvas;
}

/** Пиксельный фронт ударной волны. Сохраняем в спрайт до начала боя. */
export function ring(color: string) {
    const c = surface(184, 184);
    const fill = c.createRadialGradient(92, 92, 0, 92, 92, 92);
    fill.addColorStop(0, color + '00');
    fill.addColorStop(0.71, color + '00');
    fill.addColorStop(0.842, color + '55');
    fill.addColorStop(0.867, '#fffaf7');
    fill.addColorStop(0.89, color + '9b');
    fill.addColorStop(1, color + '00');
    c.fillStyle = fill;
    c.fillRect(0, 0, 184, 184);
    return c.canvas;
}
