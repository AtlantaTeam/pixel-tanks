'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { usePrefersReducedMotion } from '@/shared/lib/animation';
import { useI18n } from '@/shared/lib/i18n';
import { BOT_NAME } from '@/shared/config';
import { Icon } from '@/shared/ui';
import { EBotReplyCategory, type TBotReply } from '../../t-bot-reply';
import styles from './chat-bubble.module.css';

const CALL_SIGN = { ru: 'Терминатор', en: BOT_NAME };
const DEFAULT_DURATION_MS = 3000;
/** Печать реплики (handoff «Чат-бабл бота»): ~35 мс/символ. */
const TYPING_MS_PER_CHAR = 35;
/**
 * Доля срока жизни бабла, за которую печать обязана завершиться. Печать не
 * связана со сроком жизни напрямую (`text.length × TYPING_MS_PER_CHAR` против
 * `durationMs`), поэтому длинная реплика без клэмпа обрывалась бы на полуслове,
 * когда сработает таймер исчезновения. При превышении бюджета шаг печати
 * ускоряется так, чтобы весь текст успел проявиться, а остаток срока — на чтение.
 */
const TYPING_BUDGET_RATIO = 0.6;

const CATEGORY_COLOR: Record<EBotReplyCategory, string> = {
    [EBotReplyCategory.Happy]: 'var(--color-accent)',
    [EBotReplyCategory.Angry]: 'var(--color-danger)',
    [EBotReplyCategory.Sarcasm]: 'var(--color-primary)',
};

type TChatBubbleProps = {
    reply: TBotReply;
    portrait?: ReactNode;
    x: number;
    y: number;
    durationMs?: number;
    onExpire?: () => void;
    /**
     * Погасить, не размонтируя: реплика не должна закрывать арену, пока игрок тянет
     * рогатку (#527). Таймер жизни при этом идёт своим чередом — вернувшийся после
     * жеста бабл доживает остаток, а не начинает срок заново.
     */
    dimmed?: boolean;
    className?: string;
};

/** Печатает `text` посимвольно с шагом `TYPING_MS_PER_CHAR` — сразу целиком при
 *  `prefers-reduced-motion: reduce` (handoff «Доступность движения»): в этом
 *  случае эффект даже не подписывается на интервал, полный текст отдаёт сам
 *  return — состояние печати такому рендеру не нужно.
 *
 *  Сброс прогресса печати при смене `text` — синхронный setState ПРЯМО В теле
 *  рендера (паттерн React «adjusting state when a prop changes»), не в эффекте:
 *  так React перерендерит с нуля до коммита, без каскадного лишнего кадра,
 *  который дал бы сброс из `useEffect`. */
function useTypedText(text: string, durationMs: number): string {
    const reducedMotion = usePrefersReducedMotion();
    const [state, setState] = useState({ text, visibleChars: 0 });
    if (state.text !== text) {
        setState({ text, visibleChars: 0 });
    }

    useEffect(() => {
        if (reducedMotion) return;
        // Шаг печати ≤ TYPING_MS_PER_CHAR, но при необходимости ускоряется, чтобы
        // весь текст уложился в бюджет `durationMs × TYPING_BUDGET_RATIO` — иначе
        // длинная реплика обрывается на полуслове на таймере жизни бабла.
        const budget = durationMs * TYPING_BUDGET_RATIO;
        const step =
            text.length > 0
                ? Math.min(TYPING_MS_PER_CHAR, budget / text.length)
                : TYPING_MS_PER_CHAR;
        let shown = 0;
        const id = setInterval(() => {
            shown += 1;
            setState((s) => ({ ...s, visibleChars: shown }));
            if (shown >= text.length) clearInterval(id);
        }, step);
        return () => clearInterval(id);
    }, [text, reducedMotion, durationMs]);

    return reducedMotion ? text : text.slice(0, state.visibleChars);
}

function BubbleText({
    text,
    translation,
    durationMs,
}: {
    text: string;
    translation?: string;
    durationMs: number;
}) {
    const typed = useTypedText(text, durationMs);
    return (
        <p className="font-ui text-[10px] leading-[1.35] text-text sm:text-[12px] sm:leading-[1.45]">
            {translation ?? typed}
        </p>
    );
}

/** В рации ширина известна. Открываем уже набранные моноширинные строки
 * с шагом голоса. React не перерисовывает сообщение на каждую букву во время взрыва. */
function Transmission({
    text,
    durationMs,
    portrait,
}: {
    text: string;
    durationMs: number;
    portrait?: ReactNode;
}) {
    const { t } = useI18n();
    const chars = 27;
    const center = text.lastIndexOf(' ', Math.ceil(text.length / 2));
    const space = text.length - center - 1 <= chars ? center : text.lastIndexOf(' ', chars);
    const cut = text.length <= chars ? text.length : space > 0 ? space : chars;
    const step = Math.min(TYPING_MS_PER_CHAR, (durationMs * TYPING_BUDGET_RATIO) / text.length);
    const line = (value: string, start: number) => (
        <span
            style={{
                animationDelay: start * step + 'ms',
                animationDuration: value.length * step + 'ms',
                animationTimingFunction: 'steps(' + value.length + ',end)',
            }}
        >
            {value}
        </span>
    );
    return (
        <>
            {portrait ? (
                <span data-bot-portrait>{portrait}</span>
            ) : (
                <canvas data-bot-portrait width={168} height={108} />
            )}
            <div>
                <Icon name="skull" size={14} />
                <span>{t(CALL_SIGN)}</span>
            </div>
            <p key={text}>
                {line(text.slice(0, cut), 0)}
                {cut < text.length && line(text.slice(cut).trimStart(), cut)}
            </p>
        </>
    );
}

/** DOM-слой поверх Canvas: реплика бота, привязанная к точке (x, y) над танком —
 *  бабл сидит нижним краем на (x, y) (`-translate-y-full`), поэтому хвост,
 *  центрированный по низу, всегда указывает точно на танк независимо от длины
 *  текста (высота растёт вверх, точка привязки не двигается). */
export function ChatBubble({
    reply,
    portrait,
    x,
    y,
    durationMs = DEFAULT_DURATION_MS,
    onExpire,
    dimmed = false,
    className,
}: TChatBubbleProps) {
    const { t } = useI18n();
    const text = reply.message ? t(reply.message) : reply.text;
    // При возврате на исходный язык уже прочитанная фраза не печатается с начала.
    const [translatedReply, setTranslatedReply] = useState<TBotReply>();
    const translated = text !== reply.text || translatedReply === reply;
    if (translated && translatedReply !== reply) setTranslatedReply(reply);
    if (!translated && translatedReply) setTranslatedReply(undefined);
    const radio = className?.split(' ').includes('battle-reply');
    const color = CATEGORY_COLOR[reply.category];

    // onExpire держим в ref, чтобы его идентичность не пересоздавала таймер:
    // родитель ре-рендерится десятками раз в секунду при прицеливании, а инлайн
    // `() => setBotBubble(null)` без ref сбрасывал бы отсчёт и бабл не исчезал бы.
    const onExpireRef = useRef(onExpire);
    useEffect(() => {
        onExpireRef.current = onExpire;
    }, [onExpire]);

    useEffect(() => {
        const timer = setTimeout(() => onExpireRef.current?.(), durationMs);
        return () => clearTimeout(timer);
        // reply в deps намеренно: смена реплики (даже на той же позиции) должна
        // перезапускать таймер жизни бабла, а не досчитывать старый.
    }, [reply, durationMs]);

    return (
        <div
            // Декоративный тизер над танком, не aria-live: скринридеру незачем
            // зачитывать реплику бота на каждый выстрел.
            aria-hidden="true"
            data-on-air={reply.opening ? 'compact' : undefined}
            className={clsx(
                'pointer-events-none absolute -translate-x-1/2 -translate-y-full',
                'animate-bubble-pop motion-reduce:animate-none',
                // Ширина и отступы — от экрана: 260 px на 390 занимали две трети ширины
                // и накрывали арену (#527). На узком бабл вдвое компактнее.
                'border-[length:var(--border-w)] max-w-[168px] bg-surface px-2 py-1.5 text-center',
                'sm:max-w-[260px] sm:px-3.5 sm:py-3',
                'shadow-[var(--glow-enemy),0_0_0_1px_rgba(0,0,0,.9)]',
                'transition-opacity duration-150 motion-reduce:transition-none',
                reply.opening && styles.opening,
                dimmed && 'opacity-0',
                className,
            )}
            style={
                {
                    left: x,
                    top: y,
                    borderColor: color,
                } as CSSProperties
            }
        >
            {radio ? (
                <Transmission
                    text={text}
                    durationMs={translated ? 0 : durationMs}
                    portrait={portrait}
                />
            ) : (
                <>
                    <div className="mb-1 flex items-center justify-center gap-1.5 text-enemy">
                        <Icon name="skull" size={14} />
                        <span className="font-ui text-[10px] font-bold tracking-[0.12em] uppercase">
                            {t(CALL_SIGN)}
                        </span>
                    </div>
                    <BubbleText
                        text={reply.text}
                        translation={translated ? text : undefined}
                        durationMs={durationMs}
                    />
                    {/* Хвост — треугольник, центрирован по низу бабла: указывает на танк,
                над которым бабл заякорен (см. докблок компонента). */}
                    <span
                        aria-hidden
                        className="absolute bottom-[-9px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[9px] border-x-transparent"
                        style={{ borderTopColor: color }}
                    />
                </>
            )}
        </div>
    );
}
