import { MAX_HP } from '@/shared/config';
import {
    EWeaponKind,
    type TBattleRules,
    type TSide,
    type TWeapon,
    WEAPON_LABELS,
} from '@/shared/model';
import type { Bullet } from './bullet';
import type { Tank } from './tank';
import type { Ground } from './ground';
import type { TBattleField } from './battle-shot';
import { WEAPON_SPECS } from './weapon-specs';
import { shotDamage, stockArsenal, WEAPON_RULES } from './weapon-rules';
import { chooseBotMove, chooseBotShot } from './bot-strategy';
import type { TTanksWeapons } from './game-play';

// Узкий проход бура уходит на глубину двух радиусов. Спека старой
// записи остаётся прежней, чтобы сохранить рельеф после взрыва.
const BORING = {
    ...WEAPON_SPECS[EWeaponKind.Digger],
    craterRadiusFactor: 1.16,
    craterYOffsetFactor: 2.2,
};
export function battleWeaponSpec(kind: EWeaponKind) {
    return WEAPON_RULES[kind].parts.body === 'drill' ? BORING : WEAPON_SPECS[kind];
}

export type TShotResult = Readonly<{
    side: TSide;
    weapon: EWeaponKind;
    shot: number;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    dealt: number;
    self: number;
    direct: boolean;
    bounces: number;
    last: boolean;
    long: boolean;
    hp: Readonly<Record<TSide, number>>;
    offset: number;
}>;

export function dealBattleWeapons(rules: TBattleRules): TTanksWeapons {
    const slots = stockArsenal(rules);
    const deal = (side: number) =>
        slots.map((kind, slot) => ({
            kind,
            id: slot * 2 + side,
            name: WEAPON_LABELS[kind],
        }));
    return { leftTankWeapons: deal(0), rightTankWeapons: deal(1) };
}

export function battleField(
    shooter: Tank,
    target: Tank,
    ground: Ground,
    wind: number,
): TBattleField {
    return {
        shooter: shooter.pose!,
        target: target.pose!,
        gunX: shooter.gunpointX,
        gunY: shooter.gunpointY,
        heights: ground.heights,
        width: shooter.innerWidth,
        height: shooter.innerHeight,
        scale: shooter.scale,
        wind,
    };
}

/** Состояние новых правил отдельно от старого счёта по силе выстрела.
 * Единственная точка списания HP — первая детонация боеприпаса. */
export class BattleRound {
    private moves = 0;
    private maneuvered = false;
    private shots = 0;
    private botShots = 0;
    private hp: Record<TSide, number> = { player: MAX_HP, enemy: MAX_HP };
    private readonly slots: (EWeaponKind | null)[];

    constructor(
        readonly rules: TBattleRules,
        private readonly seed: string | number,
    ) {
        this.slots = stockArsenal(rules);
    }

    get over() {
        return !this.hp.player || !this.hp.enemy;
    }

    plan(bot: Tank, player: Tank, ground: Ground, wind: number): TWeapon | null {
        const context = {
            seed: this.seed + '::1',
            field: battleField(bot, player, ground, wind),
            level: this.rules.botLevel,
            hp: this.hp.enemy,
            targetHp: this.hp.player,
            slots: this.slots,
            round: this.botShots,
        };
        if (!this.maneuvered) {
            const delta = chooseBotMove(context, this.moves);
            if (delta) {
                this.maneuvered = true;
                this.moves++;
                bot.dx = delta;
                return null;
            }
        }
        const shot = chooseBotShot(context);
        if (!shot) return null;
        const weapon = bot.weapons.find((entry) => entry.id === shot.slot * 2 + 1);
        if (!weapon) return null;
        this.slots[shot.slot] = null;
        this.maneuvered = false;
        this.botShots++;
        bot.gunpointAngle = shot.angle;
        bot.power = shot.power;
        return weapon;
    }

    resolve(bullet: Bullet, shooter: Tank, side: TSide): TShotResult {
        const { targetTank: target, spec, x, y, hittedTank } = bullet;
        const rule = this.rules.weapons[spec.kind];
        const other = side === 'player' ? 'enemy' : 'player';
        const damage = (tank: Tank) =>
            shotDamage(rule, x, y, shooter.scale, tank.pose!, tank === hittedTank);
        const dealt = Math.min(this.hp[other], damage(target));
        const self = Math.min(this.hp[side], damage(shooter));
        this.hp = {
            player: this.hp.player - (side === 'player' ? self : dealt),
            enemy: this.hp.enemy - (side === 'enemy' ? self : dealt),
        };
        const sign = target.pose!.x >= shooter.pose!.x ? 1 : -1;
        const offset = Math.round(((x - target.pose!.x) * sign) / shooter.scale);
        return {
            side,
            weapon: spec.kind,
            shot: ++this.shots,
            x,
            y,
            targetX: target.pose!.x,
            targetY: target.pose!.y,
            dealt,
            self,
            direct: hittedTank === target,
            bounces: bullet.bounces,
            last: shooter.weapons.length === 0,
            long: Math.abs(x - shooter.pose!.x) > shooter.innerWidth * 0.61,
            hp: this.hp,
            offset,
        };
    }
}
