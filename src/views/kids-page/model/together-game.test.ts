import { describe, expect, it } from 'vitest';
import { KidsGame, SLEEP_MS } from './kids-game';
import {
    BLOOM_MS,
    CATCH_MS,
    GUIDE_MS,
    MAGIC_MS,
    TOSS_MS,
    TogetherGame,
    growth,
    guiding,
} from './together-game';

function start() {
    const game = new KidsGame();
    game.start(5, 0);
    const team = new TogetherGame(game);
    return { game, team };
}

describe('Две половины одного поля', () => {
    it.each([
        [390, 844],
        [844, 390],
        [1024, 768],
        [768, 1024],
    ])('два одновременных запуска идут от своих машин к своим пальцам на %i×%i', (w, h) => {
        const { team } = start();
        const a = team.press(8, w * 0.4, h * 0.21, w, h, 4)!;
        const b = team.press(2, w * 0.6, h * 0.87, w, h, 4)!;
        expect(a.start).toBe(b.start);
        expect(a.fromX).toBeLessThan(0.5);
        expect(b.fromX).toBeGreaterThan(0.5);
        expect(a.toX * w).toBeCloseTo(w * 0.4, 8);
        expect(a.toY * h).toBeCloseTo(h * 0.21, 8);
        expect(b.toX * w).toBeCloseTo(w * 0.6, 8);
        expect(b.toY * h).toBeCloseTo(h * 0.87, 8);
        expect(team.players[0].angle).not.toBe(team.players[1].angle);
        const angle = team.players[1].angle;
        for (let i = 0; i < 80; i++) team.press(i + 20, 0, h, w, h, 7 + i);
        expect(b.start).toBe(4);
        expect(team.players[1].angle).toBe(angle);
        expect(team.magicAt).toBe(4);
    });

    it('для сюрприза нужны разные стороны и реальное перекрытие касаний', () => {
        const { team } = start();
        team.press(4, 110, 110, 390, 844, 200);
        team.press(8, 180, 120, 390, 844, 200);
        team.move(8, 330, 200, 390, 844);
        expect(team.players[1].firedAt).toBe(-Infinity);
        team.cancel();
        team.press(4, 330, 240, 390, 844, 240);
        expect(team.magicAt).toBe(-Infinity);
        // Старший может придержать палец и подождать.
        team.press(3, 62, 262, 390, 844, 1990);
        expect(team.magicAt).toBe(1990);
        team.release(3);
        team.press(1, 42, 256, 390, 844, 2000 + MAGIC_MS);
        expect(team.magicAt).toBe(1990);
        team.cancel();
        team.press(1, 90, 90, 390, 844, 2200 + MAGIC_MS);
        team.press(2, 195, 90, 390, 844, 2201 + MAGIC_MS);
        expect(team.magicAt).toBe(2201 + MAGIC_MS);
    });

    it('мяч можно отправить справа и поймать заранее. При повороте он идёт к той же руке', () => {
        const { team } = start();
        team.press(2, 320, 460, 390, 844, 0);
        team.release(2);
        expect(team.position(0, 390, 844, false)!.x).toBeGreaterThan(195);
        team.press(3, 48, 420, 390, 844, 350);
        expect(team.returning).toBe(true);
        expect(team.position(TOSS_MS / 2, 844, 390, false)!.x).toBeCloseTo(422);
        team.update(TOSS_MS);
        expect(team.players[0].caughtAt).toBe(TOSS_MS);
        const x = team.position(TOSS_MS, 844, 390, false)!.x;
        expect(x).toBeLessThan(422);
        team.update(TOSS_MS + CATCH_MS);
        expect(team.position(TOSS_MS + CATCH_MS, 844, 390, false)!.x).toBe(x);
        team.update(2 * TOSS_MS + CATCH_MS);
        expect(team.players[1].caughtAt).toBe(2 * TOSS_MS + CATCH_MS);
        expect(team.position(9990, 844, 390, false)!.x).toBeGreaterThan(422);
    });

    it('цветок сохраняет вклад одной стороны до полива с другой, после цветения растёт новый', () => {
        const { team } = start();
        for (let i = 0; i < 8; i++) team.press(i, 68, 300, 390, 844, 1000 + i * 200);
        team.update(30000);
        const [left, right] = team.players;
        expect(growth(left, 30000)).toBe(1);
        expect(growth(right, 30000)).toBe(0);
        expect(team.bloomAt).toBe(Infinity);
        team.press(15, 340, 350, 390, 844, 31000);
        team.press(16, 310, 550, 390, 844, 32000);
        expect(team.bloomAt).toBeGreaterThan(32000);
        expect(growth(right, 34000)).toBe(1);
        team.update(team.bloomAt + BLOOM_MS);
        expect(growth(left, 48000) + growth(right, 48000)).toBe(0);
    });

    it('ведущий палец подсказывает зеркальную точку. Отмена и сон убирают следы касаний', () => {
        const { game, team } = start();
        team.press(1, 70, 200, 390, 844, 0);
        team.move(1, 97, 420, 390, 844);
        expect(guiding(team.players[0], GUIDE_MS)).toBe(true);
        team.press(2, 293, 420, 390, 844, 700);
        expect(team.players[1].starAt).toBe(700);
        team.release(1);
        expect(team.players[0].lightX).toBe(0);
        team.update(game.deadline);
        expect(team.players[1].lightY).toBe(0);
        expect(team.press(3, 81, 210, 390, 844, game.deadline)).toBeUndefined();
        game.update(game.deadline + SLEEP_MS);
        expect(game.shots.every((s) => !s.toX && !s.toY)).toBe(true);
    });
});
