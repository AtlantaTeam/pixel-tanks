import type { TReplayMoveV6 } from '@/entities/replays';
import { MAX_HP } from '@/shared/config';
import type {
    TBattleEvent,
    TBattleEventSink,
    TBattleOutcome,
    TCoords,
    TSide,
    TPilot,
    TVersusMode,
} from '@/shared/model';

export const deriveOutcome = (playerHp: number, enemyHp: number): TBattleOutcome =>
    playerHp > enemyHp ? 'victory' : playerHp < enemyHp ? 'defeat' : 'draw';

type TShot = Extract<TBattleEvent, { type: 'shot' }>;
type TShotInfo = Pick<TShot, 'shotId' | 'side' | 'slot' | 'weapon' | 'width' | 'pilot'>;
type TAim = Omit<Extract<TBattleEvent, { type: 'aim' }>, 'type'>;

/** У каждого боя собственная нумерация выстрелов, HP и статистика, включая прогоны без UI. */
export class BattleEvents {
    private readonly actions: TReplayMoveV6[] = [];
    private shot?: TShotInfo;
    private sequence = 0;
    private lastHit = 0;
    private landed = false;
    private paused = false;
    private finished = false;
    private readonly health = { player: MAX_HP, enemy: MAX_HP };
    shots = 0;
    hits = 0;
    maneuvers = 0;

    constructor(private readonly sink?: TBattleEventSink) {}

    get moves(): readonly TReplayMoveV6[] {
        return this.actions.slice();
    }

    get moveCount() {
        return this.actions.length;
    }

    get hp(): Readonly<Record<TSide, number>> {
        return this.health;
    }

    turn(side: TSide, wind: number, pilot?: TPilot) {
        if (this.finished) return;
        this.shot = undefined;
        this.sink?.({ type: 'turn', side, wind, ...(pilot === undefined ? {} : { pilot }) });
    }

    aim(aim: TAim) {
        if (this.paused || this.finished) return;
        this.sink?.({ type: 'aim', ...aim });
    }

    move(side: TSide, delta: number, pilot?: TPilot) {
        if (this.paused || this.finished) return;
        if (side === 'player') this.maneuvers++;
        if (pilot !== undefined) this.actions.push({ kind: 'move', side, pilot, delta });
        else if (side === 'player') this.actions.push({ kind: 'move', delta });
        this.sink?.({ type: 'move', side, delta, ...(pilot === undefined ? {} : { pilot }) });
    }

    fire(data: Omit<TShot, 'type' | 'shotId'>) {
        if (this.paused || this.finished) return;
        const { side, weapon, slot, x, y, pilot } = data;
        const shotId = ++this.sequence;
        this.shot = {
            side,
            weapon,
            slot,
            shotId,
            width: data.width,
            ...(pilot === undefined ? {} : { pilot }),
        };
        this.landed = false;
        if (side === 'player') this.shots++;
        if (pilot !== undefined || side === 'player')
            this.actions.push({
                kind: 'fire',
                slot,
                angle: data.angle,
                power: data.power,
                ...(pilot === undefined ? {} : { side, pilot }),
            });
        this.sink?.({ type: 'shot', shotId, ...data });
        this.sink?.({ type: 'flight', phase: 'start', ...this.shot, x, y });
    }

    explosion(x: number, y: number, focus: number, radius: number) {
        if (!this.shot || this.finished) return;
        if (!this.landed) {
            this.landed = true;
            this.sink?.({ type: 'flight', phase: 'end', ...this.shot, x, y });
        }
        this.sink?.({ type: 'explosion', ...this.shot, x, y, focus, radius });
    }

    damage(target: TSide, requested: number, hit: 'direct' | 'splash', at: TCoords) {
        if (!(requested > 0)) return;
        this.updateHealth(target, Math.max(0, this.health[target] - requested), hit, at);
    }

    /** В v2 исход каждого попадания уже определён BattleRound и здесь только публикуется. */
    updateHealth(target: TSide, hpAfter: number, hit: 'direct' | 'splash', at: TCoords) {
        const shot = this.shot;
        if (!shot || this.finished || hpAfter >= this.health[target]) return;
        const amount = this.health[target] - hpAfter;
        this.health[target] = hpAfter;
        if (shot.side === 'player' && target === 'enemy' && this.lastHit !== shot.shotId) {
            this.lastHit = shot.shotId;
            this.hits++;
        }
        this.sink?.({
            type: 'damage',
            ...shot,
            target,
            amount,
            hit,
            hpAfter: this.health[target],
            x: at.x,
            y: at.y,
        });
    }

    pause(paused: boolean) {
        if (this.paused === paused || this.finished) return;
        this.paused = paused;
        this.sink?.({ type: 'pause', paused });
    }

    end(mode?: TVersusMode) {
        if (this.finished) return;
        this.finished = true;
        const { player, enemy } = this.health;
        const outcome = deriveOutcome(player, enemy);
        const winner = player === enemy ? null : player > enemy ? 'player' : 'enemy';
        this.sink?.({
            type: 'end',
            hp: { player, enemy },
            outcome,
            ...(mode ? { mode, winner } : {}),
        });
    }
}
