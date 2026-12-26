import { getDailySeed } from '@/features/daily-challenge';
import { ClassicMenu } from './classic-menu';
import { Ridge } from './ridge';
import type { TLocale, TWorld } from '@/shared/model';

export function MainPage({
    classic = false,
    language,
    world,
}: { classic?: boolean; language?: TLocale; world?: TWorld } = {}) {
    if (classic) return <ClassicMenu language={language} />;
    return <Ridge language={language} daily={getDailySeed()} world={world} />;
}
