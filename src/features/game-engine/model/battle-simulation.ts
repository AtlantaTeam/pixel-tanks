import type { TReplayInsets, TReplayMoveV6, TReplayV6 } from '@/entities/replays';
import { MOVE_BUDGET, POWER_MAX, POWER_MIN } from '@/shared/config';
import { createSeededRandom } from '@/shared/lib/random';
import {
    otherPilot,
    type TBattleRules,
    type TBotLevel,
    type TPilot,
    type TSide,
    type TVersus,
    type TWeapon,
    type TWorld,
} from '@/shared/model';
import { battleSqrt } from '../lib/battle-math';
import { battleRecord } from '../lib/battle-record';
import { BattleRound, battleField, battleWeaponSpec, type TShotResult } from '../lib/battle-round';
import { emptyLanding, traceShot, launchDirection } from '../lib/battle-shot';
import { computeBattleStats, computeLeaderboardPoints } from '../lib/battle-stats';
import { Bullet } from '../lib/bullet';
import { Ground } from '../lib/ground';
import { pickPrecipPreset } from '../lib/precipitation';
import { Tank } from '../lib/tank';
import {
    applyWindModifier,
    STORM_WIND_SHIFT_AFTER_SHOTS,
    stormShiftedWind,
    weatherModifierFor,
} from '../lib/weather-modifiers';
import { generateWind } from '../lib/wind';
import { computeWorldScale } from '../lib/world-scale';
import { BattleEvents, deriveOutcome } from './battle-events';
import {
    battleRules,
    BATTLE_STEP_MS,
    dealBattleWeapons,
    MOVE_DISTANCE,
    weaponSlot,
} from './battle-rules';

type TDriver = 'local' | 'remote' | 'replay';
type TController = { driver: TDriver | 'bot'; pilot?: TPilot };
export type TBattleConfig = {
    seed: string | number;
    width: number;
    height: number;
    insets: TReplayInsets;
    botLevel: TBotLevel;
    world?: TWorld;
    /** Источник ввода пилотов не меняет ни правила, ни запись. */
    controllers?: readonly [TDriver, TDriver];
} & ({ mode: 'standard' | 'daily' } | TVersus);

/** Кто подаёт команду, решается отдельно от обработки выстрела. В дуэли
 * пилоты закреплены за сторонами, у экипажа чередуются за общими рычагами. */
function controllersFor(config: TBattleConfig): Record<TSide, TController[]> {
    const human = (pilot: TPilot): TController => ({
        driver: config.controllers?.[pilot] ?? 'local',
        pilot,
    });
    const bot: TController = { driver: 'bot' };
    if (config.mode === 'duel')
        return {
            player: [human(config.first)],
            enemy: [human(otherPilot(config.first))],
        };
    if (config.mode === 'team')
        return {
            player: [human(config.first), human(otherPilot(config.first))],
            enemy: [bot],
        };
    return { player: [{ driver: config.controllers?.[0] ?? 'local' }], enemy: [bot] };
}

type TLoadout = {
    weapons: TWeapon[];
    selected: TWeapon | null;
    moves: number;
    angle: number;
    power: number;
};

function prepare(weapons: TWeapon[], width: number, right: boolean): TLoadout {
    return {
        weapons,
        selected: weapons[0],
        moves: MOVE_BUDGET,
        angle: right ? (-3 * Math.PI) / 4 : -Math.PI / 4,
        power: Math.round(battleSqrt(width * 0.05)) + 1,
    };
}

type TStage = 'ready' | 'moving' | 'bot' | 'flight' | 'explosion' | 'settling' | 'over';
type TFire = Extract<TReplayMoveV6, { kind: 'fire' }>;
const BOT_DELAY_STEPS = 28;

/**
 * Общий расчёт v2. Единственные входы после старта — принятые ходы и такты.
 * Не читает часы, DOM, хранилище, React или состояние рендера.
 */
export class BattleSimulation {
    readonly ground: Ground;
    readonly player: Tank;
    readonly enemy: Tank;
    bullet?: Bullet;
    wind: number;
    side: TSide = 'player';
    stage: TStage = 'ready';
    private readonly shiftedWind?: number;
    private botDelay = 0;
    private botWeapon?: TWeapon;
    private completedShots = 0;
    private readonly round: BattleRound;
    private readonly prediction = emptyLanding();
    lastResult?: TShotResult;
    private paused = false;
    readonly versus?: TVersus;
    private readonly loadouts?: readonly [TLoadout, TLoadout];
    private readonly controllers: Record<TSide, TController[]>;
    private controller!: TController;

    constructor(
        readonly config: TBattleConfig,
        readonly events = new BattleEvents(),
        readonly rules: TBattleRules = battleRules(config.botLevel),
    ) {
        const { width, height, insets, seed, mode, botLevel } = config;
        if (
            rules.botLevel !== botLevel ||
            (mode === 'daily' && (botLevel !== 1 || typeof seed !== 'string')) ||
            (mode === 'team' && botLevel !== 5) ||
            (mode === 'duel' && botLevel !== 1)
        ) {
            throw new RangeError('Несовместимые правила боя');
        }
        this.round = new BattleRound(rules, seed);
        this.controllers = controllersFor(config);
        const terrainRandom = createSeededRandom(seed);
        this.ground = new Ground(width, height, terrainRandom, undefined, insets);
        if (config.world) this.ground.applyWorld(config.world, seed);
        this.ground.stepBattle();
        const weather = weatherModifierFor(pickPrecipPreset(seed).id);
        this.wind = applyWindModifier(generateWind(terrainRandom), weather);
        if (weather.windShiftsMidBattle) this.shiftedWind = stormShiftedWind(seed, this.wind);
        const scale = computeWorldScale(width);
        const weapons = dealBattleWeapons(rules);
        this.player = new Tank(
            Math.trunc(width / 4),
            0,
            width,
            height,
            0,
            weapons.leftTankWeapons,
            undefined,
            undefined,
            scale,
        );
        this.enemy = new Tank(
            Math.trunc((width * 3) / 4),
            0,
            width,
            height,
            Math.PI,
            weapons.rightTankWeapons,
            undefined,
            undefined,
            scale,
        );
        this.player.stepBattle(this.ground);
        this.enemy.stepBattle(this.ground);
        if (mode === 'duel' || mode === 'team') {
            this.versus = config;
            const first = prepare(this.player.weapons, width, false);
            const second = prepare(
                mode === 'duel' ? this.enemy.weapons : dealBattleWeapons(rules).leftTankWeapons,
                width,
                mode === 'duel',
            );
            this.loadouts = config.first === 0 ? [first, second] : [second, first];
            if (mode === 'duel') {
                this.enemy.gunpointAngle = second.angle;
                this.enemy.power = second.power;
            }
        }
        this.startTurn();
    }

    get activeTank() {
        return this.side === 'player' ? this.player : this.enemy;
    }

    get targetTank() {
        return this.side === 'player' ? this.enemy : this.player;
    }

    get pilot(): TPilot | undefined {
        return this.controller.pilot;
    }

    get driver(): TDriver | 'bot' {
        return this.controller.driver;
    }

    get passDevice() {
        return (
            this.versus !== undefined &&
            this.pilot !== undefined &&
            this.completedShots > 0 &&
            !this.config.controllers?.some((driver) => driver !== 'local')
        );
    }

    get loadout() {
        return this.pilot === undefined ? undefined : this.loadouts?.[this.pilot];
    }

    get assisted() {
        return this.pilot !== undefined && !!this.versus?.assist[this.pilot];
    }

    private startTurn() {
        const seats = this.controllers[this.side];
        this.controller = seats[this.events.shots % seats.length];
        this.player.isActive = this.side === 'player';
        this.enemy.isActive = !this.player.isActive;
        const loadout = this.loadout;
        if (loadout) {
            this.activeTank.weapons = loadout.weapons;
            this.activeTank.gunpointAngle = loadout.angle;
            this.activeTank.power = loadout.power;
        }
        this.stage = this.driver === 'bot' ? 'bot' : 'ready';
        this.botDelay = BOT_DELAY_STEPS;
        this.events.turn(this.side, this.wind, this.pilot);
    }

    get ready() {
        return !this.paused && this.stage === 'ready';
    }

    get replay(): TReplayV6 {
        return battleRecord(this.config, this.rules, this.events.moves);
    }

    get result() {
        if (this.stage !== 'over') return null;
        const { hp, shots, hits, maneuvers } = this.events;
        const stats = computeBattleStats({
            playerHp: hp.player,
            enemyHp: hp.enemy,
            shots,
            hits,
            maneuvers,
        });
        return {
            hp: { ...hp },
            outcome: deriveOutcome(hp.player, hp.enemy),
            stats,
            hits,
            points: computeLeaderboardPoints(stats),
        };
    }

    setPaused(paused: boolean) {
        this.paused = paused;
        this.events.pause(paused);
    }

    /** Никаких подстановок по позиции в оставшемся списке. Повторный слот отклоняется. */
    play(move: TReplayMoveV6): boolean {
        if (!this.ready) return false;
        if (
            this.versus
                ? move.side !== this.side || move.pilot !== this.pilot
                : move.side !== undefined || move.pilot !== undefined
        )
            return false;
        const tank = this.activeTank;
        const loadout = this.loadout;
        if (move.kind === 'move') {
            if (
                !Number.isInteger(move.delta) ||
                Math.abs(move.delta) !== MOVE_DISTANCE ||
                (loadout ? !loadout.moves : this.events.maneuvers >= MOVE_BUDGET)
            )
                return false;
            if (move.delta < 0 ? tank.x <= 0 : tank.x + tank.tankWidth >= this.config.width)
                return false;
            // На телефоне шаг в 150 пикселей легко прошёл бы сквозь второго игрока.
            let delta = move.delta;
            if (loadout) {
                const gap = this.targetTank.x - tank.x;
                if (gap * delta > 0) {
                    const room = Math.floor(Math.abs(gap) - tank.tankWidth * 1.65);
                    if (room <= 0) return false;
                    delta = Math.sign(delta) * Math.min(room, MOVE_DISTANCE);
                }
                loadout.moves--;
            }
            tank.dx = delta;
            this.stage = 'moving';
            this.events.move(this.side, move.delta, this.pilot);
            return true;
        }
        if (
            move.kind !== 'fire' ||
            !Number.isFinite(move.angle) ||
            Math.abs(move.angle) > 2 * Math.PI ||
            !Number.isInteger(move.power) ||
            move.power < POWER_MIN ||
            move.power > POWER_MAX
        )
            return false;
        const weapon = tank.weapons.find((item) => weaponSlot(item) === move.slot);
        if (!weapon) return false;
        this.fire(move, weapon);
        return true;
    }

    private fire(move: TFire, weapon: TWeapon) {
        const tank = this.activeTank;
        const target = this.targetTank;
        tank.gunpointAngle = move.angle;
        tank.power = move.power;
        const bullet = new Bullet(
            this.config.width,
            this.config.height,
            this.ground,
            tank,
            target,
            this.wind,
            battleWeaponSpec(weapon.kind),
        );
        // Тот же расчёт, что у бота. До попадания не меняются ни грунт, ни позы.
        const direction = launchDirection(move.angle);
        traceShot(
            battleField(tank, target, this.ground, this.wind),
            direction.cos,
            direction.sin,
            move.power,
            this.prediction,
        );
        const flightMs = this.prediction.ticks * BATTLE_STEP_MS;
        this.bullet = bullet;
        this.stage = 'flight';
        tank.fire(weapon);
        const loadout = this.loadout;
        if (loadout) {
            loadout.weapons = tank.weapons;
            loadout.selected =
                tank.weapons.find((w) => w.kind === weapon.kind) ?? tank.weapons[0] ?? null;
            loadout.angle = move.angle;
            loadout.power = move.power;
        }
        this.events.fire({
            side: this.side,
            ...(this.pilot === undefined ? {} : { pilot: this.pilot }),
            slot: move.slot,
            weapon: weapon.kind,
            x: bullet.x,
            y: bullet.y,
            angle: move.angle,
            power: move.power,
            flightMs,
            width: this.config.width,
        });
    }

    private focus(bullet: Bullet) {
        const x = bullet.explosionCenterX;
        const y = bullet.explosionCenterY;
        const damage = this.rules.weapons[bullet.spec.kind].damage;
        const radius =
            (damage.radius * this.player.scale * bullet.spec.foci[bullet.focusIndex].radiusFactor) /
            bullet.spec.foci[0].radiusFactor;
        // Три очага кластера дают три события сцены и один расчёт по исходной броне.
        if (bullet.focusIndex === 0) {
            const shooter = this.side === 'player' ? this.player : this.enemy;
            this.lastResult = this.round.resolve(bullet, shooter, this.side);
        }
        this.events.explosion(x, y, bullet.focusIndex, radius);
        if (bullet.focusIndex !== 0 || !this.lastResult) return;
        const { hp } = this.lastResult;
        this.events.updateHealth(
            'player',
            hp.player,
            bullet.hittedTank === this.player ? 'direct' : 'splash',
            bullet,
        );
        this.events.updateHealth(
            'enemy',
            hp.enemy,
            bullet.hittedTank === this.enemy ? 'direct' : 'splash',
            bullet,
        );
    }

    private advanceShot() {
        const bullet = this.bullet;
        if (!bullet) return;
        if (!bullet.detonated) {
            bullet.move();
            if (!bullet.isHit()) return;
            bullet.detonated = true;
            this.stage = 'explosion';
            this.focus(bullet);
        }
        bullet.advanceExplosion();
        if (bullet.consumeFocusAdvanced()) this.focus(bullet);
        if (bullet.isFinished) {
            this.bullet = undefined;
            this.stage = 'settling';
        }
    }

    private nextTurn() {
        // У экипажа два личных запаса. Терминатор отвечает один раз на каждый
        // выстрел, после его последнего ответа сравниваем оставшуюся броню.
        if (
            this.round.over ||
            (!this.enemy.weapons.length &&
                (this.versus?.mode === 'team' || !this.player.weapons.length))
        ) {
            this.stage = 'over';
            this.events.end(this.versus?.mode);
            return;
        }
        this.completedShots++;
        if (
            this.completedShots === STORM_WIND_SHIFT_AFTER_SHOTS &&
            this.shiftedWind !== undefined
        ) {
            this.wind = this.shiftedWind;
        }
        this.side = this.side === 'player' ? 'enemy' : 'player';
        this.startTurn();
    }

    /** Один такт. В покое игрока и на паузе не проходит даже игровое время. */
    step() {
        if (this.paused || this.stage === 'ready' || this.stage === 'over') return;
        if (this.stage === 'moving') {
            const tank = this.side === 'player' ? this.player : this.enemy;
            tank.stepBattle(this.ground);
            if (!tank.dx) this.stage = this.driver === 'bot' ? 'bot' : 'ready';
            return;
        }
        if (this.stage === 'bot') {
            // Сначала показываем направление и муфту выбранного заряда.
            // Решение принимается один раз, общий срок наведения остаётся прежним.
            if (!this.botWeapon) {
                const weapon = this.round.plan(this.enemy, this.player, this.ground, this.wind);
                if (!weapon) {
                    if (!this.enemy.dx) throw new RangeError('Бот не выбрал доступное оружие');
                    this.stage = 'moving';
                    this.events.move('enemy', this.enemy.dx);
                    return;
                }
                this.botWeapon = weapon;
                this.events.aim({
                    side: 'enemy',
                    angle: this.enemy.gunpointAngle,
                    power: this.enemy.power,
                    weapon: weapon.kind,
                    slot: weaponSlot(weapon),
                    active: true,
                });
            }
            if (--this.botDelay > 0) return;
            const weapon = this.botWeapon;
            this.botWeapon = undefined;
            this.fire(
                {
                    kind: 'fire',
                    angle: this.enemy.gunpointAngle,
                    power: this.enemy.power,
                    slot: weaponSlot(weapon),
                },
                weapon,
            );
            return;
        }
        if (this.bullet) this.advanceShot();
        if (this.stage === 'flight') return;
        const falling = this.ground.isFalling;
        this.ground.stepBattle();
        if (falling || this.ground.isFalling || this.player.dx || this.player.dy)
            this.player.stepBattle(this.ground);
        if (falling || this.ground.isFalling || this.enemy.dx || this.enemy.dy)
            this.enemy.stepBattle(this.ground);
        if (
            this.stage === 'settling' &&
            !this.ground.isFalling &&
            !this.player.dy &&
            !this.enemy.dy
        ) {
            this.nextTurn();
        }
    }
}
