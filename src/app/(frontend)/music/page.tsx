import { MusicPage } from '@/views/music-page';

import { pageMetadata } from '../page-metadata';

export async function generateMetadata() {
    return pageMetadata('music');
}

export default async function Page({
    searchParams,
}: {
    searchParams: Promise<{ look?: string | string[] }>;
}) {
    return <MusicPage classic={(await searchParams).look === 'classic'} />;
}
