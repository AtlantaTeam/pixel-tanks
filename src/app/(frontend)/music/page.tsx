import { MusicPage } from '@/views/music-page';

import { pageMetadata } from '../page-metadata';

export async function generateMetadata() {
    return pageMetadata('music');
}

export default function Page() {
    return <MusicPage />;
}
