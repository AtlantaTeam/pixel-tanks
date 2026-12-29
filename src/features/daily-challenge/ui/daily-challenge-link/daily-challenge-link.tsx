'use client';

import { useI18n, type TDictionary } from '@/shared/lib/i18n';
import type { TPlayerSettings } from '@/shared/model';
import Link from 'next/link';
import { buttonClasses } from '@/shared/ui';
import { getDailySeed } from '../../lib/daily-seed';

const TEXT = { daily: { ru: 'Бой дня', en: 'Daily battle' } } satisfies TDictionary;

export function DailyChallengeLink({ look = 'auto' }: { look?: TPlayerSettings['look'] } = {}) {
    const { t } = useI18n();
    const view = look === 'auto' ? '' : `&look=${look}`;
    const seed = getDailySeed();
    return (
        <Link href={`/game?seed=${seed}${view}`} className={buttonClasses('ghost', 'md')}>
            {t(TEXT.daily)}
        </Link>
    );
}
