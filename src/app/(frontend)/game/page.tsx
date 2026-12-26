import type { Metadata, Viewport } from 'next';
import { pageMetadata } from '../page-metadata';
import { gamePage } from '../page.messages';
import { resolveBattleLook } from '@/shared/lib/player-settings';
import { battleChallenge, parseSeedParam } from '@/features/game-engine';
import { KidsPage } from '@/views/kids-page';
import { GamePage } from '@/views/game-page';
import { DEFAULT_WORLD, dailyWorld, parseWorldParam, type TVersus } from '@/shared/model';
import { DAILY_SEED_PATTERN } from '@/shared/config';

type TPageProps = {
    searchParams: Promise<{
        seed?: string | string[];
        preview?: string | string[];
        challenge?: string | string[];
        look?: string | string[];
        mode?: string | string[];
        assist?: string | string[];
        world?: string | string[];
    }>;
};

export async function generateMetadata({ searchParams }: TPageProps): Promise<Metadata> {
    const { mode, seed, preview } = await searchParams;
    return pageMetadata(gamePage(mode, seed), preview);
}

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
    const { seed, look, mode, challenge, world, assist } = await searchParams;
    if (mode === 'kids') return <KidsPage />;
    const battleSeed = parseSeedParam(seed);
    if (mode === 'duel' || mode === 'team') {
        const flags = typeof assist === 'string' && /^[01]{2}$/.test(assist) ? assist : '01';
        const versus: TVersus = { mode, first: 0, assist: [flags[0] === '1', flags[1] === '1'] };
        return (
            <GamePage
                key={[mode, battleSeed, world, flags].join(':')}
                seed={battleSeed}
                world={parseWorldParam(world)}
                wow
                versus={versus}
            />
        );
    }
    if (typeof challenge === 'string') {
        const match = battleChallenge(challenge);
        if (match) return <GamePage key={challenge} challenge={match} wow />;
    }
    const view = resolveBattleLook(look === 'classic' || look === 'wow' ? look : 'auto');
    const place =
        view === 'classic'
            ? DEFAULT_WORLD
            : battleSeed && DAILY_SEED_PATTERN.test(battleSeed)
              ? dailyWorld(battleSeed)
              : parseWorldParam(world);
    return (
        <GamePage
            key={[view, battleSeed, place].join(':')}
            {...(place === DEFAULT_WORLD ? {} : { world: place })}
            seed={battleSeed}
            wow={view === 'wow'}
        />
    );
}
