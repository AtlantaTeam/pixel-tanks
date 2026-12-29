import { MAX_HP } from '@/shared/config';
import type { TShotResult } from '../battle-round';
import type { Tank } from '../tank';
import { lookout, type TExpression } from './tank-face';
import type { WindLayer } from './wind-layer';

/** Поза рисунка. Бой, меню и финал заполняют её перед paintTank.
 * Все смещения декоративные, в ширинах нарисованного корпуса. */
export class TankMotion {
    face: TExpression = 'watch';
    wear = 0;
    critical = false;
    recoil = 0;
    hit = 0;
    flareX = 0;
    illumination = 0;
    sleeve?: HTMLCanvasElement;
    finale = -1;
    wrecked = false;
    lift = 0;
    salute = 0;
    turretX = 0;
    turretY = 0;
    spin = 0;
    thrust = 0;
    seconds = 0;
    private lastX?: number;
    private movedAt = -Infinity;
    private woundedAt = -Infinity;
    private scoredAt = -Infinity;
    private aimingUntil = -Infinity;
    private teasingUntil = -Infinity;
    private angle?: number;
    private power?: number;

    constructor(readonly wind?: WindLayer) {}

    react(result: TShotResult, enemy: boolean, now: number) {
        const side = enemy ? 'enemy' : 'player';
        const hp = result.hp[side];
        const fired = side === result.side;
        if (fired ? result.self : result.dealt) {
            this.woundedAt = now;
            this.critical = hp <= MAX_HP * 0.3;
            this.wear = this.critical ? 3 : Math.min(2, this.wear + 1);
        }
        if (fired && result.dealt) this.scoredAt = now;
        if (enemy && !fired && result.self && !result.dealt) this.teasingUntil = now + 1420;
    }

    observe(tank: Readonly<Tank>, enemy: boolean, now: number, aiming: boolean, reduced: boolean) {
        this.seconds = this.wind?.seconds ?? 0;
        if (this.lastX !== undefined && this.lastX !== tank.x) this.movedAt = now;
        this.lastX = tank.x;
        this.thrust = reduced ? 0 : Math.max(0, 1 - (now - this.movedAt) / 410);
        const adjusted =
            this.angle !== undefined &&
            (tank.gunpointAngle !== this.angle || tank.power !== this.power);
        this.angle = tank.gunpointAngle;
        this.power = tank.power;
        if (tank.isActive && (adjusted || aiming)) this.aimingUntil = now + 730;
        const age = now - this.woundedAt;
        if (age < 950) this.face = 'hurt';
        else if (now - this.scoredAt < 1480) this.face = 'joy';
        else if (now < this.teasingUntil) this.face = 'glance';
        else if (tank.isActive && (aiming || (!reduced && now < this.aimingUntil)))
            this.face = 'aim';
        else if (this.critical || age < 1560) this.face = 'alarm';
        else this.face = lookout(this.wind?.seconds ?? 0, enemy, reduced);
    }
}
