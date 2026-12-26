import type { Viewport } from 'next';
import { resolveBattleLook } from '@/shared/lib/player-settings';
import { battleChallenge, parseSeedParam } from '@/features/game-engine';
import { KidsPage } from '@/views/kids-page';
import { GamePage } from '@/views/game-page';

type TPageProps = {
    searchParams: Promise<{
        seed?: string | string[];
        challenge?: string | string[];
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
    const { seed, look, mode, challenge } = await searchParams;
    if (mode === 'kids') return <KidsPage />;
    if (typeof challenge === 'string') {
        const match = battleChallenge(challenge);
        if (match) return <GamePage key={challenge} challenge={match} wow />;
    }
    const view = resolveBattleLook(look === 'classic' || look === 'wow' ? look : 'auto');
    return <GamePage seed={parseSeedParam(seed)} wow={view === 'wow'} />;
}
