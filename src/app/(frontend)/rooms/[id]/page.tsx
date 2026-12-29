import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { APP_NAME } from '@/shared/config';
import { getI18n } from '@/shared/lib/i18n';
import { roomPreview } from '@/features/battle-rooms';
import { RoomPage, ROOM_TEXT as TEXT } from '@/views/game-page';
import { getRequestLocale } from '../../request-locale';

type TProps = { params: Promise<{ id: string }> };
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
    const { id } = await params;
    const invitation = roomPreview(id);
    const locale = await getRequestLocale();
    const { t } = getI18n(locale);
    const meta: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
    if (!invitation) return { ...meta, title: t(TEXT.expired) };
    const { mode, world } = invitation;
    const host = (await headers()).get('host');
    const site =
        host === 'dev.pixeltanks.ru' ? 'https://dev.pixeltanks.ru' : 'https://pixeltanks.ru';
    const title = t(TEXT.invitation, { world: t(TEXT[world]), name: APP_NAME });
    const description =
        world === 'moon'
            ? t(mode === 'duel' ? TEXT.rocketDuel : TEXT.rocketTeam)
            : t(mode === 'duel' ? TEXT.inviteDuel : TEXT.inviteTeam);
    const image = site + '/home/share-' + locale + '.jpg';
    return {
        ...meta,
        title,
        description,
        openGraph: {
            title,
            description,
            url: site + '/rooms/' + id,
            siteName: APP_NAME,
            images: [{ url: image, alt: t(TEXT[mode]) }],
        },
        twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
}

export default async function Page({ params }: TProps) {
    const { id } = await params;
    return <RoomPage id={id} key={id} />;
}
