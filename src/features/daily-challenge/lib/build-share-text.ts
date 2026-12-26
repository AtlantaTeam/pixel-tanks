import { APP_NAME } from '@/shared/config';
import type { TLocale } from '@/shared/model';
import { getI18n, type TDictionary } from '@/shared/lib/i18n';

const TEXT = {
    title: { ru: '{name} — Бой дня', en: '{name} — daily battle' },
    invitation: {
        ru: 'Мой результат в «Бое дня» {name} — {points} {unit}! Повтори с тем же ветром и террейном:',
        en: 'I scored {points} {unit} in the {name} daily battle! Try the same wind and terrain.',
    },
} satisfies TDictionary;

export type TBuildDailyShareTextInput = {
    points: number;
    seed: string;
    origin: string;
    locale?: TLocale;
    wow?: boolean;
};

export type TDailySharePayload = {
    title: string;
    text: string;
    url: string;
};

/** Собирает текст приглашения для «Поделиться» результатом «Боя дня». */
export function buildDailyShareText({
    points,
    seed,
    origin,
    locale = 'ru',
    wow,
}: TBuildDailyShareTextInput): TDailySharePayload {
    const { t, plural } = getI18n(locale);
    const unit = plural(points, {
        ru: { one: 'очко', few: 'очка', many: 'очков' },
        en: { one: 'point', other: 'points' },
    });
    return {
        title: t(TEXT.title, { name: APP_NAME }),
        text: t(TEXT.invitation, { name: APP_NAME, points, unit }),
        url: `${origin}/game?seed=${seed}${wow === undefined ? '' : wow ? '&look=wow' : '&look=classic'}`,
    };
}
