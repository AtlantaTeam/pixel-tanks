import { TankEmblem } from '@/entities/tank-skins';
import type { TTrack } from '@/shared/lib/audio';
import styles from './console.module.css';

// Обложки на сетке 24×24. Один и тот же зелёный экипаж у двух треков Андрея.
const TANK = 'M3 13h3v-3h3V8h6v2h3V8h4v3h-5v4H3zM4 16h16v3H4z';
const COVERS: Record<TTrack, readonly [string, string, string]> = {
    battle: ['#b8ff5d', '#386413', TANK],
    menu: ['#b8ff5d', '#386413', TANK],
    hope: [
        '#ffce54',
        '#b44418',
        'M11 3h2v3h-2zM3 11h3v2H3zm15 0h3v2h-3zM6 5h2v2H6zm10 0h2v2h-2zM9 8h6v2h2v5H7v-5h2zM3 16h18v2H3zm4 3h10v2H7z',
    ],
    acid: ['#c9ff36', '#427315', 'M9 3h6v2h-1v6l6 7v3H4v-3l6-7V5H9zM8 16h8l-4-5z'],
    desert: [
        '#ff9850',
        '#9e2f1e',
        'M11 4h3v1h1v9h3V9h3v6h-1v2h-5v3h-5v-6H6v-2H4V7h3v4h3V5h1zM4 20h17v1H4z',
    ],
    night: [
        '#8fd9ff',
        '#4042b9',
        'M10 4h6v2h-3v2h-2v5h2v2h5v-2h2v4h-2v2h-3v2H8v-2H6v-2H4v-7h2V7h2V5h2zm8 2h1v2h2v1h-2v2h-1V9h-2V8h2z',
    ],
    steel: [
        '#e59aff',
        '#7a21b6',
        'M7 4h10v2h2v2h1v8h-4v4h-2v-3h-1v3h-2v-3h-1v3H8v-4H4V8h1V6h2zM7 9v4h4v-2H9V9zm10 0h-2v2h-2v2h4z',
    ],
    party: [
        '#ff84a9',
        '#ad2258',
        'M11 3h2v3h2v3h7v2h-2v2h-2v2h-1v3h1v3h-3v-2h-2v-1h-2v1H9v2H6v-3h1v-3H6v-2H4v-2H2V9h7V6h2z',
    ],
    hero: [
        '#ffcf4b',
        '#982b86',
        'M3 6h2v2h2v2h2V8h1V6h1V4h2v2h1v2h1v2h2V8h2V6h2v5h-1v5H4v-5H3zM5 18h14v2H5z',
    ],
};

export function TrackArt({ id }: { id: TTrack }) {
    const [rim, shade, path] = COVERS[id];
    return (
        <svg
            className={styles.cover}
            viewBox="0 0 24 24"
            shapeRendering="crispEdges"
            aria-hidden="true"
        >
            <path d="M1 0h22v1h1v22h-1v1H1v-1H0V1h1z" fill={shade} />
            <path d="M0 0h24v1H0zM0 1h1v22H0z" fill={rim} />
            <path d="M2 2h20v20H2z" fill="#08091e" opacity=".65" />
            <path d="M2 2h16L2 17zM13 21l8-8v4l-4 4z" fill={rim} opacity=".13" />
            <path d={path} transform="translate(0 1)" fill="#080617" fillRule="evenodd" />
            <path d={path} fill={rim} fillRule="evenodd" />
            <path d="M2 2h8v1H2zM21 19h1v3h-3v-1h2z" fill="#fff" opacity=".6" />
        </svg>
    );
}

export function Meter({ active }: { active: boolean }) {
    return (
        <span aria-hidden className={styles.meter} data-playing={active}>
            <i />
            <i />
            <i />
            <i />
            <i />
        </span>
    );
}

export function SoundBooth({ active }: { active: boolean }) {
    return (
        <div className={styles.booth} data-playing={active} aria-hidden>
            <div className={styles.bars}>
                {Array.from({ length: 29 }, (_, i) => (
                    <i
                        key={i}
                        style={{
                            height: 12 + ((i * 37) % 86) + '%',
                            animationDelay: -(i % 9) * 0.092 + 's',
                        }}
                    />
                ))}
            </div>
            <TankEmblem className={styles.dj}>
                <g shapeRendering="crispEdges">
                    <path
                        d="M66 74V47H78V34H92V23H152V32H170V42H180V69"
                        stroke="#08091c"
                        strokeWidth="18"
                        fill="none"
                    />
                    <path
                        d="M66 74V47H78V34H92V23H152V32H170V42H180V66"
                        stroke="#818bb5"
                        strokeWidth="9"
                        fill="none"
                    />
                    <path d="M95 18H150V24H95zM77 31h9v5h-9z" fill="#fffada" />
                    <path d="M48 54H86V61H94V107H86V115H48V106H40V62H48Z" fill="#0c081d" />
                    <path d="M48 62H82V107H48Z" fill="#982cdb" />
                    <path d="M48 62H82V68H56V97H48Z" fill="#eba1ff" />
                    <path d="M65 70H86V106H65Z" fill="#472481" />
                    <path d="M63 75H76V100H63V94H57V81H63Z" fill="#10102a" />
                    <path d="M61 84h4v8h-4zM68 79h4v17h-4zM75 82h4v11h-4z" fill="#ffda54" />
                    <path d="M75 113H84V127H60V140H26V174H17V133H49V120H75Z" fill="#0c091f" />
                    <path d="M18 146h3v25h-3zM31 134H53V137H31Z" fill="#9495ad" />
                </g>
            </TankEmblem>
            <svg className={styles.note} viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 6h4V4h5V2h5v15h-2v2h-5v-2h-1v-3h2v-2h4V7h-5v2H9v11H7v2H2v-2H1v-4h2v-2h4z" />
            </svg>
        </div>
    );
}
