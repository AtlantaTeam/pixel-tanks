import type { Metadata } from 'next';
import { MainPage } from '@/views/main-page';
import { parseWorldParam } from '@/shared/model';

import { pageMetadata } from './page-metadata';

type TProps = {
    searchParams: Promise<{
        look?: string;
        lang?: string;
        mode?: string;
        world?: string | string[];
    }>;
};

export async function generateMetadata(): Promise<Metadata> {
    return pageMetadata('home');
}

export default async function Page(props: TProps) {
    const { look, lang, world } = await props.searchParams;
    return (
        <MainPage
            classic={look === 'classic'}
            world={world === undefined ? undefined : parseWorldParam(world)}
            language={lang === 'ru' || lang === 'en' ? lang : undefined}
        />
    );
}
