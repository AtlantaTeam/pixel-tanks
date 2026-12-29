import { whenDecoded } from '@/shared/lib/canvas';

/** Вырезки docs/images/pixel-tanks-hero.png в /game/hero-parts.png.
 * Обе машины разобраны на части и выровнены относительно гусениц.
 * Координаты в пикселях атласа, порядок аргументов как у drawImage. */
export const HERO_ATLAS = {
    playerHull: [0, 0, 276, 84],
    enemyHull: [280, 0, 244, 84],
    playerTurret: [0, 88, 174, 80],
    enemyTurret: [180, 88, 174, 80],
    playerBarrel: [360, 88, 120, 40],
    enemyBarrel: [360, 136, 88, 40],
    playerAntenna: [484, 88, 23, 52],
    enemyAntenna: [510, 88, 23, 52],
    shell: [0, 176, 50, 28],
    rockA: [54, 176, 36, 36],
    rockB: [94, 176, 36, 36],
    rockC: [132, 176, 44, 44],
    smallCloud: [195, 169, 136, 54],
    turf: [0, 224, 480, 56],
    stones: [0, 288, 256, 64],
    cloud: [264, 288, 244, 95],
    fire: [0, 384, 144, 112],
} as const;

export const ROCKS = [HERO_ATLAS.rockA, HERO_ATLAS.rockB, HERO_ATLAS.rockC] as const;

let sheet: Promise<HTMLImageElement | undefined> | undefined;

export function loadHeroParts() {
    sheet ??= new Promise<HTMLImageElement | undefined>((resolve) => {
        const image = new Image();
        image.onload = () => void whenDecoded(image).then(resolve);
        image.onerror = () => {
            sheet = undefined;
            resolve(undefined);
        };
        image.src = '/game/hero-parts.png';
    });
    return sheet;
}
