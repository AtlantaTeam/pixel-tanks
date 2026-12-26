import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { QueryProvider } from '@/shared/api';
import { APP_NAME } from '@/shared/config';
import { MusicSession } from '@/features/music-player';
import { AudioUnlock } from '@/shared/lib/audio';
import '../globals.css';

export const metadata: Metadata = {
    title: `${APP_NAME} — танковая дуэль на Canvas`,
    description: `Учебная игра ${APP_NAME}. Стреляй, считай угол, ветер и силу — побеждай.`,
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
};

export default function FrontendLayout({
    children,
    music,
}: Readonly<{
    music: React.ReactNode;
    children: React.ReactNode;
}>) {
    return (
        <html lang="ru" suppressHydrationWarning>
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
                <QueryProvider>
                    <AudioUnlock />
                    <Suspense fallback={null}>
                        <MusicSession />
                    </Suspense>
                    {children}
                    {music}
                </QueryProvider>
            </body>
        </html>
    );
}
