'use client';

import { HUD_SURFACE } from '@/shared/config';
import { useEffect } from 'react';
import { clsx } from 'clsx';
import { markSoundHintSeen, SoundPrompt, useSoundHintSeen } from '@/shared/lib/audio';
import { useI18n } from '@/shared/lib/i18n';
import { usePlayerSettings } from '@/shared/lib/player-settings';
import { CONTROL_TEXT as TEXT } from './controls.messages';
import { TOAST_BOTTOM_PX } from './ammo-empty-toast';

/** До сведения с двуязычным пультом music используем его общий флаг и события разблокировки. */
export function GameSoundPrompt({ className }: { className?: string }) {
    const { locale, t } = useI18n();
    const seen = useSoundHintSeen();
    const enabled = usePlayerSettings((s) => s.soundOn && s.musicOn);
    useEffect(() => {
        if (locale === 'ru' || seen) return;
        const controller = new AbortController();
        const dismiss = () => {
            markSoundHintSeen();
            controller.abort();
        };
        for (const type of ['pointerdown', 'keydown', 'touchstart']) {
            window.addEventListener(type, dismiss, { signal: controller.signal });
        }
        return () => controller.abort();
    }, [locale, seen]);

    if (!enabled) return null;
    if (locale === 'ru') return <SoundPrompt className={className} />;
    return (
        <p
            className={clsx(
                'pointer-events-none flex flex-col items-center gap-1 font-ui text-center text-xs text-primary',
                seen && 'opacity-0',
                className,
            )}
            aria-hidden={seen}
        >
            {t(TEXT.sound)}
            <span className="hidden text-[10px] text-text-muted pointer-coarse:block">
                {t(TEXT.silent)}
            </span>
        </p>
    );
}

export function SoundHintToast({ compact = false }: { compact?: boolean } = {}) {
    return (
        <div
            // Подписан, как остальные оверлеи арены (`game-hud`, `top-hud`,
            // `aim-hint`, `gesture-zone`): по этим якорям барьеры бюджетов
            // (`overlay-budget.spec.ts`, `arena-safe-zone-viewports.spec.ts`)
            // и эталонные кадры сцены находят слой. Безымянный оверлей для них
            // не существует — а этот садится ровно в свободную арену (ревью #585).
            data-testid="sound-hint-toast"
            className={clsx(
                'pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2.5',
                compact && '[@media(max-height:700px)]:sr-only',
            )}
            style={{ bottom: `calc(${TOAST_BOTTOM_PX}px + env(safe-area-inset-bottom, 0px))` }}
        >
            <GameSoundPrompt
                className={`border-[length:var(--border-w)] border-accent px-3 py-2 ${HUD_SURFACE}`}
            />
        </div>
    );
}
