import { type EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import { WEAPON_SPECS } from '../../lib/weapon-specs';
import { MOON_CHARGES } from '../../lib/wow/worlds/moon/charges';
import { pixelGlyph } from './pixel-glyph';

const ICONS = new Map(
    WEAPON_KIND_ORDER.map((kind) => {
        const { mask, colors } = MOON_CHARGES[WEAPON_SPECS[kind].silhouette];
        return [kind, pixelGlyph(mask, colors)];
    }),
);

export default function LunarGlyph({ kind }: { kind: EWeaponKind }) {
    return ICONS.get(kind);
}
