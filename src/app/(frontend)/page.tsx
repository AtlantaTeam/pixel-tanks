import { cookies, headers } from 'next/headers';
import type { Metadata } from 'next';
import { APP_NAME } from '@/shared/config';
import { MainPage, MENU_TEXT, menuLocale } from '@/views/main-page';

type TProps = { searchParams: Promise<{ look?: string; lang?: string; mode?: string }> };

async function language({ searchParams }: TProps) {
    const [{ lang }, jar, request] = await Promise.all([searchParams, cookies(), headers()]);
    return menuLocale(lang ?? jar.get('pt-locale')?.value, request.get('accept-language'));
}

export async function generateMetadata(props: TProps): Promise<Metadata> {
    const lang = await language(props);
    const title = `${APP_NAME} — ${MENU_TEXT.title[lang]}`;
    const description = MENU_TEXT.description[lang];
    const host = (await headers()).get('host');
    const origin =
        host === 'dev.pixeltanks.ru' ? 'https://dev.pixeltanks.ru' : 'https://pixeltanks.ru';
    const image = {
        url: `${origin}/home/share-${lang}.jpg`,
        width: 1200,
        height: 630,
        alt: MENU_TEXT.preview[lang],
    };
    return {
        title,
        description,
        openGraph: {
            type: 'website',
            siteName: APP_NAME,
            locale: lang === 'ru' ? 'ru_RU' : 'en_US',
            title,
            description,
            images: [image],
        },
        twitter: { card: 'summary_large_image', title, description, images: [image] },
        alternates: { languages: { ru: '/?lang=ru', en: '/?lang=en' } },
    };
}

export default async function Page(props: TProps) {
    const { look, mode } = await props.searchParams;
    return (
        <MainPage locale={await language(props)} classic={look === 'classic' || mode === 'kids'} />
    );
}
