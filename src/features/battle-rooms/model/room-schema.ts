import * as z from 'zod/mini';
import { ROOM_REACTIONS, type TCreateRoom, type TRoomRequest } from '@/entities/rooms';
import { WORLDS } from '@/shared/model';
import { POWER_MIN, POWER_MAX } from '@/shared/config';

export const CREATE_ROOM = z.strictObject({
    mode: z.enum(['team', 'duel']),
    assist: z.tuple([z.boolean(), z.boolean()]),
    world: z.enum(WORLDS),
}) satisfies z.ZodMiniType<TCreateRoom>;
const id = z.string().check(z.regex(/^[a-f0-9]{32}$/));
const game = z.int().check(z.gte(1), z.lte(1_000_000));
const receipt = { game, id, seq: z.int().check(z.gte(0), z.lte(22)) };
const move = z.union([
    z.strictObject({ kind: z.literal('move'), delta: z.literal([-150, 150]) }),
    z.strictObject({
        kind: z.literal('fire'),
        slot: z.int().check(z.gte(0), z.lte(6)),
        angle: z.number().check(z.gte(-2 * Math.PI), z.lte(2 * Math.PI)),
        power: z.int().check(z.gte(POWER_MIN), z.lte(POWER_MAX)),
    }),
]);
export const ROOM_REQUEST = z.union([
    z.strictObject({ type: z.literal('join') }),
    z.strictObject({
        type: z.literal('watch'),
        game,
        tab: id,
        cursor: z.string().check(z.regex(/^[A-Za-z0-9:._-]{0,112}$/)),
        presence: z.enum(['here', 'away', 'aim']),
    }),
    z.strictObject({ ...receipt, type: z.literal('move'), move }),
    z.strictObject({ ...receipt, type: z.literal('rematch') }),
    z.strictObject({ type: z.literal('react'), game, kind: z.enum(ROOM_REACTIONS) }),
]) satisfies z.ZodMiniType<TRoomRequest>;
