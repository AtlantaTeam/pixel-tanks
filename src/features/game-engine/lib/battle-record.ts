import type { TReplayMoveV6, TReplayV6 } from '@/entities/replays';
import type { TBattleRules, TWeapon } from '@/shared/model';
import type { TArenaInsets } from './arena-insets';
import { stockArsenal } from './weapon-rules';

/** Граница с кодеком core. Храним только подтверждённые команды игрока.
 * Классический recordFire хранит порядковый номер типа, которого для
 * повтора со сборками недостаточно. В v6 нужен номер исходной ячейки. */
export class BattleRecord {
    private readonly moves: TReplayMoveV6[] = [];
    private readonly arsenal;
    private readonly field;

    constructor(
        private readonly rules: TBattleRules,
        private readonly seed: string | number,
        width: number,
        height: number,
        insets: TArenaInsets,
    ) {
        this.field = { width, height, insets: { ...insets } };
        this.arsenal = { player: stockArsenal(rules), enemy: stockArsenal(rules) };
    }

    move(delta: number) {
        this.moves.push({ kind: 'move', delta });
    }

    fire(weapon: TWeapon, angle: number, power: number) {
        this.moves.push({ kind: 'fire', slot: weapon.id >> 1, angle, power });
    }

    snapshot(): TReplayV6 {
        const common = {
            version: 6 as const,
            rulesVersion: this.rules.version,
            arsenal: this.arsenal,
            ...this.field,
            moves: this.moves.slice(),
        };
        return typeof this.seed === 'string' && this.seed.startsWith('daily-')
            ? { ...common, seed: this.seed, mode: 'daily', botLevel: 1 }
            : { ...common, seed: this.seed, mode: 'standard', botLevel: this.rules.botLevel };
    }
}
