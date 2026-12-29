import type { TPilot, TSide, TVersus, TWorld } from '@/shared/model';

export const ROOM_REACTIONS = ['five', 'heart', 'nice', 'wow', 'oops', 'ready'] as const;
export type TRoomReaction = (typeof ROOM_REACTIONS)[number];
export type TRoomPresence = 'here' | 'aim' | 'away';
export type TRoomSetup = TVersus & {
    rulesVersion: 2;
    seed: string;
    world: TWorld;
    field: { width: number; height: number; insets: { top: number; bottom: number } };
};
export type TIntent =
    { kind: 'move'; delta: number } | { kind: 'fire'; slot: number; angle: number; power: number };
export type TRoomMove = TIntent & { pilot: TPilot; side: TSide };
export type TRoomGame = {
    no: number;
    setup: TRoomSetup;
    moves: readonly TRoomMove[];
    turn: TPilot | null;
    hp: Readonly<Record<TSide, number>>;
    replay: string | null;
    lastAt: number;
};
export type TRoomDecision = (
    game: TRoomGame,
    pilot: TPilot,
    intent: TIntent,
    now: number,
) => TRoomGame | null;
export type TRoomSignal = { pilot: TPilot; kind: TRoomReaction | 'together'; id: string };
export type TRoomSnapshot = {
    seat: TPilot | null;
    joined: boolean;
    game: TRoomGame;
    previous?: TRoomGame;
    cursor: string;
    presence: readonly [TRoomPresence, TRoomPresence];
    reaction: TRoomSignal | null;
    highFive: boolean;
};
export type TCreateRoom = Pick<TRoomSetup, 'mode' | 'assist' | 'world'>;
export type TRoomCommand = { game: number; seq: number; id: string } & (
    { type: 'move'; move: TIntent } | { type: 'rematch' }
);
export type TRoomRequest =
    | TRoomCommand
    | { type: 'join' }
    | { type: 'watch'; cursor: string; game: number; tab: string; presence: TRoomPresence }
    | { type: 'react'; game: number; kind: TRoomReaction };
export const ROOM_ID = /^[A-Za-z0-9_-]{22}$/;
export function isRoomId(value: string) {
    return ROOM_ID.test(value);
}
