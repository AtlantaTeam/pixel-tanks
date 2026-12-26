import { parseSeedParam } from '@/features/game-engine';
import { resolveBattleLook } from '@/shared/lib/player-settings';
import { GamePage } from '@/views/game-page';

type TPageProps = {
    searchParams: Promise<{ seed?: string | string[]; look?: string | string[] }>;
};

export default async function Page({ searchParams }: TPageProps) {
    const { seed, look } = await searchParams;
    const view = resolveBattleLook(look === 'classic' || look === 'wow' ? look : 'auto');
    return <GamePage seed={parseSeedParam(seed)} wow={view === 'wow'} />;
}
