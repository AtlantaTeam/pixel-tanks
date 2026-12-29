export function pixelGlyph(rows: readonly string[], colors: Record<string, string>) {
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
            viewBox={`0 0 ${Math.max(...rows.map((row) => row.length))} ${rows.length}`}
            shapeRendering="crispEdges"
        >
            {Array.from(paths, ([c, d]) => (
                <path key={c} d={d} fill={colors[c]} />
            ))}
        </svg>
    );
}
