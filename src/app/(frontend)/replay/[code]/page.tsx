import type { Metadata } from 'next';
import { decodeBattleReplay } from '@/entities/replays';
import { pageMetadata } from '../../page-metadata';
import { LanguageSwitch } from '@/shared/ui';
import { ReplayPage } from '@/views/replay-page';

type TPageProps = {
    params: Promise<{ code: string }>;
    searchParams: Promise<{ look?: string | string[]; preview?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: TPageProps): Promise<Metadata> {
    const { code } = await params;
    return pageMetadata(
        decodeBattleReplay(code) ? 'replay' : 'missing',
        (await searchParams).preview,
    );
}

export default async function Page({ params, searchParams }: TPageProps) {
    const { code } = await params;
    const { look } = await searchParams;
    return (
        <>
            <LanguageSwitch variant={look === 'classic' ? 'classic' : 'steel'} floating />
            <ReplayPage
                code={code}
                wow={look === 'wow' ? true : look === 'classic' ? false : undefined}
            />
        </>
    );
}
