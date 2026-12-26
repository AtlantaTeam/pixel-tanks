'use client';

import { useEffect } from 'react';
import { useI18n } from '@/shared/lib/i18n';
import {
    patchPlayerSettings,
    resolveBattleLook,
    usePlayerSettings,
} from '@/shared/lib/player-settings';
import { MAIN_TEXT as TEXT } from './main.messages';
import Link from 'next/link';
import { DailyChallengeLink } from '@/features/daily-challenge';
import { TankSkinPicker } from '@/features/tank-skin-select';
import { APP_NAME } from '@/shared/config';
import { GameSoundPrompt } from '@/widgets/game-controls';
import { getAudioEngine } from '@/shared/lib/audio';
import { buttonClasses, SegmentedControl } from '@/shared/ui';

export function MainPage() {
    const { t } = useI18n();
    const settings = usePlayerSettings((s) => s);
    const wow = resolveBattleLook(settings.look) === 'wow';
    const selectedLook = settings.look === 'auto' ? '' : settings.look;
    useEffect(() => {
        const audio = getAudioEngine();
        audio.setMuted(!settings.soundOn);
        if (settings.musicOn) void audio.playMusic('hero');
        else audio.stopMusic();
    }, [settings.soundOn, settings.musicOn]);
    return (
        <main className="relative flex min-h-dvh flex-col items-center justify-center gap-4 overflow-hidden p-4 md:gap-6 md:p-6">
            {/* Пульсирующее радиальное свечение в тон арта */}
            <div
                aria-hidden
                className="animate-hero-glow pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,_rgba(0,228,54,0.16),_transparent_65%)] motion-reduce:animate-none"
            />

            {/* Заголовок уже нарисован в hero-арте — дублируем текстом только для скринридеров и SEO */}
            <h1 className="sr-only">{APP_NAME}</h1>

            <div className="border-[length:var(--border-w-thick)] border-border relative w-full max-w-3xl overflow-hidden shadow-[0_0_40px_-8px_rgba(0,228,54,0.35)]">
                {/* Оживлённый hero: клип из Kling (image→video). muted-видео браузеры
                    проигрывают без жеста, poster — первый кадр на время загрузки. */}
                <video
                    aria-hidden
                    autoPlay
                    loop
                    muted
                    playsInline
                    poster="/videos/main-hero-poster.jpg"
                    className="h-auto w-full [image-rendering:pixelated]"
                >
                    <source src="/videos/main-hero.mp4" type="video/mp4" />
                </video>
                {/* CRT-сканлайны с лёгким мерцанием — ретро-аркадный экран */}
                <div
                    aria-hidden
                    className="animate-crt pointer-events-none absolute inset-0 mix-blend-multiply [background-image:repeating-linear-gradient(0deg,_rgba(0,0,0,0.35)_0px,_rgba(0,0,0,0.35)_1px,_transparent_2px,_transparent_3px)] motion-reduce:animate-none"
                />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                    href={selectedLook ? `/game?look=${selectedLook}` : '/game'}
                    className={buttonClasses('primary', 'md')}
                >
                    {t(TEXT.start)}
                </Link>
                <DailyChallengeLink look={settings.look} />
            </div>

            {/* Управление описывается по ТИПУ УКАЗАТЕЛЯ, а не по ширине экрана: узкое окно
                на десктопе — всё ещё мышь, а планшет в альбомной — всё ещё палец. На тач-
                устройствах прежний текст обещал мышь и колесо, которых там нет вовсе (#521). */}
            <p className="max-w-prose text-center text-sm text-text-muted pointer-coarse:hidden">
                {t(TEXT.mouse)}
            </p>
            <p className="hidden max-w-prose text-center text-sm text-text-muted pointer-coarse:block">
                {t(TEXT.touch)}
            </p>
            <div className="flex w-full max-w-xl flex-col items-stretch gap-2">
                <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="font-ui text-[11px] uppercase text-text-muted">
                            {t(TEXT.view)}
                        </span>
                        <SegmentedControl
                            className="w-full [&>button]:px-1 [&>button]:text-xs [&>button]:tracking-normal"
                            label={t(TEXT.view)}
                            value={settings.look}
                            options={[
                                { value: 'auto', label: t(TEXT.auto) },
                                { value: 'classic', label: t(TEXT.classic) },
                                { value: 'wow', label: t(TEXT.wow) },
                            ]}
                            onChange={(look) => patchPlayerSettings({ look })}
                        />
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="font-ui text-[11px] uppercase text-text-muted">
                            {t(TEXT.language)}
                        </span>
                        <SegmentedControl
                            className="w-full [&>button]:px-1 [&>button]:text-xs [&>button]:tracking-normal"
                            label={t(TEXT.language)}
                            value={settings.locale}
                            options={[
                                { value: 'auto', label: t(TEXT.auto) },
                                { value: 'ru', label: 'RU' },
                                { value: 'en', label: 'EN' },
                            ]}
                            onChange={(locale) => patchPlayerSettings({ locale })}
                        />
                    </div>
                </div>
                {wow && (
                    <div className="flex min-w-0 flex-col gap-1">
                        <span className="font-ui text-[11px] uppercase text-text-muted">
                            {t(TEXT.difficulty)}
                        </span>
                        <SegmentedControl
                            className="w-full [&>button]:px-1 [&>button]:text-xs [&>button]:tracking-normal"
                            label={t(TEXT.difficulty)}
                            value={String(settings.botLevel)}
                            options={[
                                { value: '1', label: t(TEXT.rookie) },
                                { value: '3', label: t(TEXT.shooter) },
                                { value: '5', label: t(TEXT.expert) },
                            ]}
                            onChange={(value) =>
                                patchPlayerSettings({
                                    botLevel: value === '5' ? 5 : value === '3' ? 3 : 1,
                                })
                            }
                        />
                    </div>
                )}
            </div>
            <TankSkinPicker />
            <GameSoundPrompt />
        </main>
    );
}
