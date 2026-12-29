'use client';

import type { TReplay, TReplayV6 } from '@/entities/replays';
import { useI18n, type TMessage } from '@/shared/lib/i18n';
import { ShareButton } from '@/shared/ui';
import { buildReplaySharePayload } from '../../lib/build-replay-share-payload';

const LABEL = { ru: 'Поделиться реплеем', en: 'Share replay' } satisfies TMessage;

type TShareReplayButtonProps = TReplay | TReplayV6;

export function ShareReplayButton(replay: TShareReplayButtonProps) {
    const { t, locale } = useI18n();
    return (
        <ShareButton
            label={t(LABEL)}
            variant="outline"
            fullWidth
            buildPayload={() =>
                buildReplaySharePayload({
                    ...replay,
                    locale,
                    origin: window.location.origin,
                })
            }
        />
    );
}
