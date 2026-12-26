/** Координаты в логических пикселях. Внизу оставляем место для кнопок,
 * в портрете — ещё и для выбора брони под машинами. */
export function composeMenu(width: number, height: number) {
    const portrait = width <= height * 0.98;
    const short = height < 540;
    const ridge = Math.round(height * (portrait ? 0.544 : short ? 0.63 : 0.626));
    const playerX = Math.round(width * (portrait ? 0.246 : 0.205));
    const hull = Math.round(
        Math.min(width * (portrait ? 0.317 : 0.237), height * (short ? 0.325 : 0.311)),
    );
    const maxBottom = ridge - Math.round(hull * 0.68) - Math.max(7, Math.round(height * 0.015));
    const minTop = short && !portrait ? 12 : width <= 740 ? 69 : 78;
    const logoWidth = Math.max(
        1,
        Math.floor(
            Math.min(
                width * (portrait ? 0.9 : short ? 0.44 : 0.53),
                height * 0.82,
                ((maxBottom - minTop) * 1140) / 490,
            ),
        ),
    );
    const logoHeight = Math.round((logoWidth * 490) / 1140);
    const top = Math.max(minTop, Math.round((ridge - logoHeight) * (portrait ? 0.435 : 0.39)));
    return {
        width,
        height,
        portrait,
        short,
        ridge,
        playerX,
        hull,
        logoWidth,
        logoHeight,
        logoX: Math.round((width - logoWidth) / 2),
        logoY: Math.min(top, maxBottom - logoHeight),
    };
}
export type TMenuLayout = ReturnType<typeof composeMenu>;

export function ridgeHeights(layout: TMenuLayout) {
    const { width, height, ridge, playerX, hull, portrait } = layout;
    const heights = new Array<number>(width);
    for (let i = 0; i < width; i++) {
        const d = Math.min(i, width - i) - playerX;
        const u = Math.min(
            1,
            Math.max(0, (d - hull * 0.39) / (width * 0.5 - playerX - hull * 0.39)),
        );
        const edge = Math.max(0, -d - hull * 0.46);
        const rock =
            Math.sin(i * 0.024) * 0.57 +
            Math.sin(i * 0.081) * 0.26 +
            Math.cos(i * 0.29) * 0.12 +
            Math.sin(i * 0.47) * 0.05;
        const detail = Math.min(1, Math.max(0, (Math.abs(d) - hull * 0.35) / (hull * 0.24)));
        const y =
            ridge -
            d * 0.091 +
            edge * 0.28 +
            Math.sin(u * Math.PI * 0.5) ** 1.5 * (height * (portrait ? 0.092 : 0.15) + hull * 0.1) +
            detail * rock * hull * 0.073;
        heights[i] = height - Math.round(y);
    }
    return heights;
}

export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const smooth = (t: number) => {
    const u = clamp01(t);
    return u * u * (3 - 2 * u);
};
