import { describe, expect, it } from 'vitest';
import type { TReplay, TReplayMove } from '../t-replay';
import { decodeReplay, encodeReplay } from './replay-codec';

/** Base64url кода реплея ↔ байты. Свои, а не экспорт из кодека: расширять его публичный
 *  API ради теста — значит открыть внутренности всем потребителям. Алфавит и отсутствие
 *  padding совпадают с `toBase64Url`/`fromBase64Url`. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const codeToBytes = (code: string): Uint8Array => {
    const out: number[] = [];
    let acc = 0;
    let bits = 0;
    for (const ch of code) {
        acc = (acc << 6) | B64.indexOf(ch);
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out.push((acc >> bits) & 0xff);
        }
    }
    return Uint8Array.from(out);
};
const bytesToCode = (bytes: Uint8Array): string => {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const b1 = bytes[i + 1] ?? 0;
        const b2 = bytes[i + 2] ?? 0;
        out += B64[b0 >> 2];
        out += B64[((b0 & 0x03) << 4) | (b1 >> 4)];
        if (i + 1 < bytes.length) out += B64[((b1 & 0x0f) << 2) | (b2 >> 6)];
        if (i + 2 < bytes.length) out += B64[b2 & 0x3f];
    }
    return out;
};

/** Формат URL-safe base64 без padding: только буквы, цифры, `-` и `_`. */
const URL_SAFE_PATTERN = /^[A-Za-z0-9_-]+$/;

const fire = (angle: number, power: number): TReplayMove => ({ kind: 'fire', angle, power });
const move = (delta: number): TReplayMove => ({ kind: 'move', delta });

/** Собирает запись боя с размером поля по умолчанию — размер тут не в фокусе. */
const battle = (seed: number | string, moves: TReplayMove[]): TReplay => ({
    seed,
    width: 800,
    height: 600,
    moves,
});

describe('encodeReplay / decodeReplay', () => {
    // Фиксированные ссылки из разных эпох. Текущий encodeReplay всегда пишет v5.
    it.each([
        [2, 'AgEAAjQyBQADIAD_agG_4AAAAAAAAAw'],
        [3, 'AwEAAjQyBQADIABIAHgA_2oBv-AAAAAAAAAM'],
        [4, 'BAEAAjQyBQADIABIAHgA_2oBv-AAAAAAAAAMAg'],
        [5, 'BQEAAjQyBQADIABIAHgA_2oBv-AAAAAAAAAMAg'],
    ] as const)('читает код v%i с прежними полем, манёвром, оружием и погодой', (version, code) => {
        const replay = decodeReplay(code);

        expect(replay).toStrictEqual({
            seed: '42',
            width: 1280,
            height: 800,
            ...(version >= 3 && { insets: { top: 72, bottom: 120 } }),
            moves: [
                { kind: 'move', delta: -150 },
                { kind: 'fire', angle: -0.5, power: 12, ...(version >= 4 && { weaponId: 2 }) },
            ],
            weather: version === 5,
        });
    });

    it('восстанавливает строковый seed и все ходы (round-trip)', () => {
        const replay = battle('daily-2026-07-19', [
            move(-150),
            fire(-Math.PI / 3, 12),
            move(150),
            fire(2.123456789012345, 1),
        ]);

        const decoded = decodeReplay(encodeReplay(replay));

        // `weather: true` — новая запись всегда v5 (эпоха погоды), см. докблок кодека.
        expect(decoded).toEqual({ ...replay, weather: true });
    });

    it('сохраняет числовой seed числом — иначе PRNG даст другую последовательность', () => {
        const replay = battle(1752873600123, [fire(1.5, 10)]);

        const decoded = decodeReplay(encodeReplay(replay));

        expect(decoded?.seed).toBe(1752873600123);
        expect(typeof decoded?.seed).toBe('number');
    });

    it('восстанавливает логический размер поля', () => {
        const decoded = decodeReplay(
            encodeReplay({ seed: 's', width: 1440, height: 810, moves: [fire(1.2, 9)] }),
        );

        expect(decoded?.width).toBe(1440);
        expect(decoded?.height).toBe(810);
    });

    it('восстанавливает инсеты safe-зоны (round-trip, v3)', () => {
        const replay: TReplay = {
            seed: 's',
            width: 390,
            height: 844,
            insets: { top: 140, bottom: 150 },
            moves: [fire(-0.9, 8), move(-150)],
        };

        expect(decodeReplay(encodeReplay(replay))).toEqual({ ...replay, weather: true });
    });

    it('округляет дробные инсеты до пикселя (рельеф целочислен)', () => {
        const decoded = decodeReplay(
            encodeReplay({
                seed: 's',
                width: 390,
                height: 844,
                insets: { top: 139.6, bottom: 150.2 },
                moves: [],
            }),
        );

        expect(decoded?.insets).toEqual({ top: 140, bottom: 150 });
    });

    it('нулевые инсеты кодируются версией 2 (без инсетов) — компактность и совместимость', () => {
        const withZero = encodeReplay({
            seed: 's',
            width: 800,
            height: 600,
            insets: { top: 0, bottom: 0 },
            moves: [fire(1, 5)],
        });
        const without = encodeReplay({ seed: 's', width: 800, height: 600, moves: [fire(1, 5)] });

        // Нулевые инсеты не отличают запись от записи без инсетов вовсе.
        expect(withZero).toBe(without);
        expect(decodeReplay(withZero)?.insets).toBeUndefined();
    });

    it('запись без инсетов (v2) декодируется без поля insets', () => {
        const decoded = decodeReplay(encodeReplay(battle('s', [fire(1, 5)])));

        expect(decoded).not.toBeNull();
        expect(decoded?.insets).toBeUndefined();
    });

    it('битые инсеты (отрицательные/NaN/Infinity) нормализуются в 0, не роняя кодек', () => {
        // Кодек трактует мусор как движок (`computeTerrainHeights` зажимает через
        // `normalizeInset`): отрицательный/битый инсет → 0, а не throw на assertInRange.
        const withGarbage = encodeReplay({
            seed: 's',
            width: 800,
            height: 600,
            insets: { top: -5, bottom: Number.NaN },
            moves: [fire(1, 5)],
        });
        const without = encodeReplay({ seed: 's', width: 800, height: 600, moves: [fire(1, 5)] });

        // Оба инсета обнулились → запись неотличима от записи без инсетов (v2).
        expect(withGarbage).toBe(without);
        expect(decodeReplay(withGarbage)?.insets).toBeUndefined();
    });

    it('битый инсет обнуляется, но валидный сосед сохраняется (v3)', () => {
        const decoded = decodeReplay(
            encodeReplay({
                seed: 's',
                width: 800,
                height: 600,
                insets: { top: -10, bottom: 200 },
                moves: [],
            }),
        );

        expect(decoded?.insets).toEqual({ top: 0, bottom: 200 });
    });

    it('только один непустой инсет тоже пишется (v3)', () => {
        const decoded = decodeReplay(
            encodeReplay({
                seed: 1,
                width: 800,
                height: 600,
                insets: { top: 0, bottom: 200 },
                moves: [],
            }),
        );

        expect(decoded?.insets).toEqual({ top: 0, bottom: 200 });
    });

    it('угол выстрела восстанавливается бит-в-бит (float64, без квантования)', () => {
        const angle = -2.7182818284590455;
        const decoded = decodeReplay(encodeReplay(battle('s', [fire(angle, 20)])));

        expect(decoded?.moves[0]).toEqual(fire(angle, 20));
    });

    it('кодирует бой без ходов', () => {
        const decoded = decodeReplay(encodeReplay(battle('empty', [])));

        expect(decoded).toEqual({ ...battle('empty', []), weather: true });
    });

    it('кодирует бой любой длины (500 ходов)', () => {
        const moves: TReplayMove[] = [];
        for (let i = 0; i < 500; i++) {
            moves.push(i % 2 === 0 ? fire(-Math.PI + i * 0.01, (i % 20) + 1) : move(i - 250));
        }

        const decoded = decodeReplay(encodeReplay(battle('long-battle', moves)));

        expect(decoded).toEqual({ ...battle('long-battle', moves), weather: true });
    });

    it('поддерживает seed с не-ASCII символами (UTF-8)', () => {
        const replay = battle('бой-дня-☀', [fire(0.5, 5)]);

        expect(decodeReplay(encodeReplay(replay))).toEqual({ ...replay, weather: true });
    });

    it('выдаёт URL-safe строку без padding', () => {
        const code = encodeReplay(
            battle('url-safety', [fire(-1.234, 18), move(-150), fire(0.001, 3)]),
        );

        expect(code).toMatch(URL_SAFE_PATTERN);
        expect(code).not.toContain('=');
    });

    it('возвращает null для пустой строки', () => {
        expect(decodeReplay('')).toBeNull();
    });

    it('возвращает null для строки с недопустимыми символами', () => {
        expect(decodeReplay('это не base64url!')).toBeNull();
    });

    it('возвращает null для обрезанного кода', () => {
        const code = encodeReplay(battle('cut', [fire(1.1, 10)]));

        expect(decodeReplay(code.slice(0, code.length - 4))).toBeNull();
    });

    it('возвращает null для неизвестной версии формата', () => {
        // 4 символа base64url «_wAA» = байты [255, 0, 0]: длины хватает, чтобы дойти
        // до сравнения версии (первый байт 255 ≠ текущей), — там и отсекается.
        expect(decodeReplay('_wAA')).toBeNull();
    });

    it('возвращает null для мусора, похожего на base64url', () => {
        expect(decodeReplay('AAAA')).toBeNull();
        expect(decodeReplay('abc')).toBeNull();
    });

    it('возвращает null для NaN/Infinity-угла из crafted-кода', () => {
        // Собираем валидный по структуре код руками: версия 2, числовой seed,
        // поле 800×600, один выстрел с angle = NaN (все биты float64 = 0xFF).
        const bytes = new Uint8Array([2, 0, ...new Array(8).fill(0)]);
        const view = new DataView(bytes.buffer);
        view.setFloat64(2, 42); // seed
        const tail = new Uint8Array(4 + 10);
        const tailView = new DataView(tail.buffer);
        tailView.setUint16(0, 800);
        tailView.setUint16(2, 600);
        tail[4] = 1; // тег fire
        tailView.setFloat64(5, NaN);
        tail[13] = 10; // power
        const full = new Uint8Array(bytes.length + tail.length);
        full.set(bytes);
        full.set(tail, bytes.length);
        // Кодируем в base64url тем же алфавитом, что и кодек.
        const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
        let code = '';
        for (let i = 0; i < full.length; i += 3) {
            const b0 = full[i];
            const b1 = full[i + 1] ?? 0;
            const b2 = full[i + 2] ?? 0;
            code += B64[b0 >> 2];
            code += B64[((b0 & 0x03) << 4) | (b1 >> 4)];
            if (i + 1 < full.length) code += B64[((b1 & 0x0f) << 2) | (b2 >> 6)];
            if (i + 2 < full.length) code += B64[b2 & 0x3f];
        }

        expect(decodeReplay(code)).toBeNull();
    });

    it('бросает RangeError при delta вне int16 — это баг записи, не данные', () => {
        expect(() => encodeReplay(battle('s', [move(40000)]))).toThrow(RangeError);
    });

    it('бросает RangeError при нецелой или отрицательной power', () => {
        expect(() => encodeReplay(battle('s', [fire(1, 3.5)]))).toThrow(RangeError);
        expect(() => encodeReplay(battle('s', [fire(1, -1)]))).toThrow(RangeError);
    });

    it('бросает RangeError для seed-строки длиннее 65535 байт', () => {
        expect(() => encodeReplay(battle('x'.repeat(70000), []))).toThrow(RangeError);
    });

    it('бросает RangeError при размере поля вне u16', () => {
        expect(() => encodeReplay({ seed: 's', width: 0, height: 600, moves: [] })).toThrow(
            RangeError,
        );
        expect(() => encodeReplay({ seed: 's', width: 800, height: 70000, moves: [] })).toThrow(
            RangeError,
        );
    });

    // Тип оружия в выстреле (issue #483): round-trip weaponId, совместимость v2/v3.
    it('восстанавливает тип оружия каждого выстрела (round-trip, v4)', () => {
        const replay = battle('mixed', [
            { kind: 'fire', angle: 0.1, power: 10, weaponId: 1 },
            move(150),
            { kind: 'fire', angle: -0.2, power: 8, weaponId: 3 },
            { kind: 'fire', angle: 0.3, power: 12 },
        ]);

        const decoded = decodeReplay(encodeReplay(replay));

        expect(decoded).toEqual({ ...replay, weather: true });
    });

    it('чисто фугасная запись (weaponId 0/отсутствует) остаётся без типа в ходах', () => {
        const withZero = battle('he', [{ kind: 'fire', angle: 0.5, power: 10, weaponId: 0 }]);
        const decoded = decodeReplay(encodeReplay(withZero));
        // weaponId 0 не пишется — декод даёт ход без поля (эквивалент фугаса).
        expect(decoded?.moves[0]).toEqual({ kind: 'fire', angle: 0.5, power: 10 });
    });

    it('запись без weaponId (до issue #483) читается как фугас, а не роняет декод', () => {
        // Старая v2-запись фугасами: у fire-ходов нет weaponId — так и остаётся.
        const decoded = decodeReplay(encodeReplay(battle('old', [fire(1.1, 10), fire(-0.4, 5)])));
        expect(decoded?.moves.every((m) => m.kind === 'fire' && m.weaponId === undefined)).toBe(
            true,
        );
    });

    it('бросает RangeError при weaponId вне диапазона типов', () => {
        expect(() =>
            encodeReplay(battle('s', [{ kind: 'fire', angle: 1, power: 10, weaponId: 99 }])),
        ).toThrow(RangeError);
    });

    // Версия как признак эпохи (#546/#547). Погода выводится из сида безусловно, поэтому
    // без этой развилки старые записи переигрывались бы по сегодняшним правилам: снег
    // множит ветер на 4/3, буря разворачивает его в середине боя — другие траектории и
    // другой исход примерно у четверти сидов. Тесты держат обе стороны развилки.
    describe('эпоха погоды — версия формата', () => {
        it('новая запись кодируется версией 5 и читается как «с погодой»', () => {
            const code = encodeReplay(battle('s', [fire(1, 5)]));
            // Первый байт кода — версия (см. раскладку в докблоке кодека).
            expect(codeToBytes(code)[0]).toBe(5);
            expect(decodeReplay(code)?.weather).toBe(true);
        });

        it('запись прошлой эпохи (v4) читается как «без погоды»', () => {
            const bytes = codeToBytes(encodeReplay(battle('s', [fire(1, 5)])));
            // Раскладка v5 совпадает с v4 — подменяем ТОЛЬКО номер версии, получая
            // байт-в-байт то, что записал бы прод до появления погоды.
            bytes[0] = 4;
            const decoded = decodeReplay(bytesToCode(bytes));
            expect(decoded, 'запись v4 обязана остаться читаемой').not.toBeNull();
            expect(decoded?.weather).toBe(false);
            expect(decoded?.moves).toEqual(battle('s', [fire(1, 5)]).moves);
        });
    });
});
