import { getDailySeed } from '@/features/daily-challenge';
import { ClassicMenu } from './classic-menu';
import { Ridge } from './ridge';
import type { TMenuLocale } from './menu-locale';

export function MainPage({
    classic = false,
    locale = 'ru',
}: { classic?: boolean; locale?: TMenuLocale } = {}) {
    if (classic) return <ClassicMenu />;
    return <Ridge locale={locale} daily={getDailySeed()} />;
}
