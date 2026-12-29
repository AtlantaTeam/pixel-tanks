import type {
    EWeaponKind,
    TBattleBuild,
    TBattleRules,
    TCoords,
    TSide,
    TPilot,
    TVersus,
    TWorld,
} from '@/shared/model';
import type { TReplay, TReplayInsets } from './t-replay';

/** У штатных дронов и укрытий index адресует таблицу соответствующей версии правил. */
export type TStockSlot = EWeaponKind | Readonly<{ kind: 'drone' | 'cover'; index: number }>;

type TArsenal<TSlot> = Readonly<Record<TSide, readonly TSlot[]>>;
type TPoint = Readonly<TCoords>;

/** slot — постоянный индекс в стартовом арсенале игрока. Угол хранится как float64. */
export type TReplayMoveV6 = Readonly<
    { side?: TSide; pilot?: TPilot } & (
        | { kind: 'move'; delta: number }
        | { kind: 'fire'; slot: number; angle: number; power: number }
        | { kind: 'drone'; slot: number; path: readonly [TPoint, ...TPoint[]] }
        | { kind: 'cover'; slot: number; at: TPoint }
    )
>;

type TReplayMode =
    | (TVersus & {
          botLevel: TBattleRules['botLevel'];
          arsenal: TArsenal<TStockSlot>;
          rulesVersion: TBattleRules['version'];
      })
    | {
          mode: 'daily';
          seed: string;
          botLevel: 1;
          arsenal: TArsenal<TStockSlot>;
          rulesVersion: 1 | TBattleRules['version'];
      }
    | { mode: 'standard'; botLevel: 1; arsenal: TArsenal<TStockSlot>; rulesVersion: 1 }
    | {
          mode: 'standard';
          botLevel: TBattleRules['botLevel'];
          arsenal: TArsenal<TStockSlot>;
          rulesVersion: TBattleRules['version'];
      }
    | {
          mode: 'workshop';
          botLevel: TBattleRules['botLevel'];
          arsenal: TArsenal<TStockSlot | TBattleBuild>;
          rulesVersion: TBattleRules['version'];
      };

/** Версия байтового формата независима от правил. 1 — новая запись классики, 2 — единая симуляция. */
export type TReplayV6 = Readonly<
    TReplayMode &
        Pick<TReplay, 'seed' | 'width' | 'height'> & {
            version: 6;
            /** При отсутствии мир всегда mountains, даже у дневной записи. */
            world?: TWorld;
            insets: Readonly<TReplayInsets>;
            moves: readonly TReplayMoveV6[];
        }
>;
