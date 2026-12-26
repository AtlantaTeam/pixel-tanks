/** Номер пилота сохраняется при смене сторон. Первый выстрел всегда слева. */
export type TPilot = 0 | 1;
export type TVersusMode = 'duel' | 'team';
export type TVersus = Readonly<{
    mode: TVersusMode;
    first: TPilot;
    assist: readonly [boolean, boolean];
}>;

export const otherPilot = (pilot: TPilot): TPilot => (pilot === 0 ? 1 : 0);
