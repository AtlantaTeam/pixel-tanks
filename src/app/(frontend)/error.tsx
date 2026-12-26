'use client';

import { BattleStatus } from '@/widgets/battle-status';

export default function FrontendError({ retry }: { retry: () => void }) {
    return <BattleStatus kind="error" retry={retry} />;
}
