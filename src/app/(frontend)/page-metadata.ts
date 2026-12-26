import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { APP_NAME } from '@/shared/config';
import { getRequestLocale } from './request-locale';
import { pageInfo } from './page-info';
import type { TPage } from './page.messages';

/** Карточку в чате видит отправитель. Сама игра открывается на языке зрителя. */
export async function pageMetadata(page: TPage, preview?: string | string[]): Promise<Metadata> {
    const locale = await getRequestLocale();
    const { title, description } = pageInfo(page, locale);
    if (page === 'missing') return { title, description, robots: { index: false, follow: false } };

    const card = pageInfo(page, preview === 'ru' || preview === 'en' ? preview : locale);
    const host = (await headers()).get('host');
    const origin =
        host === 'dev.pixeltanks.ru' ? 'https://dev.pixeltanks.ru' : 'https://pixeltanks.ru';
    const details = {
        title: card.title,
        description: card.description,
        images: [{ url: origin + card.image, width: 1200, height: 630, alt: card.alt }],
    };
    return {
        title,
        description,
        openGraph: { type: 'website', siteName: APP_NAME, locale: card.locale, ...details },
        twitter: { card: 'summary_large_image', ...details },
        ...(page === 'home'
            ? { alternates: { languages: { ru: '/?lang=ru', en: '/?lang=en' } } }
            : {}),
    };
}
