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
    const paths = new Map<string, string>();
    for (let y = 0; y < rows.length; y++) {
        for (let x = 0; x < rows[y].length; x++) {
            const c = rows[y][x];
            if (c === ' ') continue;
            paths.set(c, (paths.get(c) ?? '') + 'M' + x + ' ' + y + 'h1v1h-1z');
        }
    }
    return (
        <svg
            aria-hidden="true"
            viewBox={`0 0 ${rows[0].length} ${rows.length}`}
            shapeRendering="crispEdges"
        >
            {Array.from(paths, ([c, d]) => (
                <path key={c} d={d} fill={colors[c]} />
            ))}
        </svg>
    );
}

const ICONS = new Map(WEAPON_KIND_ORDER.map((kind) => [kind, glyph(kind)]));
export function WeaponGlyph({ kind }: { kind: EWeaponKind }) {
    return ICONS.get(kind);
}
