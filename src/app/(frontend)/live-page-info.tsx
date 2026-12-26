'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useI18n } from '@/shared/lib/i18n';
import { gamePage, type TPage } from './page.messages';
import { pageInfo } from './page-info';

function meta(selector: string, value: string) {
    const tag = document.querySelector<HTMLMetaElement>('meta[' + selector + ']');
    if (tag) tag.content = value;
}

/** Меняем подпись вкладки и карточку без router.refresh и повторной загрузки арены. */
export function LivePageInfo() {
    const { locale } = useI18n();
    const path = usePathname();
    const params = useSearchParams();
    useEffect(() => {
        let page: TPage;
        if (path === '/') page = 'home';
        else if (path === '/game') page = gamePage(params.get('mode'), params.get('seed'));
        else if (path === '/music') page = 'music';
        else if (path.startsWith('/replay/')) {
            page = document.querySelector('meta[name=robots][content*=noindex]')
                ? 'missing'
                : 'replay';
        } else return;
        const info = pageInfo(page, locale);
        document.title = info.title;
        meta('name="description"', info.description);
        if (page === 'missing') return;
        const preview = params.getAll('preview');
        // Явная подпись карточки в приглашении сохраняется, даже когда зритель переключает язык.
        const selection = preview.length === 1 ? preview[0] : null;
        const card = selection === 'ru' || selection === 'en' ? pageInfo(page, selection) : info;
        const image = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
        const url = new URL(card.image, image?.content || location.origin).href;
        meta('property="og:locale"', card.locale);
        for (const [attribute, name] of [
            ['property', 'og'],
            ['name', 'twitter'],
        ]) {
            meta(attribute + '="' + name + ':title"', card.title);
            meta(attribute + '="' + name + ':description"', card.description);
            meta(attribute + '="' + name + ':image"', url);
            meta(attribute + '="' + name + ':image:alt"', card.alt);
        }
    }, [locale, path, params]);
    return null;
}
