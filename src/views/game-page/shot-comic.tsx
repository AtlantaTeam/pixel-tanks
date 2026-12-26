'use client';

import { useEffect, useRef } from 'react';
import { APP_NAME } from '@/shared/config';
import { useI18n } from '@/shared/lib/i18n';
import { formatAngle, type TShotStrip } from '@/features/game-engine';
import { BATTLE_TEXT as TEXT } from './battle.messages';

function panel(
    ctx: CanvasRenderingContext2D,
    image: HTMLCanvasElement,
    index: number,
    tag: string,
) {
    const x = 20 + index * 400;
    const top = 94;
    const bottom = top + 350;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + (index ? 40 : 0), top);
    ctx.lineTo(x + (index === 2 ? 394 : 434), top);
    ctx.lineTo(x + 394, bottom);
    ctx.lineTo(x, bottom);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(image, x - 5, top - 8, 445, 370);
    ctx.translate(x + 48, bottom - 30);
    ctx.rotate(-0.09);
    ctx.font = 'italic 950 36px Montserrat, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#100a1a';
    ctx.strokeText(tag, 0, 0);
    ctx.fillStyle = ['#d3ff69', '#ffffff', '#ffcb35'][index];
    ctx.fillText(tag, 0, 0);
    ctx.restore();
}

export function ShotComic({
    shot,
    seed,
    highFive,
}: {
    shot: TShotStrip;
    seed: string | number | null;
    highFive?: boolean;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const { t } = useI18n();
    const { result } = shot;
    useEffect(() => {
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0b0c16';
        ctx.fillRect(0, 0, 1234, 514);
        ctx.fillStyle = '#b6fc46';
        ctx.fillRect(20, 25, 16, 49);
        ctx.font = 'italic 950 56px Montserrat, sans-serif';
        ctx.fillStyle = '#faffec';
        ctx.fillText(APP_NAME.toUpperCase(), 54, 69);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffd365';
        ctx.font = 'italic 900 39px Montserrat, sans-serif';
        ctx.fillText(t(highFive ? TEXT.five : TEXT.best).toUpperCase(), 1208, 64);
        if (highFive) {
            // Две половинки одного пиксельного сердца остаются на сохранённом снимке.
            const heart = ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'];
            for (let y = 0; y < heart.length; y++)
                for (let x = 0; x < 8; x++) {
                    if (heart[y][x] === '0') continue;
                    ctx.fillStyle = x < 4 ? '#bafa50' : '#ffc043';
                    ctx.fillRect(732 + x * 10, 18 + y * 10, 10, 10);
                }
        }
        ctx.textAlign = 'left';
        panel(ctx, shot.panels[0], 0, t(TEXT.pop));
        panel(ctx, shot.panels[1], 1, t(result.bounces ? TEXT.ricochet : TEXT.whizz));
        panel(ctx, shot.panels[2], 2, t(result.dealt ? TEXT.boom : TEXT.oops));
        ctx.font = 'bold 29px "JetBrains Mono", monospace';
        ctx.fillStyle = '#e2e5e9';
        ctx.fillText(`#${String(seed).slice(0, 22)}`, 26, 490);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffc866';
        ctx.fillText(
            `${formatAngle(shot.angle, result.side === 'enemy')}°    ${t(TEXT.power)} ${shot.power}    ${t(TEXT.damage)} ${result.dealt}`,
            1205,
            490,
        );
    }, [result, seed, shot, t, highFive]);

    function download() {
        if (!canvas.current) return;
        const link = document.createElement('a');
        link.download = 'pixel-tanks-' + result.shot + '.png';
        link.href = canvas.current.toDataURL('image/png');
        link.click();
    }

    return (
        <button type="button" className="shot-comic" onClick={download} aria-label={t(TEXT.comic)}>
            <canvas ref={canvas} width="1234" height="514" />
            <span>↓ {t(TEXT.comic)}</span>
        </button>
    );
}
