import type { Metadata, Viewport } from 'next';
import { getRequestLocale } from './request-locale';
import { getI18n, LocaleProvider, type TDictionary } from '@/shared/lib/i18n';
import { QueryProvider } from '@/shared/api';
import { APP_NAME } from '@/shared/config';
import { AudioUnlock } from '@/shared/lib/audio';
import '../globals.css';

const TEXT = {
    title: { ru: '{name} — танковая дуэль на Canvas', en: '{name} — tank duel' },
    description: {
        ru: 'Учебная игра {name}. Стреляй, считай угол, ветер и силу — побеждай.',
        en: 'Play {name}. Pick a weapon, read the wind, set your aim and fire.',
    },
} satisfies TDictionary;

export async function generateMetadata(): Promise<Metadata> {
    const { t } = getI18n(await getRequestLocale());
    return {
        title: t(TEXT.title, { name: APP_NAME }),
        description: t(TEXT.description, { name: APP_NAME }),
    };
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
};

export default async function FrontendLayout({
    children,
}: Readonly<{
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
                        {children}
                    </QueryProvider>
                </LocaleProvider>
            </body>
        </html>
    );
}
