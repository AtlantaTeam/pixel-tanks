import type { TLocale } from '@/shared/model';
import { APP_NAME } from '@/shared/config';
import { MENU_TEXT } from '@/views/main-page';
import { PAGES, type TPage } from './page.messages';

export function pageInfo(page: TPage, locale: TLocale) {
    const text = PAGES[page];
    return {
        title: APP_NAME + ' — ' + text.title[locale],
        description: text.description[locale],
        locale: locale === 'ru' ? 'ru_RU' : 'en_US',
        image: '/home/share-' + locale + '.jpg',
        alt: MENU_TEXT.preview[locale],
    };
}
