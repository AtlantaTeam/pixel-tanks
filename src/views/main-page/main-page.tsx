import { getDailySeed } from '@/features/daily-challenge';
import { ClassicMenu } from './classic-menu';
import { Ridge } from './ridge';
import type { TLocale } from '@/shared/model';

export function MainPage({
    classic = false,
    language,
}: { classic?: boolean; language?: TLocale } = {}) {
    if (classic) return <ClassicMenu language={language} />;
    return <Ridge language={language} daily={getDailySeed()} />;
}
