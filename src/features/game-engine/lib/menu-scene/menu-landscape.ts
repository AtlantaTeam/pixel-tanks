import { createSeededRandom } from '@/shared/lib/random';
import { computeSceneLight } from '../scene-light';
import { makeSky, SKY } from '../wow/sky-layer';
import { TerrainLayer } from '../wow/terrain-layer';
import { WindLayer } from '../wow/wind-layer';
import { halo, surface } from '../wow/pixel-art';
import { ridgeHeights, type TMenuLayout } from './composition';

const SEED = 3;
const BREEZE = 0.007;
const GRASSES = ['#314010', '#596d0f', '#83ab16', '#b8e539', '#d6f445'];
const LIGHTS = ['#ffa631', '#ffe994', '#b2f6ff', '#fa678c'];

export class MenuLandscape {
    readonly heights: number[];
    private readonly sky: HTMLCanvasElement;
    private readonly ground: HTMLCanvasElement;
    private readonly wind: WindLayer;
    private readonly haze = halo('#3afcc9');
    private readonly glow = halo('#fc74ff');
    private readonly firefly = halo('#fff145');
    private readonly grass;
    private readonly lights;
    private readonly sparks;
    private readonly beams;
    private readonly station: HTMLCanvasElement;

    constructor(
        private readonly layout: TMenuLayout,
        sheet: HTMLImageElement,
        reduced: boolean,
    ) {
        const { width: w, height: h, ridge, hull, playerX, portrait } = layout;
        const rng = createSeededRandom('ridge-concert');
        const scene = computeSceneLight(SEED);
        // Луна остаётся вне литых букв и силуэта леса.
        const zone = {
            top: Math.round(h * 0.055),
            height: Math.round(h * (portrait ? 0.8 : 0.93)),
        };
        scene.celestial = {
            ...scene.celestial,
            xFrac: portrait ? 0.81 : 0.858,
            yFrac: portrait ? 0.166 : 0.285,
            radiusFrac: portrait ? 0.032 : 0.047,
        };
        this.sky = makeSky(SEED, w, h, zone, scene);
        this.wind = new WindLayer(SEED, reduced, true, sheet, SKY.night.cloud);
        this.wind.resize(w, zone);
        this.heights = ridgeHeights(layout);
        const ground = surface(w, h);
        new TerrainLayer(sheet, scene, 83, undefined, reduced).draw(
            ground,
            w,
            h,
            {
                heights: this.heights,
                fallingFrom: -1,
                fallingTo: -1,
                darkenCraters() {},
            },
            0.37,
        );
        // Порода быстро теряет свет в глубине, как на обложке.
        const shade = ground.createLinearGradient(0, ridge, 0, h);
        shade.addColorStop(0, '#09061b00');
        shade.addColorStop(0.52, '#0806198c');
        shade.addColorStop(1, '#040412f8');
        ground.globalCompositeOperation = 'source-atop';
        ground.fillStyle = shade;
        ground.fillRect(0, ridge, w, h - ridge);
        this.ground = ground.canvas;

        const unit = Math.max(1, Math.round(hull / 150));
        this.grass = Array.from({ length: Math.floor(w / (2.4 * unit)) }, () => {
            const x = Math.floor(rng() * w);
            const near = Math.abs(Math.min(x, w - x) - playerX) < hull * 0.46;
            return {
                x,
                y: h - this.heights[x] + unit,
                size: unit,
                height: Math.round((near ? 2 : 3 + rng() ** 2 * 9) * unit),
                color: GRASSES[Math.floor(rng() * 5)],
            };
        });
        this.sparks = Array.from({ length: Math.round(w / 17) + 14 }, () => ({
            x: rng() * w,
            y: rng(),
            drift: rng() * 0.07 + 0.025,
            size: unit * (rng() + 0.5),
            phase: rng() * 6.28,
        }));
        this.lights = Array.from({ length: Math.floor(w * 0.12) }, () => {
            const x = rng() * w;
            const y = ridge - h * (0.059 + 0.034 * Math.sin((x / w) * 11) - 0.08 * rng());
            return {
                x: Math.round(x),
                y: Math.round(y),
                size: unit * (rng() < 0.84 ? 1 : 2),
                color: LIGHTS[Math.floor(rng() * LIGHTS.length)],
            };
        });
        // Ещё один план перед склонами. Огни на фермах прожекторов
        // замыкают дугу посередине, концы тросов спрятаны под гребнями.
        const station = surface(w, h);
        const deck = ridge + Math.round(h * 0.06);
        station.fillStyle = '#0c1230';
        station.fillRect(0, deck, w, h - deck);
        for (let i = 0; i < 4; i++) {
            const cx = Math.round(w * (0.21 + 0.195 * i));
            const beam = i < 2 ? '#66ffe5' : '#eda0ff';
            for (let step = 0; step < deck - ridge; step += 8 * unit) {
                station.fillStyle = '#151b3d';
                station.fillRect(cx - 6 * unit, ridge + step, 12 * unit, 2 * unit);
                for (let j = 0; j < 8; j++) {
                    station.fillRect(cx + (j - 4) * unit, ridge + step + j * unit, 2 * unit, unit);
                    station.fillRect(cx + (4 - j) * unit, ridge + step + j * unit, 2 * unit, unit);
                }
            }
            station.fillStyle = '#0c1030';
            station.fillRect(cx - 6 * unit, ridge, 2 * unit, deck - ridge);
            station.fillRect(cx + 4 * unit, ridge, 2 * unit, deck - ridge);
            station.fillRect(cx - 8 * unit, ridge - 2 * unit, 16 * unit, 5 * unit);
            station.fillStyle = beam;
            station.fillRect(cx - 6 * unit, ridge - 2 * unit, 5 * unit, 2 * unit);
            station.fillRect(cx + unit, ridge - 2 * unit, 5 * unit, 2 * unit);
            if (i === 3) continue;
            for (let j = 0; j < w * 0.195; j++) {
                const y =
                    ridge + Math.round((0.013 + 0.026 * Math.sin((Math.PI * j) / (w * 0.195))) * h);
                station.fillStyle = '#101634';
                station.fillRect(cx + j, y, 2, 2);
                if (j % (7 * unit) === 0) {
                    station.fillStyle = j % (14 * unit) ? '#ffcd72' : beam;
                    station.fillRect(cx + j, y + 1, unit * 2, unit * 2);
                }
            }
        }
        this.station = station.canvas;
        this.beams = Array.from({ length: 8 }, (_, i) => {
            const x = w * (0.21 + Math.floor(i / 2) * 0.195);
            const ink = i < 4 ? '#39ffb8' : '#dd69ff';
            const ray = surface(112, 384);
            const grad = ray.createLinearGradient(0, 0, 0, 384);
            grad.addColorStop(0, ink + '00');
            grad.addColorStop(0.58, ink + '66');
            grad.addColorStop(1, ink + 'e3');
            ray.fillStyle = grad;
            ray.beginPath();
            ray.moveTo(0, 0);
            ray.lineTo(112, 0);
            ray.lineTo(58, 384);
            ray.lineTo(54, 384);
            ray.fill();
            return { image: ray.canvas, x, angle: i % 2 ? 0.28 : -0.24, phase: i * 3.94 };
        });
    }

    background(ctx: CanvasRenderingContext2D, time: number, pulse: number) {
        const { width: w, height: h, ridge, playerX: x, hull } = this.layout;
        this.wind.advance(time, BREEZE);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.sky, -16, -16);
        this.wind.drawClouds(ctx);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.27 + pulse * 0.14;
        ctx.drawImage(this.haze, x - hull * 1.72, ridge - hull * 1.64, hull * 3.44, hull * 2.35);
        ctx.drawImage(
            this.glow,
            w - x - hull * 1.72,
            ridge - hull * 1.64,
            hull * 3.44,
            hull * 2.35,
        );
        for (const beam of this.beams) {
            ctx.save();
            ctx.globalAlpha = 0.2 + pulse * 0.16;
            ctx.translate(beam.x, ridge + 2);
            ctx.rotate(beam.angle + Math.sin(beam.phase + time * 0.00048) * 0.3);
            ctx.drawImage(beam.image, -h * 0.075, -h * 0.68, h * 0.15, h * 0.68);
            ctx.restore();
        }
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        for (const p of this.lights) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size * 2, p.size);
        }
        ctx.restore();
        ctx.drawImage(this.station, 0, 0);
    }

    foreground(ctx: CanvasRenderingContext2D, time: number, pulse: number) {
        const { width: w, height: h } = this.layout;
        ctx.drawImage(this.ground, 0, 0);
        const breeze = 0.4 + 0.2 * Math.sin(time * 0.00115);
        for (const blade of this.grass) {
            ctx.fillStyle = blade.color;
            const lift = blade.height * (1 + 0.1 * pulse);
            const tilt = (breeze + 0.28 * Math.sin(time * 0.003 + blade.x * 0.047)) * lift;
            ctx.fillRect(blade.x, blade.y - lift * 0.54, blade.size, lift * 0.55);
            ctx.fillRect(
                Math.round(blade.x + tilt * 0.5),
                Math.round(blade.y - lift * 0.8),
                blade.size,
                lift * 0.42,
            );
            ctx.fillRect(
                Math.round(blade.x + tilt),
                Math.round(blade.y - lift),
                blade.size,
                lift * 0.32,
            );
        }
        ctx.save();
        for (const p of this.sparks) {
            const x = (p.x + time * p.drift * 0.56) % w;
            const y =
                h -
                this.heights[Math.floor(x)] -
                p.y * h * 0.206 +
                7 * Math.sin(p.phase + time * 0.0015);
            ctx.globalAlpha = 0.34 + 0.29 * Math.sin(time * 0.002 + p.phase) + pulse * 0.18;
            ctx.drawImage(this.firefly, x - 6 * p.size, y - 6 * p.size, 12 * p.size, 12 * p.size);
            ctx.fillStyle = '#fffd9a';
            ctx.fillRect(Math.round(x), Math.round(y), p.size, p.size);
        }
        ctx.restore();
    }
}
