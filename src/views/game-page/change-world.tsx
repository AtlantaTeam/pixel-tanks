import Link from 'next/link';
import { changeWorld } from '@/features/game-engine';
import { useI18n } from '@/shared/lib/i18n';
import { patchPlayerSettings } from '@/shared/lib/player-settings';
import { DEFAULT_WORLD, type TWorld, type TVersus } from '@/shared/model';
import { BATTLE_TEXT as TEXT } from './battle.messages';
import { ROOM_TEXT } from './room.messages';

/** В новый мир переходит только состав игроков. Сид, поле вызова,
 * потраченные патроны и признаки боя дня в адрес не попадают. */
export function ChangeWorld({
    world = DEFAULT_WORLD,
    versus,
}: {
    world?: TWorld;
    versus?: TVersus;
}) {
    const { t } = useI18n();
    const next = changeWorld(world);
    const mode = versus
        ? 'mode=' + versus.mode + '&assist=' + versus.assist.map(Number).join('')
        : 'look=wow';
    return (
        <Link
            className="armor-key battle-travel"
            prefetch={false}
            href={'/game?' + mode + '&world=' + next}
            onNavigate={() => patchPlayerSettings({ world: next })}
        >
            {t(TEXT.changeWorld)}
            <small>{t(ROOM_TEXT[next])} →</small>
        </Link>
    );
}
