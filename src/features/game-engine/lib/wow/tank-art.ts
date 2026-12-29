import type { TSceneLight } from '../scene-light';
import { clearVisor, makeFaces, paintFace } from './tank-face';
import type { TankMotion } from './tank-motion';
import type { TTankSkin } from '@/entities/tank-skins';
import { ENGINE_COLORS } from '../engine-palette';
import { TANK_SHADOW_OFFSET_X_FRAC, TANK_SHADOW_RADIUS_X_FRAC } from '../tank-shadow';
import {
    WIND_FLAG_MIN_SCALE,
    WIND_FLAG_LENGTH,
    WIND_FLAG_PENNANT,
    WIND_FLAG_POLE_HEIGHT,
    WIND_FLAG_POLE_WIDTH,
    WIND_FLAG_THICKNESS,
} from '../wind-flag';
import {
    enamel,
    makeCupola,
    makeHub,
    makeSkirt,
    makeScars,
    playerArmor,
    terminatorArmor,
    type TArmor,
} from './armor';
import type { Tank } from '../tank';
import { WORLD_UNITS } from '../world-scale';
import { HERO_ATLAS } from './hero-atlas';
import { stamp, surface } from './pixel-art';
import type { TWorldArt } from './worlds/t-world-art';

// Части docs/images/pixel-tanks-hero.png отделены друг от друга и выровнены
// по горизонту. Силуэты асимметричны, из-за этого правый спрайт не зеркалим.
function piece(sheet: HTMLImageElement, enemy: boolean, colors: TArmor, rect: readonly number[]) {
    const [x, y, width, height] = rect;
    const ctx = surface(width, height);
    ctx.drawImage(sheet, x, y, width, height, 0, 0, width, height);
    // Поднимаем полутона стали при уменьшении в три-восемь раз.
    // Сохраняем чёрный контур и белки глаз.
    const pixels = ctx.getImageData(0, 0, width, height);
    enamel(pixels.data, enemy, colors);
    if (rect === HERO_ATLAS.playerTurret || rect === HERO_ATLAS.enemyTurret)
        clearVisor(pixels, enemy);
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
}

const MINI_PALETTE = { k: '#090611', w: '#ffffff', s: '#c4bee0', p: '#efe2ff' };
const STAR = ['   w   ', '  www  ', 'swwwwws', '  www  ', ' sw ws '];
const SKULL = [' pppp ', 'pppppp', 'pkppkp', 'pkppkp', ' pkkp ', ' p pp '];

// На экране 390 px одно только уменьшение превратило бы глаз в три точки.
// Накладываем крупную маску в своей сетке, пока не повернули корпус по склону.
function smallTurret(turret: HTMLCanvasElement, enemy: boolean, colors: TArmor) {
    const ctx = surface(27, 13);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(turret, 0, 0, 27, 13);
    if (enemy) {
        ctx.translate(27, 0);
        ctx.scale(-1, 1);
    }
    ctx.fillStyle = enemy ? '#ffc9fb' : colors.paint.w;
    ctx.fillRect(10, 1, 7, 1);
    ctx.fillRect(17, 2, 4, 1);
    stamp(ctx, MINI_PALETTE, enemy ? 4 : 5, 5, enemy ? SKULL : STAR);
    const out = surface(108, 52);
    out.imageSmoothingEnabled = false;
    out.drawImage(ctx.canvas, 0, 0, 108, 52);
    return out.canvas;
}

// Для маленького экрана подчёркиваем ступицы и верхнюю грань полки.
// На большой машине эти блики уже есть на исходном рисунке.
function smallHull(hull: HTMLCanvasElement, enemy: boolean, colors: TArmor) {
    const ctx = surface(42, 13);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(hull, 0, 0, 42, 13);
    ctx.fillStyle = colors.paint.h;
    ctx.fillRect(enemy ? 11 : 21, 1, 11, 1);
    ctx.fillStyle = colors.paint.w;
    ctx.fillRect(enemy ? 10 : 29, 1, 3, 1);
    for (let i = 0; i < (enemy ? 4 : 5); i++) {
        const x = enemy ? 15 + i * 7 : 5 + i * 6;
        ctx.fillStyle = '#ada2ac';
        ctx.fillRect(x - 1, 6, 2, 1);
        ctx.fillStyle = colors.paint.h;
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

function lightMask(sprite: HTMLCanvasElement, color: string, right: boolean) {
    const { width, height } = sprite;
    const ctx = surface(width, height);
    ctx.drawImage(sprite, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    const fade = ctx.createLinearGradient(right ? width : 0, 0, right ? 0 : width, height * 2);
    fade.addColorStop(0, color);
    fade.addColorStop(0.26, color + '88');
    fade.addColorStop(0.66, color + '00');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);
    return ctx.canvas;
}

function facets(turret: HTMLCanvasElement, hull: HTMLCanvasElement, color: string, right: boolean) {
    return { top: lightMask(turret, color, right), base: lightMask(hull, color, right) };
}

export function makeTankArt(
    sheet: HTMLImageElement,
    enemy: boolean,
    skin: TTankSkin,
    light?: TSceneLight,
    human = false,
    world?: TWorldArt,
) {
    const colors = enemy && !human ? terminatorArmor() : playerArmor(skin.palette);
    const costume = world?.costume(colors, skin, enemy, human);
    // У ракеты собственные корпус, глаз и портрет. Не растеризуем
    // спрятанные под ней башню, катки и маски бликов танка.
    if (costume && 'paint' in costume) return { enemy, costume, custom: true as const };
    const heavy = skin.geometry.id === 'heavy';
    const part = (rect: readonly number[]) => piece(sheet, enemy, colors, rect);
    const turret = part(enemy ? HERO_ATLAS.enemyTurret : HERO_ATLAS.playerTurret);
    const hull = part(enemy ? HERO_ATLAS.enemyHull : HERO_ATLAS.playerHull);
    const mini = smallTurret(turret, enemy, colors);
    const rim = light?.preset.id === 'day' ? '#e5ff83' : (light?.edgeColor ?? '#fff3ce');
    return {
        enemy,
        costume,
        custom: false as const,
        faces: makeFaces(enemy),
        scars: makeScars(enemy),
        sunX: light?.celestial.xFrac ?? 0.5,
        rimLeft: facets(turret, hull, rim, false),
        rimRight: facets(turret, hull, rim, true),
        fireLeft: facets(turret, hull, '#ff8220', false),
        fireRight: facets(turret, hull, '#ff8220', true),
        hull,
        smallHull: smallHull(hull, enemy, colors),
        lit: litArmor(turret),
        litMini: litArmor(mini),
        turret,
        mini,
        barrel: part(enemy ? HERO_ATLAS.enemyBarrel : HERO_ATLAS.playerBarrel),
        antenna: part(enemy ? HERO_ATLAS.enemyAntenna : HERO_ATLAS.playerAntenna),
        hub: makeHub(colors),
        paint: colors.paint,
        skirt: heavy ? makeSkirt(colors, hull) : null,
        cupola: heavy ? makeCupola(colors, hull) : null,
    };
}

export type TTankArt = ReturnType<typeof makeTankArt>;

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
    if (tank.shadow) {
        const center = x + tank.shadow.direction.dx * tank.tankWidth * TANK_SHADOW_OFFSET_X_FRAC;
        const radius = tank.tankWidth * TANK_SHADOW_RADIUS_X_FRAC;
        ctx.fillStyle = tank.shadow.color;
        const end = Math.min(heights.length, center + radius);
        for (let i = Math.max(0, Math.ceil(center - radius)); i < end; i++) {
            const surfaceY = tank.innerHeight - heights[i];
            const reach = 1 - ((i - center) / radius) ** 2;
            const gap = Math.abs(surfaceY - y - (i - x) * slope);
            ctx.globalAlpha = Math.max(0, 1 - gap / (r * 1.4));
            ctx.fillRect(i, surfaceY - 1, 1, Math.ceil(Math.sqrt(reach) * 9 * tank.scale));
        }
    }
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

// Координаты центров ступиц на двух шасси атласа. Угол уже посчитан
// движком от пройденного пути с учётом пользовательского режима движения.
const LEFT_HUBS = [35, 74, 114, 154, 193];
const RIGHT_HUBS = [88, 132, 172, 213];

function tread(ctx: CanvasRenderingContext2D, angle: number, enemy: boolean) {
    const offset = (((angle * 0.043) % 0.065) + 0.065) % 0.065;
    ctx.fillStyle = '#aa91ae79';
    const first = enemy ? -0.21 : -0.402;
    const last = enemy ? 0.405 : 0.23;
    for (let x = first + offset; x < last; x += 0.065) {
        ctx.fillRect(x, -0.025, 0.038, 0.014);
    }
}

function hubs(
    ctx: CanvasRenderingContext2D,
    art: Extract<TTankArt, { custom: false }>,
    angle: number,
) {
    const positions = art.enemy ? RIGHT_HUBS : LEFT_HUBS;
    const d = art.enemy ? 0.116 : 0.1;
    for (const x of positions) {
        ctx.save();
        ctx.translate(x / art.hull.width - 0.5, art.enemy ? -0.091 : -0.106);
        ctx.rotate(angle);
        ctx.drawImage(art.hub, -d / 2, -d / 2, d, d);
        ctx.restore();
    }
}

const MAST_X = -0.222;
const MAST_Y = -0.448;
const PENNANT_SCALE = 1.15;

function poleHeight(w: number, scale: number) {
    return (WIND_FLAG_POLE_HEIGHT + 3) * scale + w * 0.12;
}

/** На коротком стволе подпись «угол · сила» может попасть под флаг.
 * При пересечении по горизонтали поднимаем её над концом мачты. */
export function barrelReadoutY(tank: Readonly<Tank>, x: number, y: number, halfWidth: number) {
    const labelY = Math.min(y - 9, tank.gunpointY - 15);
    if (tank.windFlagRotationRad === null) return labelY;
    const w = hullWidth(tank.tankWidth);
    const scale = Math.max(WIND_FLAG_MIN_SCALE, tank.scale);
    const baseX = Math.floor(tank.x) + tank.tankWidth / 2 + MAST_X * w;
    const baseY = Math.floor(tank.y - tank.tankHeight) + tank.tankHeight + MAST_Y * w;
    const m = tank.currentTransformer;
    const poleX = m && !tank.dy ? m.a * baseX + m.c * baseY + m.e : baseX;
    const dx = (x - poleX) * tank.windFlagSide;
    if (dx < -halfWidth - 3 || dx > halfWidth + scale * (WIND_FLAG_LENGTH * PENNANT_SCALE + 4))
        return labelY;
    const poleY = m && !tank.dy ? m.b * baseX + m.d * baseY + m.f : baseY;
    return Math.min(labelY, poleY - poleHeight(w, scale) - 5);
}

/** Полотнище висит в мировых осях даже на склоне. Направление и угол
 * берутся с танка, поэтому флаг и ячейка ветра меняются в один ход. */
export function paintPennant(
    ctx: CanvasRenderingContext2D,
    tank: Readonly<Tank>,
    w: number,
    flutter = 0,
) {
    const angle = tank.windFlagRotationRad;
    if (angle === null) return;
    const scale = Math.max(WIND_FLAG_MIN_SCALE, tank.scale);
    const height = poleHeight(w, scale) / scale;
    const m = tank.currentTransformer;
    ctx.save();
    if (m && !tank.dy) ctx.rotate(-Math.atan2(m.b, m.a));
    ctx.scale(scale / w, scale / w);
    ctx.translate(0, -height);
    ctx.save();
    // Переносим точку подвеса на нижний угол полотнища. При слабом
    // ветре вымпел опускается вдоль мачты, не пересекая её.
    ctx.translate(
        tank.windFlagSide,
        Math.abs(Math.cos(angle)) * WIND_FLAG_THICKNESS * PENNANT_SCALE,
    );
    ctx.rotate(angle + flutter);
    ctx.scale(PENNANT_SCALE, -tank.windFlagSide * PENNANT_SCALE);
    ctx.beginPath();
    for (let i = 0; i < WIND_FLAG_PENNANT.length; i++) {
        const { x, y } = WIND_FLAG_PENNANT[i];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = ENGINE_COLORS.warning;
    ctx.fill();
    ctx.strokeStyle = ENGINE_COLORS.warningInk;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = '#fff491';
    ctx.fillRect(1, 5, 5, 1.4);
    ctx.fillStyle = '#eb5806';
    ctx.fillRect(1, 1, 5, 1.5);
    ctx.restore();
    ctx.fillStyle = '#100a1b';
    ctx.fillRect(-2, -2, 4, height + 2);
    ctx.fillStyle = '#aba7ab';
    ctx.fillRect(-1, 0, WIND_FLAG_POLE_WIDTH, height);
    ctx.fillStyle = '#fff7b2';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

export function paintTank(
    ctx: CanvasRenderingContext2D,
    tank: Readonly<Tank>,
    art: TTankArt,
    motion: Readonly<TankMotion>,
) {
    if (art.custom) return art.costume.paint(ctx, tank, motion);
    const { recoil, hit, illumination, sleeve, wind, flareX, wear } = motion;
    const w = hullWidth(tank.tankWidth);
    const mini = tank.tankWidth <= 39;
    const sign = art.enemy ? -1 : 1;
    const heavy = !!art.cupola;
    const sway = wind?.sway(tank.gunpointX) ?? 0;
    const beat = wind?.pulse ?? 0;
    const elapsed = wind?.seconds ?? 0;
    const sun = art.sunX * tank.innerWidth > tank.gunpointX ? art.rimRight : art.rimLeft;
    const fire = flareX > tank.gunpointX ? art.fireRight : art.fireLeft;
    const spring = hit * 0.1 + recoil * 0.11 + 0.037 * beat;
    const x = art.enemy ? -0.205 : -0.415;
    const top = mini ? -0.508 : -0.505;
    const turretWidth = mini ? 0.69 : 0.64;
    const turretHeight = mini ? 0.304 : 0.28;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = mini ? 'low' : 'medium';
    if (motion.lift) ctx.translate(0, -w * motion.lift);
    ctx.save();
    localAxes(ctx, tank);
    ctx.scale(w, w);
    ctx.scale(1, 1 - spring);
    ctx.fillStyle = '#04030abd';
    ctx.fillRect(-0.404, -0.028, 0.808, 0.038);
    ctx.drawImage(mini ? art.smallHull : art.hull, -0.5, -0.294, 1, 0.304);
    hubs(ctx, art, tank.wheelRotation);
    tread(ctx, tank.wheelRotation, art.enemy);
    if (art.skirt) ctx.drawImage(art.skirt, -0.498, -0.322, 0.996, 0.175);
    ctx.globalAlpha = 0.18 + 0.14 * beat;
    ctx.drawImage(sun.base, -0.5, -0.294, 1, 0.304);
    if (illumination > 0) {
        ctx.globalAlpha = illumination * 0.85;
        ctx.drawImage(fire.base, -0.5, -0.294, 1, 0.304);
    }
    if (wear) {
        ctx.globalAlpha = 1;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(art.scars, 0, 21 * (wear - 1), 68, 21, -0.5, -0.291, 1, 0.3);
    }
    ctx.restore();

    if (motion.wrecked) {
        // Ствол и мачта улетают вместе с башней. Ось отрыва совпадает
        // с её реальным центром вращения, в том числе на склоне.
        ctx.translate(tank.gunpointX + motion.turretX, tank.gunpointY + motion.turretY);
        ctx.rotate(motion.spin);
        ctx.translate(-tank.gunpointX, -tank.gunpointY);
    }
    // Угол пушки задан в системе мира даже на крутом склоне.
    const length = WORLD_UNITS.gunpointWidth * tank.scale + muzzleExtension(tank.scale);
    ctx.save();
    ctx.translate(tank.gunpointX, tank.gunpointY);
    ctx.rotate(tank.gunpointAngle - motion.salute);
    if (art.enemy) ctx.scale(1, -1);
    ctx.translate(-recoil * tank.scale * 6, 0);
    const thickness = w * (heavy ? 0.2 : mini ? 0.17 : 0.15);
    ctx.fillStyle = art.paint.d;
    ctx.fillRect(0, -thickness * 0.25, length * 0.55, thickness * 0.5);
    if (art.enemy) {
        ctx.scale(-1, 1);
        ctx.drawImage(art.barrel, -length, -thickness * 0.53, length * 0.81, thickness);
    } else {
        ctx.drawImage(art.barrel, length * 0.24, -thickness * 0.53, length * 0.76, thickness);
    }
    if (heavy) {
        // Широкая муфта на тяжёлом стволе. Срез и начало пули те же.
        const ring = art.enemy ? -0.82 : 0.75;
        ctx.fillStyle = art.paint.k;
        ctx.fillRect(length * ring, -thickness * 0.52, length * 0.09, thickness * 0.94);
        ctx.fillStyle = art.paint.h;
        ctx.fillRect(length * (ring + 0.02), -thickness * 0.44, length * 0.045, thickness * 0.38);
    }
    if (sleeve) {
        const h = Math.max(7, thickness * (sleeve.height > 5 ? 1.12 : 0.84));
        const sw = (h * sleeve.width) / sleeve.height;
        if (art.enemy) ctx.scale(-1, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sleeve, length - sw, -h * 0.53, sw, h);
    }
    ctx.restore();

    ctx.save();
    localAxes(ctx, tank);
    ctx.scale(w, w);
    ctx.translate(-sign * 0.025 * recoil, spring * 0.4);
    ctx.rotate(hit * 0.115 * sign);
    ctx.save();
    ctx.translate(art.enemy ? 0.183 : MAST_X, MAST_Y);
    if (tank.windFlagRotationRad !== null) {
        // Перед коронацией мачта складывается. У подбитой машины
        // освободившееся гнездо пригодится для флажка реванша.
        const mast = Math.min(1, Math.max(0, 1 - (motion.finale - 580) / 190));
        if (mast) {
            ctx.scale(1, mast);
            paintPennant(ctx, tank, w, sway * 0.17 * Math.sin(elapsed * 9));
        }
    } else {
        ctx.rotate((hit * 0.49 + recoil * 0.35) * sign + sway * 0.32 + beat * 0.065);
        ctx.drawImage(art.antenna, -0.045, -0.2, 0.09, 0.22);
        if (mini) {
            ctx.fillStyle = '#f7baff';
            ctx.fillRect(-0.018, -0.179, 0.035, 0.038);
        }
    }
    ctx.restore();
    const left = x - (mini ? 0.024 : 0) + (heavy ? 0.075 * sign : 0);
    ctx.drawImage(mini ? art.mini : art.turret, left, top, turretWidth, turretHeight);
    if (art.cupola) ctx.drawImage(art.cupola, -0.222, top - 0.067, 0.444, 0.106);
    ctx.globalAlpha = 0.16 + 0.18 * beat;
    ctx.drawImage(sun.top, left, top, turretWidth, turretHeight);
    if (illumination > 0) {
        ctx.globalAlpha = illumination;
        ctx.drawImage(fire.top, left, top, turretWidth, turretHeight);
        ctx.globalAlpha = illumination * 0.65;
        ctx.drawImage(mini ? art.litMini : art.lit, left, top, turretWidth, turretHeight);
    }
    ctx.globalAlpha = 1;
    paintFace(ctx, art.faces, motion.face, art.enemy, mini, left, top, turretWidth, turretHeight);
    if (art.costume?.trim)
        ctx.drawImage(
            art.costume.trim,
            left,
            top - turretHeight * 0.305,
            turretWidth,
            turretHeight * 0.95,
        );
    ctx.restore();
    ctx.restore();
}

/** Крупный план для рации. Берём ту же раскрашенную башню, включая
 * командирский люк выбранного корпуса, и ту же маску века. */
export function paintPortrait(
    ctx: CanvasRenderingContext2D,
    art: TTankArt,
    face: TankMotion['face'],
) {
    ctx.save();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.scale(ctx.canvas.width / 168, ctx.canvas.height / 108);
    if (art.custom) {
        art.costume.portrait(ctx, face);
        ctx.restore();
        return;
    }
    ctx.translate(82, 64);
    ctx.rotate(face === 'joy' ? 0.13 : face === 'hurt' ? -0.13 : -0.05);
    ctx.imageSmoothingEnabled = true;
    const sign = art.enemy ? 1 : -1;
    const left = art.enemy ? -79 : -95;
    ctx.drawImage(art.antenna, 26 * sign - 11, -63, 23, 42);
    ctx.drawImage(art.hull, -124, 32, 247, 76);
    ctx.drawImage(art.turret, left, -40, 174, 80);
    if (art.cupola) ctx.drawImage(art.cupola, -56, -52, 112, 23);
    ctx.drawImage(art.barrel, art.enemy ? -113 : 58, -8, 64, 34);
    paintFace(ctx, art.faces, face, art.enemy, true, left, -40, 174, 80);
    if (art.costume?.trim) ctx.drawImage(art.costume.trim, left, -64, 174, 76);
    ctx.restore();
}
