import { MusicPage } from '@/views/music-page';

export default async function Page({
    searchParams,
}: {
    searchParams: Promise<{ look?: string | string[] }>;
}) {
    return <MusicPage classic={(await searchParams).look === 'classic'} />;
}
