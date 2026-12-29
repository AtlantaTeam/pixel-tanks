'use client';

import { lazy, Suspense, useContext } from 'react';
import { SpaceCrew } from '../pilot-tank/pilot-tank';
import { pixelGlyph } from './pixel-glyph';
import { type EWeaponKind, WEAPON_KIND_ORDER } from '@/shared/model';
import { WEAPON_SPECS } from '../../lib/weapon-specs';
import { CHARGES, chargeColors } from '../../lib/wow/weapon-art';

// Увеличенная пиксельная маска пули с обложки для маленькой ячейки.
const SHELL = [
    '  kkkkkkkkkkkkkk   ',
    ' khkwlwwwwwwllhhk  ',
    'kyoklyyyyyyyylllhk ',
    'kyrkyywwwwwwwwwwyk ',
    'korkhyyyyyyyyyhyyyk',
    'korkoyyyyyyyyooyook',
    'kdrkroooooooorrrrk ',
    ' kdkrrrrrrrrrrrdk  ',
    '  kkkkkkkkkkkkkk   ',
];

function glyph(kind: EWeaponKind) {
    const spec = WEAPON_SPECS[kind];
    const colors: Record<string, string> = chargeColors(spec);
    const mask = CHARGES[spec.silhouette].mask;
    const rows = mask.length ? mask : SHELL;
    return pixelGlyph(rows, colors);
}

const ICONS = new Map(WEAPON_KIND_ORDER.map((kind) => [kind, glyph(kind)]));
const LunarGlyph = lazy(() => import('./lunar-glyph'));

export function WeaponGlyph({ kind }: { kind: EWeaponKind }) {
    const moon = useContext(SpaceCrew);
    const icon = ICONS.get(kind);
    return moon ? (
        <Suspense fallback={icon}>
            <LunarGlyph kind={kind} />
        </Suspense>
    ) : (
        icon
    );
}
