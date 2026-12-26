import type { Tank } from '../tank';
import { WORLD_UNITS } from '../world-scale';
import { HERO_ATLAS } from './hero-atlas';
import { stamp, surface } from './pixel-art';

// Части docs/images/pixel-tanks-hero.png отделены друг от друга и выровнены
// по горизонту. Силуэты асимметричны, из-за этого правый спрайт не зеркалим.
function piece(sheet: HTMLImageElement, x: number, y: number, width: number, height: number) {
    const ctx = surface(width, height);
    ctx.drawImage(sheet, x, y, width, height, 0, 0, width, height);
    // Поднимаем полутона стали при уменьшении в три-восемь раз.
    // Сохраняем чёрный контур и белки глаз.
    const pixels = ctx.getImageData(0, 0, width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
        for (let c = 0; c < 3; c++) {
            const v = pixels.data[i + c];
            pixels.data[i + c] = v + v * (1 - v / 255) * 0.45;
        }
    }
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
}

const MINI_PALETTE = { k: '#090611', w: '#ffffff', s: '#c4bee0', p: '#efe2ff' };
const EYE = [
    'kk       ',
    'kkkk     ',
    ' kkkkk  k',
    ' kwwkkkkk',
    ' kwwwkkk ',
    ' kwwwkwk ',
    '  kwwwk  ',
    '   kkk   ',
];
const STAR = ['   w   ', '  www  ', 'swwwwws', '  www  ', ' sw ws '];
const SKULL = [' pppp ', 'pppppp', 'pkppkp', 'pkppkp', ' pkkp ', ' p pp '];

// На экране 390 px одно только уменьшение превратило бы глаз в три точки.
// Накладываем крупную маску в своей сетке, пока не повернули корпус по склону.
function smallTurret(turret: HTMLCanvasElement, enemy: boolean) {
    const ctx = surface(27, 13);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(turret, 0, 0, 27, 13);
    if (enemy) {
        ctx.translate(27, 0);
        ctx.scale(-1, 1);
    }
    ctx.fillStyle = enemy ? '#ffc9fb' : '#eafa73';
    ctx.fillRect(10, 1, 7, 1);
    ctx.fillRect(17, 2, 4, 1);
    stamp(ctx, MINI_PALETTE, enemy ? 14 : 13, 3, EYE);
    stamp(ctx, MINI_PALETTE, enemy ? 4 : 5, 5, enemy ? SKULL : STAR);
    const out = surface(108, 52);
    out.imageSmoothingEnabled = false;
    out.drawImage(ctx.canvas, 0, 0, 108, 52);
    return out.canvas;
}

// Для маленького экрана подчёркиваем ступицы и верхнюю грань полки.
// На большой машине эти блики уже есть на исходном рисунке.
function smallHull(hull: HTMLCanvasElement, enemy: boolean) {
    const ctx = surface(42, 13);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(hull, 0, 0, 42, 13);
    ctx.fillStyle = enemy ? '#d67fff' : '#c3e843';
    ctx.fillRect(enemy ? 11 : 21, 1, 11, 1);
    ctx.fillStyle = enemy ? '#fbceff' : '#fcff97';
    ctx.fillRect(enemy ? 10 : 29, 1, 3, 1);
    for (let i = 0; i < (enemy ? 4 : 5); i++) {
        const x = enemy ? 15 + i * 7 : 5 + i * 6;
        ctx.fillStyle = '#ada2ac';
        ctx.fillRect(x - 1, 6, 2, 1);
        ctx.fillStyle = enemy ? '#df80ff' : '#a2dd2c';
        ctx.fillRect(x, 8, 1, 1);
    }
    return ctx.canvas;
}

function litArmor(sprite: HTMLCanvasElement) {
    const ctx = surface(sprite.width, sprite.height);
    ctx.drawImage(sprite, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    const light = ctx.createLinearGradient(0, 0, 0, sprite.height);
    light.addColorStop(0, '#ffec96');
    light.addColorStop(0.4, '#ff72135c');
    light.addColorStop(1, '#ff4a0733');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, sprite.width, sprite.height);
    return ctx.canvas;
}

export function makeTankArt(sheet: HTMLImageElement, enemy: boolean) {
    const turret = enemy
        ? piece(sheet, ...HERO_ATLAS.enemyTurret)
        : piece(sheet, ...HERO_ATLAS.playerTurret);
    const hull = enemy
        ? piece(sheet, ...HERO_ATLAS.enemyHull)
        : piece(sheet, ...HERO_ATLAS.playerHull);
    const mini = smallTurret(turret, enemy);
    return {
        enemy,
        hull,
        smallHull: smallHull(hull, enemy),
        lit: litArmor(turret),
        litMini: litArmor(mini),
        turret,
        mini,
        barrel: enemy
            ? piece(sheet, ...HERO_ATLAS.enemyBarrel)
            : piece(sheet, ...HERO_ATLAS.playerBarrel),
        antenna: enemy
            ? piece(sheet, ...HERO_ATLAS.enemyAntenna)
            : piece(sheet, ...HERO_ATLAS.playerAntenna),
    };
}

type TArt = ReturnType<typeof makeTankArt>;

export function hullWidth(tankWidth: number) {
    return tankWidth * (tankWidth <= 39 ? 1.36 : 1.22);
}

/** Декоративное утолщение дульного среза. Пуля появляется внутри
 * него, вспышка — с внешнего края. Расчёт выстрела остаётся в Tank. */
export function muzzleExtension(scale: number) {
    return 10 * scale;
}

/** Низ гусениц совпадает с опорной прямой хитбокса, его центр остаётся
 * внутри брони. За прямоугольник выступают концы полок, купол и антенна. */
function localAxes(ctx: CanvasRenderingContext2D, tank: Readonly<Tank>) {
    const m = tank.currentTransformer;
    if (m && !tank.dy) ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.translate(
        Math.floor(tank.x) + tank.tankWidth / 2,
        Math.floor(tank.y - tank.tankHeight) + tank.tankHeight,
    );
}

// Тень следует реальной кромке под траками, в том числе в ложбинке
// между двумя точками опоры. При подскоке постепенно тает.
export function contactShadow(
    ctx: CanvasRenderingContext2D,
    tank: Readonly<Tank>,
    heights: readonly number[],
) {
    const m = tank.currentTransformer;
    const cx = tank.x + tank.tankWidth / 2;
    const x = m && !tank.dy ? m.a * cx + m.c * tank.y + m.e : cx;
    const y = m && !tank.dy ? m.b * cx + m.d * tank.y + m.f : tank.y;
    const r = tank.tankWidth * 0.58;
    const slope = m && !tank.dy && m.a !== 0 ? m.b / m.a : 0;
    ctx.save();
    ctx.fillStyle = '#070311';
    for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(heights.length, x + r); i += 2) {
        const surfaceY = tank.innerHeight - heights[i];
        const dy = Math.abs(surfaceY - y - (i - x) * slope);
        const a = (1 - Math.abs(i - x) / r) * (1 - Math.min(1, dy / (r * 1.4)));
        if (a <= 0) continue;
        ctx.globalAlpha = Math.sqrt(a) * 0.78;
        ctx.fillRect(i, surfaceY - 2, 2, 3 + 6 * a * tank.scale);
    }
    ctx.restore();
}

export function paintTank(
    ctx: CanvasRenderingContext2D,
    tank: Readonly<Tank>,
    art: TArt,
    recoil: number,
    hit: number,
    illumination: number,
) {
    const w = hullWidth(tank.tankWidth);
    const mini = tank.tankWidth <= 39;
    const sign = art.enemy ? -1 : 1;
    const x = art.enemy ? -0.205 : -0.415;
    const top = mini ? -0.508 : -0.505;
    const turretWidth = mini ? 0.69 : 0.64;
    const turretHeight = mini ? 0.304 : 0.28;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.save();
    localAxes(ctx, tank);
    ctx.scale(w, w);
    ctx.fillStyle = '#04030abd';
    ctx.fillRect(-0.404, -0.028, 0.808, 0.038);
    ctx.drawImage(mini ? art.smallHull : art.hull, -0.5, -0.294, 1, 0.304);
    ctx.restore();

    // Угол пушки задан в системе мира даже на крутом склоне.
    const length = WORLD_UNITS.gunpointWidth * tank.scale + muzzleExtension(tank.scale);
    ctx.save();
    ctx.translate(tank.gunpointX, tank.gunpointY);
    ctx.rotate(tank.gunpointAngle);
    if (art.enemy) ctx.scale(1, -1);
    ctx.translate(-recoil * tank.scale * 6, 0);
    const thickness = w * (mini ? 0.17 : 0.15);
    ctx.fillStyle = art.enemy ? '#290936' : '#1c2f04';
    ctx.fillRect(0, -thickness * 0.25, length * 0.55, thickness * 0.5);
    if (art.enemy) {
        ctx.scale(-1, 1);
        ctx.drawImage(art.barrel, -length, -thickness * 0.53, length * 0.81, thickness);
    } else {
        ctx.drawImage(art.barrel, length * 0.24, -thickness * 0.53, length * 0.76, thickness);
    }
    ctx.restore();

    ctx.save();
    localAxes(ctx, tank);
    ctx.scale(w, w);
    ctx.translate(-sign * 0.025 * recoil, (recoil + hit) * 0.026);
    ctx.rotate(hit * 0.115 * sign);
    ctx.save();
    ctx.translate(art.enemy ? 0.183 : -0.222, top + 0.06);
    ctx.rotate((hit * 0.49 + recoil * 0.35) * sign);
    ctx.drawImage(art.antenna, -0.045, -0.2, 0.09, 0.22);
    if (mini) {
        ctx.fillStyle = art.enemy ? '#f7baff' : '#f2ebff';
        ctx.fillRect(-0.018, -0.179, 0.035, 0.038);
    }
    ctx.restore();
    const left = x - (mini ? 0.024 : 0);
    ctx.drawImage(mini ? art.mini : art.turret, left, top, turretWidth, turretHeight);
    if (illumination > 0) {
        ctx.globalAlpha = illumination;
        ctx.drawImage(mini ? art.litMini : art.lit, left, top, turretWidth, turretHeight);
    }
    ctx.restore();
    ctx.restore();
}
