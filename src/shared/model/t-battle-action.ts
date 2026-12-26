/** Палуба, указатель и клавиатура подают одни и те же команды. */
export type TBattleAction = Readonly<
    | { type: 'aim'; angle: number; power?: number }
    | { type: 'power'; power: number }
    | { type: 'weapon'; slot: number }
    | { type: 'move'; direction: -1 | 1 }
    | { type: 'fire' }
    | { type: 'cancel' }
    | { type: 'pause' }
    | { type: 'resume' }
    | { type: 'rematch'; map: 'same' | 'new' }
>;

/** Синхронно принимает команду. При отказе нет ни расхода, ни записи в реплей. */
export type TBattleDispatch = (action: TBattleAction) => boolean;
