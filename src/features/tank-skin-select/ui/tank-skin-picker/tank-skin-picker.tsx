'use client';

import { clsx } from 'clsx';
import { useI18n, type TDictionary } from '@/shared/lib/i18n';
import { TANK_SKINS, TankSkinPreview, useTankSkinPreference } from '@/entities/tank-skins';

/**
 * Пикер скина танка (issue #481) — «выбор в настройках». Косметика: выбор
 * влияет только на вид (см. `tank-skin-parity.test.ts`), сохраняется в
 * `localStorage` (профиля/бэкенда ещё нет, шаг 7 роадмапа) и переживает
 * перезагрузку страницы. Показывает весь реестр — та же витрина выбора,
 * что и на `/design-system` (секция «Скины танков»), но интерактивная.
 */
const TEXT = {
    title: { ru: 'Скин танка', en: 'Tank skin' },
    classic: { ru: 'Классика', en: 'Classic' },
    heavy: { ru: 'Тяжёлый', en: 'Heavy' },
    verdant: { ru: 'Изумруд', en: 'Emerald' },
    crimson: { ru: 'Багрянец', en: 'Crimson' },
    amber: { ru: 'Янтарь', en: 'Amber' },
} satisfies TDictionary;

export function TankSkinPicker() {
    const { t } = useI18n();
    const { skinId, setSkinId } = useTankSkinPreference();

    return (
        <fieldset className="flex w-full max-w-3xl min-w-0 flex-col gap-3">
            <legend className="font-ui text-label tracking-[0.14em] text-text-muted uppercase">
                {t(TEXT.title)}
            </legend>
            <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                {TANK_SKINS.map((skin) => {
                    const isSelected = skin.id === skinId;
                    return (
                        <button
                            key={skin.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSkinId(skin.id)}
                            className={clsx(
                                'flex flex-col items-center gap-2 border-[length:var(--border-w)] bg-surface px-2 py-3 transition-colors',
                                isSelected
                                    ? 'border-[color:var(--accent)] shadow-[var(--glow)]'
                                    : 'border-border hover:border-border-strong',
                            )}
                        >
                            <TankSkinPreview skin={skin} className="w-full" />
                            <span className="text-center font-ui text-[10px] text-text-muted">
                                {t(TEXT[skin.geometry.id])} · {t(TEXT[skin.palette.id])}
                            </span>
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}
