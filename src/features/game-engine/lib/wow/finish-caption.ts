import type { TLocale } from '@/shared/model';
import type { TArenaZone } from '../arena-insets';
import { KNOCKOUT_MS } from './knockout';
import { FIELD } from './field.messages';
import { surface } from './pixel-art';
import { paintPortrait, type TTankArt } from './tank-art';
import type { TExpression } from './tank-face';
import type { TWorldArt } from './worlds/t-world-art';

const WIDTH = 670;
const HEIGHT = 202;
const INK = '#0b0716';

/** Под занавес подбитый экипаж получает последнее слово. Кадр занимает
 * освободившееся место палубы, не перекрывая ни корону, ни падение башни. */
export class FinishCaption {
    private readonly frame = surface(WIDTH, HEIGHT);
    private readonly portrait = surface(336, 216);
    private expression?: TExpression;
    private ready = false;

    constructor(private readonly world?: TWorldArt) {}

    private print(enemy: boolean, locale: TLocale, draw: boolean) {
        const ctx = this.frame;
        const color = enemy ? '#b54bff' : '#89e742';
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(32, 12);
        ctx.lineTo(WIDTH - 4, 2);
        ctx.lineTo(WIDTH - 28, HEIGHT - 16);
        ctx.lineTo(5, HEIGHT - 3);
        ctx.closePath();
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.clip();
        ctx.fillStyle = '#ffffe6';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.transform(1, -0.018, -0.15, 1, 0, 0);
        ctx.fillStyle = INK;
        ctx.fillRect(40, 20, 624, 171);
        ctx.fillStyle = color;
        ctx.fillRect(45, 25, 614, 161);
        const focus = enemy ? WIDTH - 135 : 168;
        // Крупные лучи расходятся от глаза. Чёрная растровая точка
        // незаметно сходит на нет к светлой части с репликой.
        ctx.save();
        ctx.beginPath();
        ctx.rect(45, 25, 614, 161);
        ctx.clip();
        ctx.translate(focus, 100);
        for (let i = 0; i < 32; i++) {
            ctx.rotate(Math.PI / 16);
            ctx.fillStyle = i % 2 ? '#0c092757' : '#fff5b34d';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(620, -24);
            ctx.lineTo(620, 7);
            ctx.fill();
        }
        ctx.restore();
        const x = enemy ? 228 : 478;
        ctx.fillStyle = INK;
        ctx.fillRect(x - 171, 31, 342, 153);
        ctx.fillStyle = '#fffde6';
        ctx.fillRect(x - 166, 36, 332, 141);
        ctx.restore();
        ctx.save();
        ctx.translate(x - 16, 102);
        ctx.rotate(-0.027);
        ctx.font = 'italic 950 43px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = INK;
        const message = draw ? FIELD.tie : enemy ? FIELD.turret : FIELD.warming;
        const line = !draw && this.world ? this.world.closing(enemy, locale) : message[locale];
        const [upper, lower] = line.split('\n');
        ctx.fillText(upper, 0, -9, 287);
        ctx.fillText(lower, 0, 38, 287);
        ctx.restore();
        this.ready = true;
    }

    draw(
        ctx: CanvasRenderingContext2D,
        art: TTankArt,
        age: number,
        zone: TArenaZone,
        width: number,
        height: number,
        locale: TLocale,
        draw: boolean,
    ) {
        if (age < 1270) return;
        const space = height - zone.top - zone.height;
        if (space < 76) return;
        const { enemy } = art;
        if (!this.ready) this.print(enemy, locale, draw);
        const expression = age < 1580 ? 'dazed' : enemy ? 'alarm' : age < 2020 ? 'glance' : 'aim';
        if (expression !== this.expression) {
            paintPortrait(this.portrait, art, expression);
            this.expression = expression;
        }
        const u = Math.min(1, (age - 1270) / 245);
        const ratio = ctx.canvas.width / width;
        const scale = Math.min(1, (width - 12) / WIDTH, (space - 12) / HEIGHT);
        const x = (width - WIDTH * scale) / 2 + (enemy ? 1 : -1) * (1 - u) ** 3 * width;
        const y = height - (space + HEIGHT * scale) / 2;
        ctx.save();
        ctx.globalAlpha = Math.min(1, Math.max(0, (KNOCKOUT_MS - age) / 160));
        ctx.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.frame.canvas, 0, 0);
        ctx.beginPath();
        ctx.moveTo(40, 25);
        ctx.lineTo(654, 15);
        ctx.lineTo(630, 174);
        ctx.lineTo(16, 186);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(this.portrait.canvas, enemy ? 384 : 6, 21, 266, 171);
        ctx.restore();
    }
}
