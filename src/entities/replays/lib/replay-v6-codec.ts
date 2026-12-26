import * as z from 'zod/mini';
import { BOT_LEVELS, WEAPON_KIND_ORDER, type TBattleBuild, type TCoords } from '@/shared/model';
import {
    DAILY_SEED_PATTERN,
    MOVE_BUDGET,
    POWER_MAX,
    POWER_MIN,
    MAX_REPLAY_SEED_BYTES,
    MIN_BATTLE_SIZE,
    MAX_BATTLE_SIZE,
} from '@/shared/config';
import type { TReplay } from '../t-replay';
import type { TReplayMoveV6, TReplayV6, TStockSlot } from '../t-replay-v6';
import { decodeReplay, encodeReplay, fromBase64Url, toBase64Url } from './replay-codec';

const MAX_BYTES = 3072;
const MAX_SLOTS = 16;
const MAX_MOVES = 64;
const MAX_POINTS = 64;
const MODES = ['standard', 'daily', 'workshop'] as const;
const DRONE = 128;
const COVER = 129;
const BUILD = 255;
const PAYLOAD = z.enum(['fire', 'blast', 'earth', 'ice', 'sticky']);
const APPEARANCE = {
    version: z.literal(1),
    name: z.string().check(z.minLength(1), z.maxLength(32)),
    color: z.string().check(z.regex(/^#[0-9a-f]{6}$/i)),
};
const BUILD_SCHEMA = z.union([
    z.strictObject({
        ...APPEARANCE,
        kind: z.literal('weapon'),
        parts: z.strictObject({
            body: z.enum(['light', 'heavy', 'bundle', 'drill']),
            payload: PAYLOAD,
            trick: z.enum(['none', 'bounce', 'split', 'delay', 'aftershock']),
        }),
    }),
    z.strictObject({
        ...APPEARANCE,
        kind: z.literal('drone'),
        parts: z.strictObject({
            body: z.enum(['light', 'heavy']),
            cargo: PAYLOAD,
            behavior: z.enum(['hover', 'dive', 'bypass', 'guard']),
        }),
    }),
    z.strictObject({
        ...APPEARANCE,
        kind: z.literal('cover'),
        parts: z.strictObject({
            shape: z.enum(['bank', 'bunker', 'net']),
            material: z.enum(['earth', 'armor', 'ice', 'spring']),
        }),
    }),
]) satisfies z.ZodMiniType<TBattleBuild>;

function requireValid(condition: boolean): asserts condition {
    if (!condition) throw new RangeError('Недопустимая запись боя v6');
}

/**
 * v6: [формат, правила, режим, уровень] u8, типизированный сид, поле и инсеты u16,
 * два списка начальных слотов, затем число ходов и ходы. Выстрел всегда содержит
 * слот, угол float64 и силу. Неявного фугаса в этом формате нет.
 */
export function encodeReplayV6(replay: TReplayV6): string {
    const bytes = new Uint8Array(MAX_BYTES);
    const view = new DataView(bytes.buffer);
    let offset = 0;
    function byte(n: number) {
        requireValid(Number.isInteger(n) && n >= 0 && n <= 255);
        view.setUint8(offset++, n);
    }
    function word(n: number) {
        requireValid(Number.isInteger(n) && n >= 0 && n <= 65535);
        view.setUint16(offset, n);
        offset += 2;
    }
    function real(n: number) {
        requireValid(Number.isFinite(n));
        view.setFloat64(offset, n);
        offset += 8;
    }
    function text(value: string) {
        const data = new TextEncoder().encode(value);
        word(data.length);
        bytes.set(data, offset);
        offset += data.length;
    }
    function point(at: TCoords) {
        word(at.x);
        word(at.y);
    }
    byte(replay.version);
    byte(replay.rulesVersion);
    byte(MODES.indexOf(replay.mode));
    byte(replay.botLevel);
    if (typeof replay.seed === 'number') {
        byte(0);
        real(replay.seed);
    } else {
        byte(1);
        text(replay.seed);
    }
    word(replay.width);
    word(replay.height);
    word(replay.insets.top);
    word(replay.insets.bottom);
    for (const slots of [replay.arsenal.player, replay.arsenal.enemy]) {
        byte(slots.length);
        for (const slot of slots) {
            if (typeof slot === 'string') byte(WEAPON_KIND_ORDER.indexOf(slot));
            else if ('parts' in slot) {
                byte(BUILD);
                text(JSON.stringify(BUILD_SCHEMA.parse(slot)));
            } else {
                byte(slot.kind === 'drone' ? DRONE : COVER);
                byte(slot.index);
            }
        }
    }
    byte(replay.moves.length);
    for (const move of replay.moves) {
        switch (move.kind) {
            case 'move':
                byte(0);
                requireValid(Number.isInteger(move.delta) && Math.abs(move.delta) <= 4096);
                view.setInt16(offset, move.delta);
                offset += 2;
                break;
            case 'fire':
                byte(1);
                byte(move.slot);
                real(move.angle);
                byte(move.power);
                break;
            case 'drone':
                byte(2);
                byte(move.slot);
                byte(move.path.length);
                for (const at of move.path) point(at);
                break;
            case 'cover':
                byte(3);
                byte(move.slot);
                point(move.at);
                break;
        }
    }
    const code = toBase64Url(bytes.subarray(0, offset));
    // Применяем те же ограничения и к новым ссылкам, что к входящим.
    requireValid(decodeReplayV6(code) !== null);
    return code;
}

export function decodeReplayV6(code: string): TReplayV6 | null {
    if (typeof code !== 'string' || code.length > (MAX_BYTES * 4) / 3) return null;
    const bytes = fromBase64Url(code);
    if (!bytes || toBase64Url(bytes) !== code) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    const byte = () => view.getUint8(offset++);
    function word() {
        const n = view.getUint16(offset);
        offset += 2;
        return n;
    }
    function real() {
        const n = view.getFloat64(offset);
        offset += 8;
        requireValid(Number.isFinite(n));
        return n;
    }
    function text(limit: number) {
        const length = word();
        requireValid(length > 0 && length <= limit && offset + length <= view.byteLength);
        const result = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
            bytes!.subarray(offset, offset + length),
        );
        offset += length;
        return result;
    }

    try {
        requireValid(byte() === 6);
        const rulesVersion = byte();
        requireValid(rulesVersion === 1 || rulesVersion === 2);
        const mode = MODES[byte()];
        const botLevel = byte();
        requireValid(!!mode && BOT_LEVELS.some((level) => level === botLevel));
        const seedType = byte();
        requireValid(seedType <= 1);
        const seed = seedType === 0 ? real() : text(MAX_REPLAY_SEED_BYTES);
        const width = word();
        const height = word();
        const insets = { top: word(), bottom: word() };
        requireValid(
            width >= MIN_BATTLE_SIZE &&
                width <= MAX_BATTLE_SIZE &&
                height >= MIN_BATTLE_SIZE &&
                height <= MAX_BATTLE_SIZE &&
                insets.top + insets.bottom < height,
        );
        function readSlots(custom: boolean): TStockSlot[] | (TStockSlot | TBattleBuild)[] {
            const count = byte();
            requireValid(count > 0 && count <= MAX_SLOTS);
            const slots: (TStockSlot | TBattleBuild)[] = [];
            for (let i = 0; i < count; i++) {
                const tag = byte();
                if (tag < WEAPON_KIND_ORDER.length) slots.push(WEAPON_KIND_ORDER[tag]);
                else if (tag === DRONE || tag === COVER)
                    slots.push({ kind: tag === DRONE ? 'drone' : 'cover', index: byte() });
                else {
                    requireValid(custom && tag === BUILD);
                    slots.push(BUILD_SCHEMA.parse(JSON.parse(text(512))));
                }
            }
            return slots;
        }
        const player = readSlots(mode === 'workshop');
        const enemy = readSlots(mode === 'workshop');
        const count = byte();
        requireValid(count <= MAX_MOVES);
        const moves: TReplayMoveV6[] = [];
        function point() {
            const x = word();
            const y = word();
            requireValid(x < width && y < height);
            return { x, y };
        }
        for (let i = 0; i < count; i++) {
            const tag = byte();
            if (tag === 0) {
                const delta = view.getInt16(offset);
                offset += 2;
                requireValid(delta !== 0 && Math.abs(delta) <= 4096);
                moves.push({ kind: 'move', delta });
                continue;
            }
            const slot = byte();
            const item = player[slot];
            requireValid(item !== undefined);
            const kind = typeof item === 'string' ? 'weapon' : item.kind;
            if (tag === 1 && kind === 'weapon') {
                const angle = real();
                const power = byte();
                requireValid(
                    Math.abs(angle) <= Math.PI * 2 && power >= POWER_MIN && power <= POWER_MAX,
                );
                moves.push({ kind: 'fire', slot, angle, power });
            } else if (tag === 2 && kind === 'drone') {
                const size = byte();
                requireValid(size > 0 && size <= MAX_POINTS);
                const path: [TCoords, ...TCoords[]] = [point()];
                while (path.length < size) path.push(point());
                moves.push({ kind: 'drone', slot, path });
            } else if (tag === 3 && kind === 'cover') {
                moves.push({ kind: 'cover', slot, at: point() });
            } else return null;
        }
        requireValid(
            offset === bytes.length && (botLevel === 1 || botLevel === 3 || botLevel === 5),
        );
        const data = {
            version: 6 as const,
            width,
            height,
            insets,
            moves,
        };
        if (mode === 'workshop') {
            requireValid(rulesVersion === 2);
            return { ...data, mode, seed, botLevel, rulesVersion, arsenal: { player, enemy } };
        }
        // readSlots(false) отвергает сборки до разбора их содержимого.
        const arsenal = { player: player as TStockSlot[], enemy: enemy as TStockSlot[] };
        if (rulesVersion === 1) {
            requireValid(botLevel === 1);
            const classic = [...WEAPON_KIND_ORDER, WEAPON_KIND_ORDER[0]];
            for (const slots of [player, enemy]) {
                requireValid(
                    slots.length === classic.length &&
                        slots.every((item, i) => item === classic[i]),
                );
            }
            const spent = new Set<number>();
            let maneuvers = 0;
            for (const move of moves) {
                if (move.kind === 'move') {
                    requireValid(Math.abs(move.delta) === 150 && ++maneuvers <= MOVE_BUDGET);
                } else {
                    requireValid(move.kind === 'fire' && !spent.has(move.slot));
                    spent.add(move.slot);
                }
            }
            requireValid(spent.size > 0);
        }
        if (mode === 'daily') {
            requireValid(
                botLevel === 1 && typeof seed === 'string' && DAILY_SEED_PATTERN.test(seed),
            );
            return { ...data, mode, seed, botLevel, rulesVersion, arsenal };
        }
        if (rulesVersion === 1) return { ...data, mode, seed, botLevel: 1, rulesVersion, arsenal };
        return { ...data, mode, seed, botLevel, rulesVersion, arsenal };
    } catch {
        // Обрезанные поля DataView, неизвестные теги и мусор в UTF-8/JSON отклоняем.
        return null;
    }
}

export const encodeBattleReplay = (replay: TReplay | TReplayV6) =>
    replay.version === 6 ? encodeReplayV6(replay) : encodeReplay(replay);

export function decodeBattleReplay(code: string): TReplay | TReplayV6 | null {
    if (typeof code !== 'string') return null;
    const prefix = fromBase64Url(code.slice(0, 4));
    return prefix?.[0] === 6 ? decodeReplayV6(code) : decodeReplay(code);
}
