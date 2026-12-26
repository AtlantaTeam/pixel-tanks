import type { TReplayMove, TReplayMoveV6 } from '@/entities/replays';
import { WEAPON_KIND_ORDER, type TWeapon } from '@/shared/model';

/**
 * Пауза между ходами игрока при воспроизведении, мс: реплей смотрится
 * в темпе живой партии, а не мгновенной очередью действий.
 */
export const REPLAY_MOVE_DELAY_MS = 700;

/** Действия, которые драйвер умеет применять к движку вместо игрока. */
export type TReplayEngine = {
    isReadyForNextMove: () => boolean;
    applyMove: (delta: number) => void;
    /** `weaponId` — ординал типа оружия (`WEAPON_KIND_ORDER`); undefined → фугас. */
    applyFire: (angle: number, power: number, weaponId?: number) => void;
};

/**
 * Подмножество GamePlay, нужное воспроизведению. Структурный тип вместо
 * прямой зависимости от класса — адаптер тестируется без Canvas и картинок.
 */
export type TReplayGameSurface = {
    leftTank?: {
        isActive: boolean;
        dx: number;
        dy: number;
        weapons: TWeapon[];
        gunpointAngle: number;
        power: number;
    };
    rightTank?: { dx: number; dy: number };
    ground?: { isFalling: boolean };
    bullet?: unknown;
    isFireMode: boolean;
    isMoveMode: boolean;
    changeTankPosition: (delta: number) => void;
    onFire: (weapon: TWeapon) => void;
};

/**
 * Мост между записью боя и движком: ход применяется только в «покое» хода
 * игрока — танки стоят, снаряд не летит, земля не осыпается. Это тот же момент,
 * в котором в живой игре ввод игрока вообще имеет эффект, поэтому воспроизведение
 * не может применить ход «раньше времени» и разойтись с оригиналом.
 */
export const createReplayEngineAdapter = (game: TReplayGameSurface): TReplayEngine => ({
    isReadyForNextMove: () =>
        !!game.leftTank?.isActive &&
        !game.isFireMode &&
        !game.isMoveMode &&
        !game.bullet &&
        !!game.ground &&
        !game.ground.isFalling &&
        !game.leftTank.dx &&
        !game.leftTank.dy &&
        !!game.rightTank &&
        !game.rightTank.dx &&
        !game.rightTank.dy,
    applyMove: (delta) => game.changeTankPosition(delta),
    applyFire: (angle, power, weaponId) => {
        const tank = game.leftTank;
        if (!tank) return;
        // Записан только исход прицеливания (angle/power на момент выстрела),
        // поэтому промежуточные движения мыши не нужны — ставим значения напрямую.
        tank.gunpointAngle = angle;
        tank.power = power;
        // Тип оружия по ординалу (issue #483): стреляем первым доступным оружием
        // ЭТОГО типа. Только тип влияет на физику (кратер/рельеф), конкретный id —
        // нет, поэтому «первый нужного типа» воспроизводит бой один в один. Нет
        // такого типа в арсенале (или weaponId отсутствует) → первое оружие (фугас
        // для старых записей).
        const kind = weaponId !== undefined ? WEAPON_KIND_ORDER[weaponId] : undefined;
        const weapon =
            (kind !== undefined && tank.weapons.find((w) => w.kind === kind)) || tank.weapons[0];
        if (!weapon) return;
        game.onFire(weapon);
    },
});

/**
 * Покадровый проигрыватель записи боя: на каждом тике проверяет готовность
 * движка и, выдержав паузу `delayMs` непрерывного покоя, применяет следующий
 * ход игрока. Ходы бота не применяет — бот детерминирован seed'ом и ходит сам.
 */
class TimedMoves<TMove> {
    private index = 0;
    rejected = false;
    /** Момент, с которого движок непрерывно готов; null — готовность прервана. */
    private readySinceMs: number | null = null;

    constructor(
        private readonly moves: readonly TMove[],
        private readonly ready: () => boolean,
        private readonly apply: (move: TMove) => boolean,
        private readonly delayMs: number = REPLAY_MOVE_DELAY_MS,
        private readonly preview?: (move: TMove) => void,
    ) {}

    get isFinished(): boolean {
        return this.index >= this.moves.length;
    }

    /** Возвращает true, если на этом тике применён очередной ход. */
    tick(nowMs: number): boolean {
        if (this.isFinished) return false;
        if (!this.ready()) {
            this.readySinceMs = null;
            return false;
        }
        if (this.readySinceMs === null) {
            this.readySinceMs = nowMs;
            this.preview?.(this.moves[this.index]);
        }
        if (nowMs - this.readySinceMs < this.delayMs) return false;

        this.readySinceMs = null;
        this.rejected = !this.apply(this.moves[this.index]);
        if (this.rejected) return false;
        this.index++;
        return true;
    }
}

export class ReplayDriver extends TimedMoves<TReplayMove> {
    constructor(moves: TReplayMove[], engine: TReplayEngine, delayMs = REPLAY_MOVE_DELAY_MS) {
        super(
            moves,
            () => engine.isReadyForNextMove(),
            (move) => {
                if (move.kind === 'move') engine.applyMove(move.delta);
                else engine.applyFire(move.angle, move.power, move.weaponId);
                return true;
            },
            delayMs,
        );
    }
}

/** Для v6 источник готовности и приёмник хода общие с живым боем. */
export function createReplayDriverV6(
    moves: readonly TReplayMoveV6[],
    game: { simulation?: { ready: boolean; play: (move: TReplayMoveV6) => boolean } },
    delayMs = REPLAY_MOVE_DELAY_MS,
    preview?: (move: TReplayMoveV6) => void,
) {
    return new TimedMoves(
        moves,
        () => game.simulation?.ready === true,
        (move) => game.simulation?.play(move) ?? false,
        delayMs,
        preview,
    );
}

/** Классика, записанная уже после введения слотов. Не подменяем исчерпанный слот первым доступным. */
export function createClassicReplayDriver(
    moves: readonly TReplayMoveV6[],
    game: TReplayGameSurface,
    delayMs = REPLAY_MOVE_DELAY_MS,
) {
    const { isReadyForNextMove } = createReplayEngineAdapter(game);
    return new TimedMoves(
        moves,
        isReadyForNextMove,
        (move) => {
            if (move.kind === 'move') {
                game.changeTankPosition(move.delta);
                return true;
            }
            const tank = game.leftTank;
            if (move.kind !== 'fire' || !tank) return false;
            const weapon = tank.weapons.find((item) => item.id === move.slot * 2);
            if (!weapon) return false;
            tank.gunpointAngle = move.angle;
            tank.power = move.power;
            game.onFire(weapon);
            return true;
        },
        delayMs,
    );
}
