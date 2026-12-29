import { resolveLocale } from '@/shared/lib/i18n';
import { getPlayerSettings } from '@/shared/lib/player-settings';
import type { Tank } from '../tank';
import { FIELD } from './field.messages';
import { halo, stamp, surface } from './pixel-art';
import type { TLocale } from '@/shared/model';
import { hullWidth } from './tank-art';
import type { TankMotion } from './tank-motion';

const GOLD = {
    k: '#210c1c',
    y: '#ffcb2b',
    w: '#fffcc2',
    o: '#eb6417',
    s: '#ff9445',
    g: '#d9ff55',
};
function crown(enemy: boolean) {
    const ctx = surface(23, 16);
    stamp(ctx, { ...GOLD, g: enemy ? '#fa8fff' : GOLD.g }, 0, 0, [
        '          kkk',
        '         kkwkk',
        '         kwyyk',
        ' kkk     kkykk     kkk',
        'kkwkk    kwyyk    kkwkk',
        'kwyykk  kwyyook  kkwyyk',
        ' kkyykkkkwyyyokkkkyykk',
        '  kwyyyowwyyyyooyyyok',
        '  kwyyyyyykkkyyyyyyok',
        '  kwwyyyokgggkoyyyyok',
        '   ksyyookgwwkooyyok',
        '   kkkkkkkgggkkkkkkk',
        '  kkwwwwwwkkkwwwwwykk',
        '  kwyyyyyyyyyyyyyysok',
        '  ksssssooooooooooook',
        '   kkkkkkkkkkkkkkkkk',
    ]);
    return ctx.canvas;
}

function star() {
    const ctx = surface(11, 11);
    stamp(ctx, GOLD, 0, 0, [
        '     k',
        '    kwk',
        '    kwk',
        '   kwyyk',
        '  kwwyyok',
        'kkwwwyyyokk',
        '  kwyyyok',
        '   kyyok',
        '    kyk',
        '    kok',
        '     k',
    ]);
    return ctx.canvas;
}

function banner(locale: TLocale) {
    const sheet = surface(98, 36);
    sheet.fillStyle = '#0a0614';
    sheet.fillRect(0, 0, 98, 36);
    sheet.fillStyle = '#c9d6c6';
    sheet.fillRect(3, 3, 92, 30);
    sheet.fillStyle = '#ffffe4';
    sheet.fillRect(3, 3, 92, 25);
    sheet.fillStyle = '#72a83a';
    sheet.fillRect(5, 3, 4, 30);
    sheet.fillStyle = '#13201c';
    sheet.textBaseline = 'middle';
    sheet.textAlign = 'center';
    sheet.font = '950 italic 21px Montserrat, sans-serif';
    sheet.fillText(FIELD.again[locale], 52, 18, 78);
    return sheet.canvas;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Мелкие детали добивания. Все пиксельные рисунки растеризуются один раз. */
export class KnockoutArt {
    private readonly crowns = [crown(false), crown(true)];
    private readonly star = star();
    private readonly light = halo('#ffb324');
    private readonly flags = { ru: banner('ru'), en: banner('en') };
    locale: TLocale = 'ru';

    begin() {
        // Язык могли сменить в паузе уже после создания сцены.
        this.locale = resolveLocale(getPlayerSettings().locale, navigator.languages);
    }

    draw(ctx: CanvasRenderingContext2D, tank: Readonly<Tank>, enemy: boolean, actor: TankMotion) {
        const age = actor.finale;
        if (age < 680) return;
        const w = hullWidth(tank.tankWidth);
        const x = tank.gunpointX;
        const y = tank.gunpointY - actor.lift * w;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (!actor.wrecked) {
            const rise = clamp((age - 800) / 450);
            const settle = Math.sin(Math.PI * rise);
            const cx = x + w * (enemy ? -0.07 : 0.07);
            const cy = y - w * (0.32 + rise * 0.33 + 0.21 * settle);
            const r = w * (0.3 + 0.066 * settle) * rise;
            ctx.globalAlpha = rise * 0.71;
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(this.light, cx - 2.7 * r, cy - 2.2 * r, 5.4 * r, 4.4 * r);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = rise;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((enemy ? -1 : 1) * (0.13 + 0.32 * settle));
            ctx.drawImage(this.crowns[enemy ? 1 : 0], -r, -0.7 * r, 2 * r, 1.4 * r);
            ctx.restore();
            for (let i = 0; i < 10; i++) {
                const f = clamp((age - 820 - (i % 3) * 115) / 1320);
                const d = w * Math.sin(Math.PI * f) * (i % 2 ? 0.24 : 0.15);
                if (d < 1) continue;
                const angle = 0.74 * i;
                const distance = w * (0.34 + 0.74 * f);
                const px = cx + Math.cos(angle) * distance;
                const py = cy + Math.sin(angle) * distance * 0.68 + w * 0.34 * (f - 0.8);
                ctx.drawImage(this.star, px - d / 2, py - d / 2, d, d);
            }
        } else if (age > 1380) {
            // После второго стука башни вместо капитуляции — вызов на реванш.
            const raise = enemy ? 0 : clamp((age - 1740) / 270);
            const stagger = 1 - raise;
            ctx.globalAlpha = stagger;
            for (let i = 0; i < 3; i++) {
                const angle = (i * Math.PI * 2) / 3 + age * 0.009;
                const px = x + actor.turretX + Math.cos(angle) * w * 0.32;
                const py = y + actor.turretY + (Math.sin(angle) * 0.065 - 0.38) * w;
                ctx.drawImage(this.star, px - w * 0.09, py - w * 0.09, w * 0.18, w * 0.18);
            }
            if (raise) {
                ctx.globalAlpha = 1;
                ctx.translate(x + w * 0.18, y - w * 0.12);
                ctx.rotate(0.06 + Math.sin(age * 0.018) * (1 - raise) * 0.18);
                const h = w * (raise * 0.85 + Math.sin(raise * Math.PI) * 0.21);
                const width = Math.max(48, w * 1.07) * raise;
                ctx.fillStyle = '#0d0a14';
                ctx.fillRect(-2, -h, 4, h);
                ctx.fillStyle = '#e3ece1';
                ctx.fillRect(0, -h, 1, h);
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(this.flags[this.locale], 0, -h, width, width * 0.37);
            }
        }
        ctx.restore();
    }
}
