import { encodeBattleReplay, type TReplay, type TReplayV6 } from '@/entities/replays';
import { getI18n, type TDictionary } from '@/shared/lib/i18n';
import type { TLocale } from '@/shared/model';
import { APP_NAME } from '@/shared/config';
import type { TSharePayload } from '@/shared/lib/share';

export type TBuildReplayShareInput = (TReplay | TReplayV6) & { origin: string; locale?: TLocale };

const TEXT = {
    title: { ru: '{name} — Реплей боя', en: '{name} — battle replay' },
    invitation: { ru: 'Смотри мой бой в {name}!', en: 'Watch my battle in {name}!' },
} satisfies TDictionary;

/** Собирает приглашение «Поделиться» с ссылкой на покадровый реплей боя. */
export function buildReplaySharePayload({
    origin,
    locale,
    ...replay
}: TBuildReplayShareInput): TSharePayload {
    const { t } = getI18n(locale ?? 'ru');
    const code = encodeBattleReplay(replay);
    const look = replay.version === 6 && replay.rulesVersion === 2 ? '?look=wow' : '';
    const preview = locale ? (look ? '&preview=' : '?preview=') + locale : '';
    return {
        title: t(TEXT.title, { name: APP_NAME }),
        text: t(TEXT.invitation, { name: APP_NAME }),
        url: `${origin}/replay/${code}${look}${preview}`,
    };
}
