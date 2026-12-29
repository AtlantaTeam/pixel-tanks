'use client';

import { useEffect, useRef, useState } from 'react';
import { ArmorButton, ArmorDialog, Icon } from '@/shared/ui';
import styles from './shot-comic.module.css';
import { APP_NAME } from '@/shared/config';
import { activateOnTouch } from '@/shared/lib/interaction';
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
    const [opened, setOpened] = useState(false);
    const [frame, setFrame] = useState(-1);
    const enlarged = useRef<HTMLCanvasElement>(null);
    const startX = useRef<number | null>(null);
    const space = shot.world === 'moon',
        city = shot.world === 'city';
    const captions = [
        t(space ? TEXT.liftoff : TEXT.pop),
        t(result.bounces ? TEXT.ricochet : space ? TEXT.orbit : city ? TEXT.traffic : TEXT.whizz),
        t(result.dealt ? (space ? TEXT.nebula : city ? TEXT.lightsOut : TEXT.boom) : TEXT.oops),
    ];
    const caption = captions[frame];
    useEffect(() => {
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.textAlign = 'left';
        ctx.fillStyle = space ? '#0c1130' : city ? '#190d26' : '#0b0c16';
        ctx.fillRect(0, 0, 1234, 514);
        ctx.fillStyle = space ? '#62ebff' : city ? '#ff579e' : '#b6fc46';
        ctx.fillRect(20, 25, 16, 49);
        if (space || city) {
            for (let i = 0; i < 78; i++) {
                const x = 21 + ((i * 137) % 1180),
                    y = (i * 67) % 84;
                ctx.globalAlpha = 0.16 + (i % 7) * 0.043;
                if (space) {
                    ctx.fillRect(x, y, 3, 3);
                    if (i % 4 === 0) ctx.fillRect(x - 3, y + 1, 9, 1);
                } else ctx.fillRect(x, 84 - y * 0.72, 9, 2 + y * 0.72);
            }
            ctx.globalAlpha = 1;
        }
        ctx.font = 'italic 950 56px Montserrat, sans-serif';
        ctx.fillStyle = '#faffec';
        ctx.fillText(APP_NAME.toUpperCase(), 54, 69);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffd365';
        ctx.font = 'italic 900 39px Montserrat, sans-serif';
        ctx.fillText(
            t(
                highFive
                    ? TEXT.five
                    : space
                      ? TEXT.moonStrip
                      : city
                        ? TEXT.skylineStrip
                        : TEXT.best,
            ).toUpperCase(),
            1208,
            64,
        );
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
        for (let i = 0; i < 3; i++) panel(ctx, shot.panels[i], i, captions[i]);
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
    }, [result, seed, shot, t, highFive, captions, space, city]);

    // Большой просмотр использует исходные кадры. Скачивание всегда
    // сохраняет целую полосу с картой и данными выстрела.
    useEffect(() => {
        const target = enlarged.current;
        const source = frame < 0 ? canvas.current : shot.panels[frame];
        if (!opened || !target || !source) return;
        const ctx = target.getContext('2d');
        if (!ctx) return;
        target.width = source.width;
        target.height = source.height;
        ctx.drawImage(source, 0, 0);
        if (frame < 0) return;
        ctx.save();
        ctx.translate(27, source.height - 27);
        ctx.rotate(-0.09);
        ctx.font = 'italic 950 36px Montserrat, sans-serif';
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#100a1a';
        ctx.strokeText(caption, 0, 0);
        ctx.fillStyle = ['#d3ff69', '#ffffff', '#ffcb35'][frame];
        ctx.fillText(caption, 0, 0);
        ctx.restore();
    }, [opened, shot, frame, caption, t, seed, highFive]);

    function open() {
        setFrame(
            window.matchMedia('(max-width: 740px) and (orientation: portrait)').matches ? 0 : -1,
        );
        setOpened(true);
    }

    function step(direction: number) {
        setFrame((index) => (index < 0 ? (direction > 0 ? 0 : 2) : (index + direction + 3) % 3));
    }

    function download() {
        if (!canvas.current) return;
        const link = document.createElement('a');
        link.download = 'pixel-tanks-' + result.shot + '.png';
        link.href = canvas.current.toDataURL('image/png');
        link.click();
    }

    return (
        <div
            className={styles.strip}
            onKeyDownCapture={(e) => {
                if (!opened || !(e.key === 'ArrowRight' || e.key === 'ArrowLeft')) return;
                e.preventDefault();
                step(e.key === 'ArrowRight' ? 1 : -1);
            }}
        >
            <button
                type="button"
                className="shot-comic"
                aria-haspopup="dialog"
                onClick={open}
                aria-label={t(TEXT.openComic)}
            >
                <canvas ref={canvas} width="1234" height="514" />
            </button>
            <div className={styles.links}>
                <button type="button" onClick={open} aria-haspopup="dialog">
                    <Icon name="eye" size={18} />
                    {t(TEXT.large)}
                </button>
                <button type="button" onClick={download}>
                    <Icon name="arrow-d" size={17} />
                    {t(TEXT.comic)}
                </button>
            </div>
            <ArmorDialog
                open={opened}
                onDismiss={() => setOpened(false)}
                title={t(highFive ? TEXT.five : TEXT.best)}
                closeLabel={t(TEXT.closeComic)}
                className={styles.reader}
            >
                <div className={styles.sheet}>
                    <canvas
                        ref={enlarged}
                        role="img"
                        aria-label={frame < 0 ? captions.join(' ') : caption}
                        data-panel={frame}
                        onPointerDown={(event) => {
                            startX.current = event.clientX;
                            event.currentTarget.setPointerCapture(event.pointerId);
                        }}
                        onPointerCancel={() => {
                            startX.current = null;
                        }}
                        onPointerUp={(event) => {
                            const start = startX.current;
                            startX.current = null;
                            if (start !== null && Math.abs(start - event.clientX) > 32)
                                step(start > event.clientX ? 1 : -1);
                        }}
                    />
                </div>
                <div className={styles.footer}>
                    <div className={styles.pages} role="group" aria-label={t(TEXT.panels)}>
                        <ArmorButton
                            size="sm"
                            aria-pressed={frame < 0}
                            onTouchEnd={(e) => activateOnTouch(e, () => setFrame(-1))}
                            onClick={() => setFrame(-1)}
                        >
                            {t(TEXT.strip)}
                        </ArmorButton>
                        {captions.map((_, n) => (
                            <ArmorButton
                                key={n}
                                size="icon"
                                aria-label={t(TEXT.frame, { n: n + 1 })}
                                aria-pressed={frame === n}
                                onTouchEnd={(e) => activateOnTouch(e, () => setFrame(n))}
                                onClick={() => setFrame(n)}
                            >
                                {n + 1}
                            </ArmorButton>
                        ))}
                    </div>
                    <ArmorButton
                        variant="primary"
                        onTouchEnd={(e) => activateOnTouch(e, download)}
                        onClick={download}
                    >
                        <Icon name="arrow-d" size={20} />
                        {t(TEXT.comic)}
                    </ArmorButton>
                </div>
            </ArmorDialog>
        </div>
    );
}
