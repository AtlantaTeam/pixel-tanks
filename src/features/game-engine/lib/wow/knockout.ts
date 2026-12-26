import type { TShotResult } from '../battle-round';
import type { GamePlay } from '../game-play';
import type { Tank } from '../tank';
import type { TArenaZone } from '../arena-insets';
import type { ArenaView } from './arena-view';
import { hullWidth } from './tank-art';
import type { TankMotion } from './tank-motion';

const FREEZE = 106;
const FLIGHT = 1280;
export const KNOCKOUT_MS = 2650;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const arc = (x: number) => 4 * x * (1 - x);

type TLoop = Pick<GamePlay, 'paused' | 'rafTimerId'> & {
    callbacks: Pick<GamePlay['callbacks'], 'onKnockout'>;
};

/** Добивание в часах сцены. Ни одной записи в модель боя. В начале
 * короткий стоп-кадр, затем огонь и искры идут в треть скорости.
 * Время привязано к первому очагу, а не к последнему кадру симуляции. */
export class Knockout {
    private start = Infinity;
    private result?: TShotResult;

    constructor(private readonly reduced: boolean) {}

    begin(result: TShotResult, now: number) {
        if (this.result || (result.hp.enemy > 0 && result.hp.player > 0)) return;
        this.result = result;
        this.start = now;
    }

    get active() {
        return !!this.result;
    }

    // Время только для рисунка взрыва. Отсчёт последующих очагов
    // ведётся от их собственного начала в тех же замедленных часах.
    clock(now: number) {
        if (this.reduced || now < this.start) return now;
        const age = Math.max(0, now - this.start - FREEZE);
        return this.start + age - Math.min(900, age) * 0.67;
    }

    /** Вызвать после stop() вместо немедленного открытия итога. Продлеваем
     * только показ сцены. Отменой кадра при размонтировании по-прежнему
     * владеет GamePlay.destroy, пауза не съедает остаток анимации. */
    extend(loop: TLoop, now: number, draw: (at: number) => void): boolean {
        if (!this.result || this.reduced || now - this.start >= KNOCKOUT_MS) return false;
        let previous = performance.now();
        const tick = (ts: number) => {
            const dt = Math.min(100, Math.max(0, ts - previous));
            previous = ts;
            if (!loop.paused) {
                now += dt;
                draw(now);
                if (now - this.start >= KNOCKOUT_MS) {
                    loop.rafTimerId = undefined;
                    loop.callbacks.onKnockout?.();
                    return;
                }
            }
            loop.rafTimerId = requestAnimationFrame(tick);
        };
        loop.rafTimerId = requestAnimationFrame(tick);
        return true;
    }

    /** Крупный план удара, затем общий план с победителем. Сдвиг камеры
     * происходит после списания HP, когда нового ввода уже не будет. */
    focus(view: ArenaView, player: Tank, enemy: Tank, zone: TArenaZone, now: number) {
        const result = this.result;
        if (!result || this.reduced || zone.height < 270) return;
        const age = now - this.start;
        const close = clamp(age / 365);
        const back = clamp((age - 800) / 870);
        const approach = close * close * (3 - 2 * close);
        const pan = back * back * (3 - 2 * back);
        const target = result.hp.enemy ? player : enemy;
        const { innerWidth: width, innerHeight: height } = player;
        const w = hullWidth(player.tankWidth);
        const middleX = (player.gunpointX + enemy.gunpointX) / 2;
        const middleY = (player.y + enemy.y) / 2;
        const spanX = Math.abs(player.gunpointX - enemy.gunpointX) + 2.3 * w;
        const spanY = Math.abs(player.y - enemy.y) + 2.5 * w;
        const both = Math.max(1, Math.min(1.6, width / spanX, zone.height / spanY));
        const zoom = Math.max(both, Math.min(width < 760 ? 2.45 : 1.94, zone.height / (w * 3.1)));
        const z = view.scale + (zoom + (both - zoom) * pan - view.scale) * approach;
        const aimX = target.gunpointX + (result.x - target.gunpointX) * 0.34;
        const hitX = (target === player ? 0.38 : 0.62) * width - aimX * z;
        const hitY = zone.top + zone.height * 0.735 - target.y * z;
        const revealX = width * 0.5 - middleX * z;
        const revealY = Math.min(
            zone.top + zone.height * 0.68 - middleY * z,
            zone.top + zone.height - (Math.max(player.y, enemy.y) + w * 0.37) * z,
        );
        const x = hitX + (revealX - hitX) * pan;
        const y = hitY + (revealY - hitY) * pan;
        view.x = Math.round(
            Math.max(width * (1 - z), Math.min(0, view.x + (x - view.x) * approach)),
        );
        view.y = Math.round(
            Math.max(height * (1 - z), Math.min(0, view.y + (y - view.y) * approach)),
        );
        view.scale = z;
    }

    pose(
        actor: TankMotion,
        tank: Readonly<Tank>,
        enemy: boolean,
        now: number,
        zone: TArenaZone,
        view: ArenaView,
        heights: readonly number[],
    ) {
        const result = this.result;
        if (!result) return;
        const age = now - this.start;
        const dead = (enemy ? result.hp.enemy : result.hp.player) <= 0;
        actor.wrecked = dead;
        actor.face = dead ? 'dazed' : 'joy';
        if (this.reduced) return;
        actor.finale = age;
        const sign = enemy ? -1 : 1;
        if (!dead) {
            // Победитель поднимает ствол и два раза подпрыгивает на подвеске.
            const up = clamp((age - 730) / 420);
            const first = arc(clamp((age - 1060) / 420));
            const second = arc(clamp((age - 1480) / 300));
            actor.lift = 0.32 * first + 0.145 * second;
            const delta = tank.gunpointAngle - (enemy ? Math.PI + 0.63 : -0.63);
            actor.salute =
                (1 - (1 - up) ** 3) * Math.atan2(Math.sin(delta), Math.cos(delta)) +
                sign * 0.17 * first;
            actor.face = age < 480 ? 'watch' : 'joy';
            return;
        }

        const width = hullWidth(tank.tankWidth);
        const t = clamp((age - FREEZE) / FLIGHT);
        const bounce = arc(clamp((age - FREEZE - FLIGHT) / 345));
        const bob = arc(clamp((age - FREEZE - FLIGHT - 345) / 175));
        const room = (view.projectY(tank.gunpointY) - zone.top) / view.scale;
        const height = Math.min(width * 2.25, Math.max(width * 0.35, room - width * 0.78));
        const drop = enemy ? Math.min(width * 1.16, tank.gunpointX * 0.5) : 0;
        const column = Math.max(0, Math.min(heights.length - 1, Math.round(tank.gunpointX - drop)));
        const floor = tank.innerHeight - heights[column] - tank.gunpointY - width * 0.16;
        // Башня Терминатора падает на соседний склон. У проигравшего
        // командира она дважды отскакивает от своего же шасси, как шляпа.
        actor.turretX = enemy ? -drop * t : width * 0.25 * arc(t);
        actor.turretY =
            (enemy ? floor : 0) * t - height * arc(t) - width * (0.39 * bounce + 0.08 * bob);
        actor.spin = sign * (t * (Math.PI * 2 + (enemy ? 0.6 : -0.18)) + 0.4 * bounce - 0.14 * bob);
        actor.face = age < 270 ? 'hurt' : !enemy && age > 1950 ? 'watch' : 'dazed';
    }
}
