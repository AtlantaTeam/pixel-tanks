/** Растрируем один раз при сборке атласа. Пробелы в масках прозрачны. */
export function surface(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d')!;
}

export function stamp(
    ctx: CanvasRenderingContext2D,
    palette: Readonly<Record<string, string>>,
    x: number,
    y: number,
    rows: readonly string[],
) {
    for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        for (let i = 0; i < row.length; i++) {
            if (row[i] === ' ') continue;
            ctx.fillStyle = palette[row[i]];
            ctx.fillRect(x + i, y + j, 1, 1);
        }
    }
}

export function halo(color: string) {
    const ctx = surface(128, 128);
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.22, color + 'b0');
    gradient.addColorStop(0.55, color + '42');
    gradient.addColorStop(1, color + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return ctx.canvas;
}
