'use client';
import Link from 'next/link';
import type { TLocale } from '@/shared/model';
import { useMenuLanguage } from './use-menu-language';
import { MAIN_TEXT } from './main.messages';
import { TEXT } from './menu.messages';
import { DailyChallengeLink } from '@/features/daily-challenge';
import { MusicPlayer } from '@/features/music-player';
import { TankSkinPicker } from '@/features/tank-skin-select';
import { APP_NAME } from '@/shared/config';
import { SoundPrompt } from '@/shared/lib/audio';
import { LanguageSwitch, SegmentedControl, buttonClasses } from '@/shared/ui';
import styles from './classic-menu.module.css';

export function ClassicMenu({ language }: { language?: TLocale }) {
    const { locale, t, changeLanguage } = useMenuLanguage(language);
    return (
        <main className="relative flex min-h-dvh flex-col items-center justify-center gap-5 overflow-hidden px-4 py-6 sm:px-6 lg:gap-4 lg:py-4">
            {/* Пульсирующее радиальное свечение в тон арта */}
            <div
                aria-hidden
                className="animate-hero-glow pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,_rgba(0,228,54,0.16),_transparent_65%)] motion-reduce:animate-none"
            />

            {/* Заголовок уже нарисован в hero-арте — дублируем текстом только для скринридеров и SEO */}
            <h1 className="sr-only">{APP_NAME}</h1>
            <LanguageSwitch variant="classic" floating />

            <div
                data-caption={locale === 'ru' ? t(TEXT.caption) : undefined}
                className={`${styles.cover} border-[length:var(--border-w-thick)] border-border relative w-full max-w-3xl overflow-hidden lg:max-w-[clamp(32rem,88dvh,48rem)] shadow-[0_0_40px_-8px_rgba(0,228,54,0.35)]`}
            >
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

            <div className="flex w-full max-w-3xl flex-col items-center gap-2 md:grid md:grid-cols-[1fr_22rem_1fr] md:[&>aside]:col-start-2">
                <MusicPlayer />
                <SoundPrompt />
            </div>

            {/* Управление описывается по ТИПУ УКАЗАТЕЛЯ, а не по ширине экрана: узкое окно
                на десктопе — всё ещё мышь, а планшет в альбомной — всё ещё палец. На тач-
                устройствах прежний текст обещал мышь и колесо, которых там нет вовсе (#521). */}
            <p className="max-w-prose text-center text-text-muted lg:max-w-3xl lg:text-sm pointer-coarse:hidden">
                {t(MAIN_TEXT.mouse)}
            </p>
            <p className="hidden max-w-prose text-center text-text-muted lg:max-w-3xl lg:text-sm pointer-coarse:block">
                {t(MAIN_TEXT.touch)}
            </p>

            <div className="flex w-full flex-col items-center gap-8 sm:flex-col-reverse lg:gap-5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link href="/game?look=classic" className={buttonClasses('primary', 'md')}>
                        {t(MAIN_TEXT.start)}
                    </Link>
                    <DailyChallengeLink look="classic" />
                    {/* Полная загрузка нужна для отдельного viewport. При мягком переходе
                        Next может повторно использовать метаданные обычного /game. */}
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- нужен новый документ с отдельным viewport */}
                    <a href="/game?mode=kids" className={buttonClasses('ghost', 'md', 'gap-2')}>
                        <svg
                            aria-hidden="true"
                            width="20"
                            height="20"
                            viewBox="0 0 16 16"
                            shapeRendering="crispEdges"
                        >
                            <path
                                fill="#8ad959"
                                d="M7 10h2v6H7zM3 12h3v1h1v2H5v-1H3zm6 1h2v-2h3v2h-1v1H9z"
                            />
                            <path fill="#ff96ad" d="M6 0h4v3h3v2h1v3h-3v3H5V8H2V5h1V3h3z" />
                            <path fill="#ffdc54" d="M6 4h4v4H6z" />
                        </svg>
                        {t(TEXT.kids)}
                    </a>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link href="/" className={buttonClasses('ghost', 'sm')}>
                        {t(MAIN_TEXT.live)}
                    </Link>
                    <SegmentedControl
                        label={t(TEXT.language)}
                        value={locale}
                        options={[
                            { value: 'ru', label: 'RU' },
                            { value: 'en', label: 'EN' },
                        ]}
                        onChange={changeLanguage}
                    />
                </div>
                <TankSkinPicker />
            </div>
        </main>
    );
}
