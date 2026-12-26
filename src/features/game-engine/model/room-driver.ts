import type { TRoomGame, TRoomMove, TIntent } from '@/entities/rooms';
import type { TPilot } from '@/shared/model';
import type { GamePlay } from '../lib/game-play';
import type { BattleInput } from './battle-input';
import { weaponSlot } from './battle-rules';

export type TRoomPort = {
    no: number;
    seat: TPilot | null;
    read: () => TRoomGame | undefined;
    canPlay: (no: number, seq: number) => boolean;
    submit: (no: number, seq: number, move: TIntent) => boolean;
    onFailure: () => void;
};

/** При свежем выстреле показываем весь полёт. Старый журнал восстанавливаем
 * без эффектов. Для окончившегося боя повторяем добивание и финальную сцену. */
export function restoreMoves(game: TRoomGame, now: number) {
    return game.replay || now - game.lastAt < 8000 ? game.moves.slice(0, -1) : game.moves;
}

/** При потере ответа клиент может получить сразу несколько команд.
 * Каждая ждёт окончания предыдущего полёта, осыпания и ответа бота. */
export function followRoom(game: GamePlay, input: BattleInput, port: TRoomPort) {
    let preview: TRoomMove | undefined;
    let at = 0;
    let failed = false;
    return (now: number) => {
        const battle = game.simulation;
        if (failed || !battle?.ready || game.isOver || game.isPaused) return;
        const log = port.read();
        if (!log || log.no !== port.no) return;
        const move = log.moves[battle.events.moveCount];
        if (!move) return;
        if (move.kind === 'fire' && battle.driver === 'remote') {
            if (!preview) {
                preview = move;
                at = now;
                const tank = battle.activeTank;
                const weapon = tank.weapons.find((item) => weaponSlot(item) === move.slot);
                if (weapon) game.selectCharge(weapon.kind);
                tank.gunpointAngle = move.angle;
                tank.power = move.power;
                game.activateMode('angle');
                return;
            }
            if (now - at < 175) return;
        }
        preview = undefined;
        input.acceptRemoteMove();
        if (!battle.play(move)) {
            failed = true;
            port.onFailure();
        }
    };
}
