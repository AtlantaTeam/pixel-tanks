import type { EWeaponKind } from './e-weapon-kind';
import type { TCoords } from './t-coords';
import type { TPilot, TVersusMode } from './t-versus';

/** Стороны поля и HP. Имена ключей унаследованы от v2, справа тоже может быть человек. */
export type TSide = 'player' | 'enemy';
/** Итог по HP с точки зрения игрока. */
export type TBattleOutcome = 'victory' | 'defeat' | 'draw';

/** Номер выстрела общий для сторон и всех очагов одного снаряда. */
type TShot = TCoords & {
    shotId: number;
    /** Ширина логического мира для панорамы звука. */
    width?: number;
    side: TSide;
    pilot?: TPilot;
    weapon: EWeaponKind;
    slot: number;
};

/** Угол в радианах, сила от 1 до 20. */
type TAim = { angle: number; power: number };

/** Координаты в логическом поле боя. Полёт сообщает о переходах, без события на каждый кадр. */
export type TBattleEvent = Readonly<
    | { type: 'turn'; side: TSide; pilot?: TPilot; wind: number }
    | ({
          type: 'aim';
          side: TSide;
          pilot?: TPilot;
          active: boolean;
          weapon: EWeaponKind;
          slot: number;
      } & TAim)
    | { type: 'move'; side: TSide; pilot?: TPilot; delta: number; slope?: number }
    | { type: 'settle'; slope: number; pan: number }
    | { type: 'reply'; mood: 'happy' | 'angry' | 'sarcasm'; text: string }
    | ({ type: 'shot'; flightMs: number } & TShot & TAim)
    | ({ type: 'flight'; phase: 'start' | 'end' } & TShot)
    | ({ type: 'explosion'; focus: number; radius: number } & TShot)
    | ({
          type: 'damage';
          target: TSide;
          hit: 'direct' | 'splash';
          /** Фактически снятые HP с учётом остатка здоровья. */
          amount: number;
          hpAfter: number;
      } & TShot)
    | { type: 'pause'; paused: boolean }
    /** Первый очаг добивания, пока сцена ещё показывает вылет башни. */
    | {
          type: 'knockout';
          outcome: TBattleOutcome;
          mode?: TVersusMode;
          winner?: TSide | null;
      }
    | {
          type: 'end';
          outcome: TBattleOutcome;
          hp: Readonly<Record<TSide, number>>;
          mode?: TVersusMode;
          winner?: TSide | null;
      }
>;

export type TBattleEventSink = (event: TBattleEvent) => void;
