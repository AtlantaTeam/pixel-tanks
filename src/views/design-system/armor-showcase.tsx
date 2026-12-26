import { useState } from 'react';
import { type EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import { useI18n } from '@/shared/lib/i18n';
import { MAX_WIND, type TSkyPresetId, WEAPON_RULES } from '@/features/game-engine';
import { ArmorGauge, AirGauge } from '@/widgets/top-hud';
import { Magazine } from '@/widgets/game-controls';
import { TEXT } from './armor-showcase.messages';

const STOCK = WEAPON_KIND_ORDER.map((id) => WEAPON_RULES[id].ammo);

export function ArmorShowcase() {
    const { t } = useI18n();
    const [sky, setSky] = useState<TSkyPresetId>('day');
    const [selected, setSelected] = useState<EWeaponKind>(WEAPON_KIND_ORDER[0]);
    const [counts, setCounts] = useState(STOCK);
    const index = WEAPON_KIND_ORDER.indexOf(selected);
    const empty = !counts[index];
    function fire() {
        setCounts(counts.map((count, i) => (i === index ? Math.max(0, count - 1) : count)));
    }
    return (
        <div className="battle armor-showcase" data-sky={sky}>
            <div className="armor-plate">
                <i className="armor-studs" aria-hidden="true" />
                <h3 className="armor-title">{t(TEXT.heading)}</h3>
                <div role="group" aria-label={t(TEXT.surface)} className="flex flex-wrap gap-2">
                    {(['day', 'sunset', 'night'] as const).map((id) => (
                        <button
                            className="armor-key"
                            type="button"
                            aria-pressed={id === sky}
                            key={id}
                            onClick={() => setSky(id)}
                        >
                            {t(TEXT[id])}
                        </button>
                    ))}
                </div>
                <strong>{t(TEXT.crew)}</strong>
                <div className="grid gap-3 md:grid-cols-2">
                    <ArmorGauge hp={100} active />
                    <ArmorGauge hp={24} enemy />
                    <AirGauge wind={-MAX_WIND} />
                    <AirGauge wind={0} />
                </div>
                <strong>{t(TEXT.shots)}</strong>
                <Magazine selected={selected} counts={counts} onSelect={setSelected} />
                <div className="flex flex-wrap items-center gap-3">
                    <button className="armor-fire" type="button" onClick={fire} disabled={empty}>
                        {t(empty ? TEXT.empty : TEXT.fire)}
                    </button>
                    <button className="armor-key" type="button" onClick={() => setCounts(STOCK)}>
                        {t(TEXT.reload)}
                    </button>
                    <button className="armor-fire" type="button" disabled>
                        {t(TEXT.empty)}
                    </button>
                </div>
            </div>
        </div>
    );
}
