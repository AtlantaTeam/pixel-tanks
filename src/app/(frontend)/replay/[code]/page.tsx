import type { Metadata } from 'next';
import { decodeBattleReplay } from '@/entities/replays';
import { APP_NAME } from '@/shared/config';
import { getI18n, type TDictionary } from '@/shared/lib/i18n';
import { getRequestLocale } from '../../request-locale';
import { ReplayPage } from '@/views/replay-page';

type TPageProps = {
    params: Promise<{ code: string }>;
    searchParams: Promise<{ look?: string | string[] }>;
};

const TEXT = {
    missing: { ru: 'Реплей не найден — {name}', en: 'Replay not found — {name}' },
    title: { ru: 'Реплей боя — {name}', en: 'Battle replay — {name}' },
    description: {
        ru: 'Покадровое воспроизведение боя в {name}.',
        en: 'Watch a battle in {name}.',
    },
} satisfies TDictionary;

export async function generateMetadata({ params }: TPageProps): Promise<Metadata> {
    const { code } = await params;
    const { t } = getI18n(await getRequestLocale());
    if (!decodeBattleReplay(code)) {
        return {
            title: t(TEXT.missing, { name: APP_NAME }),
            robots: { index: false, follow: false },
        };
    }
    return {
        title: t(TEXT.title, { name: APP_NAME }),
        description: t(TEXT.description, { name: APP_NAME }),
    };
}

export default async function Page({ params, searchParams }: TPageProps) {
    const { code } = await params;
    const { look } = await searchParams;
    return (
        <ReplayPage
            code={code}
            wow={look === 'wow' ? true : look === 'classic' ? false : undefined}
            locale={await getRequestLocale()}
        />
    );
}
