import type { TArenaZone } from '../arena-insets';
import type { TShotResult } from '../battle-round';
import type { Tank } from '../tank';
import type { ShotEffects } from './shot-effects';
import { WEAPON_SPECS } from '../weapon-specs';
import { WORLD_UNITS } from '../world-scale';
import type { ArenaView } from './arena-view';
import { paintPortrait, type TTankArt } from './tank-art';
import type { TExpression } from './tank-face';

/** Размер рамки известен до печати первой буквы. При выборе места учитываются
 * проекция обеих машин, флаг и все очаги выстрела, включая боковые у кассеты.
 * Если весь узкий экран занят, ждём, пока погаснет огонь. */
export class BattleRadio {
    private message?: TShotResult;
    private time = -Infinity;
    private shell?: HTMLElement;
    private screen?: CanvasRenderingContext2D;
    private face?: TExpression;
    private player?: Readonly<Tank>;
    private x = 0;
    private y = 0;
    private width = 0;
    private height = 0;

    constructor(
        private readonly view: ArenaView,
        private readonly art: TTankArt,
        private readonly shots: ShotEffects,
    ) {}

    receive(result: TShotResult, now: number) {
        this.shell?.removeAttribute('data-on-air');
        this.message =
            result.dealt || (result.side === 'player' && result.self) ? result : undefined;
        this.time = now;
        this.face = undefined;
        this.shell = undefined;
        this.screen = undefined;
    }

    update(
        canvas: HTMLCanvasElement,
        tank: Readonly<Tank>,
        enemy: boolean,
        zone: TArenaZone,
        now: number,
        face: TExpression,
    ) {
        const { message, view } = this;
        if (!message || now - this.time > 3400) return;
        if (!enemy) {
            this.player = tank;
            return;
        }
        const player = this.player;
        if (!player) return;
        if (!this.shell?.isConnected) {
            const shell = canvas.parentElement?.querySelector<HTMLElement>('.battle-reply');
            if (!shell) return;
            this.shell = shell;
            this.screen = shell.querySelector('canvas')?.getContext('2d') ?? undefined;
        }
        const shell = this.shell;
        if (this.screen && face !== this.face) {
            paintPortrait(this.screen, this.art, face);
            this.face = face;
        }

        const width = tank.innerWidth;
        const compact = width < 760 || zone.height < 270;
        const w = Math.min(width - 24, compact ? 292 : 340);
        const h = compact ? 66 : 78;
        const top = zone.top + (compact ? 49 : 62);
        const bottom = zone.top + zone.height - h - 9;
        const right = Math.min(width - w - 12, width * 0.5 + 692 - w);
        const center = (width - w) / 2;
        const low = zone.height < 340;

        // Сохраняем удачное место до конца реплики. Никаких измерений DOM
        // во время печати или покачивания танка.
        let x = this.x;
        let y = this.y;
        const previous =
            this.width === width &&
            this.height === h &&
            x > 0 &&
            x + w < width &&
            y >= top &&
            y <= bottom;
        for (let i = previous ? -1 : 0; i < 6; i++) {
            if (i !== -1) {
                x = i < 2 ? (compact ? center : right) : i < 4 ? 12 : compact ? right : center;
                y = i % 2 === (compact && !low ? 0 : 1) ? top : bottom;
            }
            if (y < zone.top || y + h > zone.top + zone.height || (low && y < top)) continue;
            if (coversTank(view, player, x, y, w, h) || coversTank(view, tank, x, y, w, h))
                continue;
            if (
                now - this.shots.lastFlash < 850 &&
                coversBlast(view, message, tank.scale, x, y, w, h)
            )
                continue;
            if (
                this.width !== width ||
                this.height !== h ||
                this.x !== x ||
                this.y !== y ||
                !shell.hasAttribute('data-on-air')
            ) {
                this.width = width;
                this.height = h;
                this.x = x;
                this.y = y;
                shell.style.setProperty('--radio-x', Math.round(x) + 'px');
                shell.style.setProperty('--radio-y', Math.round(y) + 'px');
                shell.style.width = w + 'px';
                shell.style.height = h + 'px';
                shell.setAttribute('data-on-air', compact ? 'compact' : 'full');
            }
            return;
        }
        shell.removeAttribute('data-on-air');
    }
}

function coversTank(
    view: ArenaView,
    tank: Readonly<Tank>,
    x: number,
    y: number,
    w: number,
    h: number,
) {
    const cx = view.projectX(tank.gunpointX);
    const cy = view.projectY(tank.gunpointY);
    const r = view.scale * tank.tankWidth;
    return x < cx + r && x + w > cx - r && y < cy + r * 0.8 && y + h > cy - r * 1.35;
}

function coversBlast(
    view: ArenaView,
    message: TShotResult,
    scale: number,
    x: number,
    y: number,
    w: number,
    h: number,
) {
    const spec = WEAPON_SPECS[message.weapon];
    const radius = Math.max(30, WORLD_UNITS.explosionMaxRadius * scale);
    const cy = view.projectY(message.y);
    for (const focus of spec.foci) {
        const cx = view.projectX(
            message.x + focus.dxFactor * WORLD_UNITS.explosionMaxRadius * scale,
        );
        const r = radius * focus.radiusFactor * view.scale;
        if (x < cx + 1.6 * r && x + w > cx - 1.6 * r && y < cy + 1.2 * r && y + h > cy - 2.7 * r)
            return true;
    }
    return false;
}
