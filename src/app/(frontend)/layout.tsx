import { MENU_TEXT } from '@/views/main-page';
import { LivePageInfo } from './live-page-info';
import { LocaleProvider } from '@/shared/lib/i18n';
import { getRequestLocale } from './request-locale';
import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { QueryProvider } from '@/shared/api';
import { APP_NAME } from '@/shared/config';
import { MusicSession } from '@/features/music-player';
import { AudioUnlock } from '@/shared/lib/audio';
import '../globals.css';

export async function generateMetadata(): Promise<Metadata> {
    const lang = await getRequestLocale();
    return {
        metadataBase: new URL('https://pixeltanks.ru'),
        title: `${APP_NAME} — ${MENU_TEXT.title[lang]}`,
        description: MENU_TEXT.description[lang],
        icons: {
            icon: [
                { url: '/favicon.ico', sizes: '16x16 32x32 48x48 64x64' },
                { url: '/home/icon.png', type: 'image/png', sizes: '192x192' },
            ],
            apple: '/home/icon.png',
        },
    };
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
};

export default async function FrontendLayout({
    children,
    music,
}: Readonly<{
    music: React.ReactNode;
    children: React.ReactNode;
}>) {
    const locale = await getRequestLocale();
    return (
        <html lang={locale} suppressHydrationWarning>
            {/* Preload основных woff2 — вернули автоматику next/font, потерянную при
                самостоятельном хостинге шрифтов: без него браузер узнаёт о шрифтах только
                после загрузки и парса CSS, старт загрузки позже и дольше FOUT при
                font-display: swap. DotGothic16 — заголовки/лого/крупные счётчики,
                JetBrains Mono — кнопки/метки/тело/HUD-числа (docs/design-system-theming/token-spec.md);
                оба сабсета (latin + cyrillic)
                нужны над сгибом на русской странице. */}
            <head>
                <link
                    rel="preload"
                    href="/fonts/dotgothic16-cyrillic.woff2"
                    as="font"
                    type="font/woff2"
                    crossOrigin="anonymous"
                />
                <link
                    rel="preload"
                    href="/fonts/dotgothic16-latin.woff2"
                    as="font"
                    type="font/woff2"
                    crossOrigin="anonymous"
                />
                <link
                    rel="preload"
                    href="/fonts/jetbrains-mono-cyrillic.woff2"
                    as="font"
                    type="font/woff2"
                    crossOrigin="anonymous"
                />
                <link
                    rel="preload"
                    href="/fonts/jetbrains-mono-latin.woff2"
                    as="font"
                    type="font/woff2"
                    crossOrigin="anonymous"
                />
            </head>
            <body className="font-ui antialiased">
                <LocaleProvider locale={locale}>
                    <QueryProvider>
                        <AudioUnlock />
                        <Suspense fallback={null}>
                            <LivePageInfo />
                            <MusicSession />
                        </Suspense>
                        {children}
                        {music}
                    </QueryProvider>
                </LocaleProvider>
            </body>
        </html>
    );
}
