'use client';

import { useRouter } from 'next/navigation';
import { MusicScreen } from '@/features/music-player';

/** Прямая ссылка показывает страницу, переход с пульта сохраняет бой под окном. */
export function MusicPage({ overlay = false }: { overlay?: boolean }) {
    const router = useRouter();
    return <MusicScreen close={overlay ? () => router.back() : undefined} />;
}
