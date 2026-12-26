import type { EWeaponKind, TBattleBuild, TBattleRules, TCoords, TSide } from '@/shared/model';
import type { TReplay, TReplayInsets } from './t-replay';

/** У штатных дронов и укрытий index адресует таблицу соответствующей версии правил. */
export type TStockSlot = EWeaponKind | Readonly<{ kind: 'drone' | 'cover'; index: number }>;

type TArsenal<TSlot> = Readonly<Record<TSide, readonly TSlot[]>>;
type TPoint = Readonly<TCoords>;

/** slot — постоянный индекс в стартовом арсенале игрока. Угол хранится как float64. */
export type TReplayMoveV6 = Readonly<
    | { kind: 'move'; delta: number }
    | { kind: 'fire'; slot: number; angle: number; power: number }
    | { kind: 'drone'; slot: number; path: readonly [TPoint, ...TPoint[]] }
    | { kind: 'cover'; slot: number; at: TPoint }
>;

type TReplayMode =
    | { mode: 'daily'; seed: string; botLevel: 1; arsenal: TArsenal<TStockSlot> }
    | { mode: 'standard'; botLevel: TBattleRules['botLevel']; arsenal: TArsenal<TStockSlot> }
    | {
          mode: 'workshop';
          botLevel: TBattleRules['botLevel'];
          arsenal: TArsenal<TStockSlot | TBattleBuild>;
      };

/** Версия байтового формата независима от версии правил. Бот воспроизводится по сиду. */
export type TReplayV6 = Readonly<
    TReplayMode &
        Pick<TReplay, 'seed' | 'width' | 'height'> & {
            version: 6;
            rulesVersion: TBattleRules['version'];
            insets: Readonly<TReplayInsets>;
            moves: readonly TReplayMoveV6[];
        }
>;
