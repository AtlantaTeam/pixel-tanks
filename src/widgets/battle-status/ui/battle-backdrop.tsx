import styles from './battle-status.module.css';

// На заставке нет движка. Три силуэта составлены на сетке в 400 столбцов.
// Мелкие неровности разбивают прямую лестницу пикселей у линии леса.
function ridge(points: number[], trees = false) {
    let path = 'M0 164';
    for (let i = 0; i < 400; i++) {
        const d = (i / 400) * (points.length - 1);
        const j = Math.floor(d);
        const y = points[j] + (points[j + 1] - points[j]) * (d - j);
        const pine = trees
            ? Math.max(0, 1 - Math.abs((i % 9) - 4) * 0.28) * (6 + ((i * 3) % 7))
            : 0;
        path += 'V' + Math.round(y - pine) + 'h1';
    }
    return path + 'V164Z';
}

const FAR = ridge([43, 21, 55, 72, 48, 68, 85, 57, 38, 61, 73, 53, 24, 51, 36]);
const NEAR = ridge([64, 40, 77, 54, 94, 61, 83, 98, 63, 38, 78, 41, 57]);
const FOREST = ridge([38, 72, 93, 76, 105, 116, 124, 101, 108, 88, 68, 58, 43], true);
const STARS = Array.from(
    { length: 78 },
    (_, i) => 'M' + ((13 + i * 97) % 400) + ' ' + ((4 + i * i * 41 + 37 * i) % 119) + 'h1v1h-1Z',
).join('');

export function BattleBackdrop({ field }: { field?: { width: number; height: number } }) {
    return (
        <div className={styles.vista} aria-hidden="true">
            {!field && <i className={styles.moon} />}
            <svg viewBox="0 0 400 160" preserveAspectRatio="none" shapeRendering="crispEdges">
                <path fill="#ccd6ff" d={STARS} />
                <path
                    fill="#fff9bd"
                    d="M37 23h2v2h2v1h-2v2h-2v-2h-2v-1h2zM326 13h1v2h2v1h-2v2h-1v-2h-2v-1h2zM102 57h1v2h2v1h-2v2h-1v-2h-2v-1h2z"
                />
            </svg>
            <svg viewBox="0 0 400 164" preserveAspectRatio="none" shapeRendering="crispEdges">
                <path fill="#11234f" d={FAR} />
                <path
                    fill="#080d29"
                    opacity=".53"
                    d="M29 21 93 98H66L21 48 30 55 21 40ZM229 38 273 87H253L220 52 230 58 219 47ZM343 24 375 68H360L340 49 344 52 334 39Z"
                />
                <path fill="#091431" d={NEAR} />
                <path
                    fill="#152458"
                    opacity=".6"
                    d="M33 40 77 103H56L24 59 36 68 23 50ZM300 38 325 80H314L293 53 302 59 297 44Z"
                />
                <path fill="#04091d" d={FOREST} />
            </svg>
            {field && (
                <div className={styles.map}>
                    <i
                        style={{
                            aspectRatio: field.width / field.height,
                            width: 'min(100cqw,' + (100 * field.width) / field.height + 'cqh)',
                        }}
                    />
                </div>
            )}
        </div>
    );
}
