import type { Viewport } from 'next';
import { parseSeedParam } from '@/features/game-engine';
import { KidsPage } from '@/views/kids-page';
import { GamePage } from '@/views/game-page';

type TPageProps = {
    searchParams: Promise<{
        seed?: string | string[];
        look?: string | string[];
        mode?: string | string[];
    }>;
};

export async function generateViewport({ searchParams }: TPageProps): Promise<Viewport> {
    return (await searchParams).mode === 'kids'
        ? {
              width: 'device-width',
              initialScale: 1,
              maximumScale: 1,
              userScalable: false,
              viewportFit: 'cover',
          }
        : {};
}

export default async function Page({ searchParams }: TPageProps) {
    const { seed, look, mode } = await searchParams;
    if (mode === 'kids') return <KidsPage />;
    return <GamePage seed={parseSeedParam(seed)} wow={look === 'wow'} />;
}
