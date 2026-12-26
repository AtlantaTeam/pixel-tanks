import { WEAPON_KIND_ORDER, type TBattleAction, type TWeapon } from '@/shared/model';
import type { TIntent } from '@/entities/rooms';
import { markAimHintSeen } from '../lib/aim-hint';
import { assistAim } from '../lib/assist-aim';
import type { GamePlay } from '../lib/game-play';
import type { TKeyboardIntent } from '../lib/keyboard-scheme';
import { clampPower } from '../lib/power';
import { MOVE_DISTANCE, weaponSlot } from './battle-rules';
import { useGameStore } from './game.store';

type TAimSnapshot = { angle: number; power: number; weapon: TWeapon | null };
type TInputBindings = {
    network?: {
        canPlay: (seq: number) => boolean;
        submit: (seq: number, move: TIntent) => boolean;
    };
    clearGesture: () => void;
    rematch: (map: 'new' | 'same') => void;
};

export const KEY_ACTIONS = {
    'angle-left': { type: 'aim', step: -1 },
    'angle-right': { type: 'aim', step: 1 },
    'power-up': { type: 'power', step: 1 },
    'power-down': { type: 'power', step: -1 },
    'move-left': { type: 'move', direction: -1 },
    'move-right': { type: 'move', direction: 1 },
    'weapon-prev': { type: 'weapon', step: -1 },
    'weapon-next': { type: 'weapon', step: 1 },
    fire: { type: 'fire' },
} as const satisfies Record<TKeyboardIntent, TBattleAction>;

/** Ровно одна точка принятия команд. Решение всегда по свежему снимку, даже до рендера React. */
export class BattleInput {
    private previous?: TAimSnapshot;
    /** Шаги ручек прибавляются к исходному вводу. Поправки не накапливаются. */
    private raw?: TAimSnapshot;
    private dragging = false;

    constructor(
        private readonly game: GamePlay,
        private readonly bindings: TInputBindings,
    ) {}

    get available() {
        const { game } = this;
        const state = useGameStore.getState();
        const tank = game.simulation?.activeTank ?? game.leftTank;
        return (
            !game.isPaused &&
            !game.isOver &&
            !game.isFireMode &&
            !game.isMoveMode &&
            !!tank?.isActive &&
            !tank.dx &&
            !tank.dy &&
            !game.ground?.isFalling &&
            !state.handoff &&
            (!this.bindings.network ||
                (!!game.simulation &&
                    this.bindings.network.canPlay(game.simulation.events.moveCount))) &&
            state.turn === (game.simulation?.side ?? 'player') &&
            state.phase === 'aiming' &&
            !state.isGameOver &&
            (!game.simulation || (game.simulation.ready && game.simulation.driver === 'local'))
        );
    }

    /** Вызывается на старте и после смены пилота. Последний выстрел возвращаем
     * точно, даже если с тех пор сдвинулись цель, ветер или общий танк. */
    prepareTurn() {
        const battle = this.game.simulation;
        const loadout = battle?.loadout;
        if (!battle || !loadout) return;
        this.previous = this.raw = undefined;
        const { weapons, selected, angle, power, moves } = loadout;
        useGameStore.setState({ weapons, selectedWeapon: selected, moves, angle, power });
        if (
            battle.driver === 'local' &&
            battle.assisted &&
            weapons.length === useGameStore.getState().ammoTotal
        )
            this.aim({ angle, power, weapon: selected }, true, true);
    }

    afterMove() {
        if (this.game.simulation?.driver === 'local' && this.game.simulation.assisted)
            this.aim(this.raw ?? this.snapshot(), true, true);
    }

    /** Другая вкладка могла закончить ход, пока здесь тянут рогатку. */
    acceptRemoteMove() {
        if (this.dragging) this.clearGesture();
        this.previous = this.raw = undefined;
    }

    beginGesture() {
        if (this.dragging || !this.available) return false;
        this.dragging = true;
        this.previous = this.snapshot();
        this.game.setAimPreviewVisible(true);
        return true;
    }

    updateGesture(angle: number, power: number) {
        return this.dispatch({ type: 'aim', angle, power }, true);
    }

    releaseGesture() {
        if (!this.dragging) return false;
        this.clearGesture();
        return this.dispatch({ type: 'fire' });
    }

    private clearGesture() {
        this.dragging = false;
        this.bindings.clearGesture();
        this.game.setAimPreviewVisible(false);
        this.game.setBarrelReadoutVisible(false);
    }

    private snapshot(): TAimSnapshot {
        const { angle, power, selectedWeapon } = useGameStore.getState();
        return { angle, power, weapon: selectedWeapon };
    }

    private aim({ angle, power, weapon }: TAimSnapshot, active = true, initial = false) {
        const battle = this.game.simulation;
        const tank = battle?.activeTank ?? this.game.leftTank;
        if (!tank || !Number.isFinite(angle) || !Number.isFinite(power)) return false;
        const normalized = Math.abs(angle) > 2 * Math.PI ? angle % (2 * Math.PI) : angle;
        const strength = clampPower(Math.round(power));
        if (active && !initial) this.previous ??= this.snapshot();
        this.raw =
            battle?.assisted && active ? { angle: normalized, power: strength, weapon } : undefined;
        const aim =
            this.raw && battle && weapon
                ? assistAim(battle, weapon.kind, normalized, strength)
                : { angle: normalized, power: strength };
        tank.gunpointAngle = aim.angle;
        tank.power = aim.power;
        useGameStore.setState({ ...aim, selectedWeapon: weapon });
        if (initial) return true;
        if (this.game.simulation) this.game.setAimPreviewVisible(active && this.dragging);
        this.game.activateMode('angle');
        this.game.announceAim(weapon, active);
        return true;
    }

    dispatch(action: TBattleAction, gesture = false): boolean {
        const { game } = this;
        const state = useGameStore.getState();
        if (action.type === 'takeTurn') {
            if (
                !state.handoff ||
                game.isPaused ||
                !game.simulation?.ready ||
                game.simulation.driver !== 'local'
            )
                return false;
            useGameStore.setState({ handoff: false });
            return true;
        }
        if (action.type === 'rematch') {
            if (!game.isPaused && !state.isGameOver) return false;
            this.bindings.rematch(action.map);
            return true;
        }
        if (action.type === 'pause' || action.type === 'resume') {
            const paused = action.type === 'pause';
            if (game.isOver || state.isGameOver || game.isPaused === paused) return false;
            if (this.dragging) this.dispatch({ type: 'cancel' });
            game.setPaused(paused);
            return true;
        }
        if (action.type === 'cancel') {
            if (game.isPaused || game.isOver) return false;
            if (this.dragging) this.clearGesture();
            if (!this.available || !this.previous) return false;
            const saved = this.previous;
            this.previous = undefined;
            return this.aim(saved, false);
        }
        if (!this.available || this.dragging !== gesture) return false;

        const { selectedWeapon: weapon, weapons } = state;
        const { angle, power } = this.raw ?? state;
        const actor = game.simulation?.versus
            ? { side: game.simulation.side, pilot: game.simulation.pilot }
            : undefined;
        switch (action.type) {
            case 'aim':
                return this.aim(
                    'step' in action
                        ? { angle: angle + (action.step * Math.PI) / 180, power, weapon }
                        : { angle: action.angle, power: action.power ?? power, weapon },
                );
            case 'power':
                return this.aim({
                    angle,
                    power: 'step' in action ? power + action.step : action.power,
                    weapon,
                });
            case 'weapon': {
                if (!weapon) return false;
                const current = weapons.findIndex((item) => item.id === weapon.id);
                if (current < 0) return false;
                let next: TWeapon | undefined;
                if ('slot' in action)
                    next = weapons.find((item) => weaponSlot(item) === action.slot);
                else {
                    for (let i = 1; i < weapons.length; i++) {
                        const candidate =
                            weapons[(current + action.step * i + weapons.length) % weapons.length];
                        if (candidate.kind !== weapon.kind) {
                            next = candidate;
                            break;
                        }
                    }
                }
                return !!next && this.aim({ angle, power, weapon: next });
            }
            case 'move': {
                if (state.moves <= 0) return false;
                const delta = action.direction * MOVE_DISTANCE;
                if (game.simulation) {
                    const move = { kind: 'move' as const, delta };
                    const accepted = this.bindings.network
                        ? this.bindings.network.submit(game.simulation.events.moveCount, move)
                        : game.simulation.play({ ...move, ...actor });
                    if (!accepted) return false;
                } else {
                    game.changeTankPosition(delta);
                    state.recordMove(delta);
                }
                this.previous = undefined;
                if (game.simulation) game.setAimPreviewVisible(false);
                return true;
            }
            case 'fire': {
                if (!weapon || !weapons.some((item) => item.id === weapon.id) || !game.leftTank)
                    return false;
                if (game.simulation) {
                    const move = {
                        kind: 'fire' as const,
                        slot: weaponSlot(weapon),
                        angle: state.angle,
                        power: state.power,
                    };
                    const accepted = this.bindings.network
                        ? this.bindings.network.submit(game.simulation.events.moveCount, move)
                        : game.simulation.play({ ...move, ...actor });
                    if (!accepted) return false;
                } else {
                    game.leftTank.gunpointAngle = angle;
                    game.leftTank.power = power;
                    state.recordFire(angle, power, WEAPON_KIND_ORDER.indexOf(weapon.kind));
                    game.onFire(weapon);
                    state.removeWeaponById(weapon.id);
                }
                this.previous = this.raw = undefined;
                if (game.simulation) game.setAimPreviewVisible(false);
                markAimHintSeen();
                return true;
            }
        }
    }
}
