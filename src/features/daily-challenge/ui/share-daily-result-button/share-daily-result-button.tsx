'use client';

import { useI18n, type TMessage } from '@/shared/lib/i18n';
import { ShareButton } from '@/shared/ui';
import { buildDailyShareText } from '../../lib/build-share-text';

const LABEL = { ru: 'Поделиться', en: 'Share' } satisfies TMessage;

type TShareDailyResultButtonProps = {
    points: number;
    seed: string;
    wow?: boolean;
};

export function ShareDailyResultButton({ points, seed, wow }: TShareDailyResultButtonProps) {
    const { t, locale } = useI18n();
    return (
        <ShareButton
            label={t(LABEL)}
            buildPayload={() =>
                buildDailyShareText({ points, seed, wow, locale, origin: window.location.origin })
            }
        />
    );
}
