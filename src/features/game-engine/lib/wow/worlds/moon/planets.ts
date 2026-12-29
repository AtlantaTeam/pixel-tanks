import { createSeededRandom } from '@/shared/lib/random';
import type { TSkyPresetId } from '../../../sky-preset';
import { surface } from '../../pixel-art';
import { clamp, noiseMap } from '../illustration';

// Тень на кольцах и их проекция на газовый гигант считаются в системе
// планеты. Ближняя дуга проходит перед диском, дальняя исчезает за ним.
export function planet(earth: boolean, sky: TSkyPresetId) {
    const r = earth ? 56 : 85;
    const rx = earth ? 61 : 178;
    const ry = r + 6;
    const ctx = surface(rx * 2, ry * 2);
    const img = ctx.createImageData(rx * 2, ry * 2);
    const d = img.data;
    const random = createSeededRandom(earth ? 'space::home' : 'space::rings');
    const noise = noiseMap(earth ? 'atlantic' : 'storm');
    const tilt = 0.278;
    const blue = sky === 'sunset';
    for (let j = -ry; j < ry; j++) {
        for (let i = -rx; i < rx; i++) {
            const offset = ((j + ry) * rx * 2 + i + rx) * 4;
            const x = i / r,
                y = j / r;
            const rr = x * x + y * y;
            const disk = rr <= 1;
            const ring = Math.sqrt(x * x + (y / tilt) ** 2);
            const band =
                !earth &&
                ring > 1.17 &&
                ring < 2.043 &&
                (!disk || y > 0) &&
                (ring < 1.6 || ring > 1.66) &&
                (ring < 1.896 || ring > 1.949);
            if (!band && !disk && rr > 1.115) continue;
            let red = 0,
                green = 0,
                cyan = 0,
                alpha = 1;
            const grain = (random() - 0.5) * 8;
            if (band) {
                const phase = (Math.floor(ring * 105) + 71) % 109;
                const line = Math.sin(phase * 47);
                const lit = x > 0.27 && y < 0 && y > -0.395 && x < 1.74 ? 0.23 : 0.96;
                const bright =
                    ring > 1.94 ||
                    ring < 1.21 ||
                    Math.abs(ring - 1.6) < 0.055 ||
                    Math.abs(ring - 1.73) < 0.01;
                const a = (bright ? 1.26 : 0.73 + 0.12 * line + 0.09 * Math.sin(ring * 43)) * lit;
                red = (blue ? 147 : 284) * a + 14;
                green = (blue ? 213 : 193) * a + 14;
                cyan = (blue ? 271 : 113) * a + 36;
                alpha = ring < 1.21 || ring > 1.94 ? 0.79 : 1;
            } else if (disk) {
                const z = Math.sqrt(1 - rr);
                const facing = -0.36 * x - 0.84 * y + 0.32 * z;
                const sun = clamp(0.17 + facing * 1.12);
                const rim = clamp(1 - 5 * z);
                const light = 0.06 + Math.floor(sun * 12) * 0.08;
                if (earth) {
                    const lon = Math.atan2(x, z) * 3.3;
                    const lat = Math.asin(y) * 3.3;
                    const broad = noise(lon + 16.8, lat + 7.13);
                    const high = noise(lon * 4, lat * 4);
                    const land =
                        broad + 0.3 * (high - 0.5) + 0.12 * (noise(x * 32, y * 35) - 0.5) > 0.557;
                    const cloud =
                        noise(lon * 1.23 + 24, lat * 3.1 + 0.45 * Math.sin(lon * 3)) + 0.39 * high;
                    const ice = Math.abs(y) > 0.88 + 0.055 * high;
                    let a = land ? 85 : 29,
                        b = land ? 211 : 131,
                        c = land ? 142 : 246;
                    if (cloud > 0.9 || ice) {
                        a = 215;
                        b = 248;
                        c = 255;
                    } else if (cloud > 0.8) {
                        a += 73;
                        b += 52;
                    }
                    red = a * light + 7;
                    green = b * light + 17;
                    cyan = c * light + 43;
                    if (land && sun < 0.25 && random() < 0.11) {
                        red += 185;
                        green += 107;
                        cyan += 29;
                    }
                    green += rim * 168;
                    cyan += rim * 213;
                    red += rim * 85;
                } else {
                    const u = x + z * 0.29;
                    const v =
                        y + 0.069 * Math.sin(2.6 * x + 1.25) * z + 0.045 * noise(u * 6, y * 6);
                    const eddy = noise(u * 3.2, v * 24);
                    const grainBand = noise(u * 12, v * 52);
                    const storm = Math.exp(-((x + 0.4) ** 2 * 30 + (y + 0.13) ** 2 * 180));
                    const b = clamp(
                        0.13 +
                            0.32 * Math.sin(v * 17 + 2) +
                            0.55 * eddy +
                            0.17 * grainBand +
                            0.49 * storm,
                    );
                    const shadow = y > -0.13 * z - 0.038 && y < -0.059 * z - 0.022 ? 0.58 : 1;
                    const a = light * shadow;
                    red = (blue ? 60 + 137 * b : 245 + 49 * b) * a + 26 + rim * 180;
                    green = (blue ? 166 + 85 * b : 94 + 127 * b) * a + 9 + rim * 102;
                    cyan = (blue ? 238 : 46 + 75 * b) * a + 51 + rim * 92;
                    const dusk = clamp(1 - Math.abs(facing + 0.055) * 4);
                    red += dusk * (blue ? 31 : 65);
                    cyan += dusk * 38;
                }
            } else {
                alpha = clamp((1.115 - rr) * 9);
                red = blue || earth ? 78 : 253;
                green = blue || earth ? 199 : 154;
                cyan = blue || earth ? 255 : 154;
            }
            d[offset] = red + grain;
            d[offset + 1] = green + grain;
            d[offset + 2] = cyan + grain;
            d[offset + 3] = 255 * alpha;
        }
    }
    ctx.putImageData(img, 0, 0);
    return ctx.canvas;
}
