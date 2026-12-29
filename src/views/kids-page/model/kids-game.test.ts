import { describe, expect, it } from 'vitest';
import {
    KidsGame,
    craterScale,
    dune,
    FRIEND_X,
    HEAL_MS,
    MINUTES,
    PLAYER_X,
    shotHeight,
    SLEEP_MS,
    SURPRISES,
    tankSize,
} from './kids-game';

describe('Игра без счёта и ходов', () => {
    it.each(MINUTES)('игра длится %i минут без автоматического продления', (minutes) => {
        const game = new KidsGame();
        expect(game.fire(4, 4, 390, 844, 0)).toBeUndefined();
        game.start(minutes, 100);
        const end = minutes * 60000 + 100;
        expect(game.fire(5, 6, 390, 844, end - 1)).toBeDefined();
        game.start(15, end - 1);
        expect(game.fire(5, 6, 390, 844, end)).toBeUndefined();
        expect(game.fire(5, 6, 390, 844, end + SLEEP_MS)).toBeUndefined();
        game.update(end + SLEEP_MS);
        expect(game.shots.every((s) => s.toX === 0 && s.toY === 0)).toBe(true);
    });

    it.each([
        [390, 844, 1, 1],
        [390, 844, 389, 843],
        [768, 1024, 305, 832],
        [768, 1024, 767, 1],
    ])('доводит шарик до самого касания на %i×%i', (w, h, x, y) => {
        const game = new KidsGame();
        game.start(10, 0);
        const shot = game.fire(x, y, w, h, 34)!;
        expect(shotHeight(shot, 0)).toBe(shot.fromY);
        expect(shotHeight(shot, 1) * h).toBeCloseTo(y);
        expect(shot.toX * w).toBeCloseTo(x);
        expect(shotHeight(shot, 0.5)).toBeLessThan((shot.fromY + shot.toY) / 2);
        expect(
            Math.atan2((shot.toY - shot.fromY - 4 * shot.lift) * h, (shot.toX - shot.fromX) * w),
        ).toBeCloseTo(game.angle);
    });

    it('не принимает некорректное касание или нулевой размер', () => {
        const game = new KidsGame();
        game.start(5, 0);
        expect(game.fire(NaN, 4, 100, 100, 40)).toBeUndefined();
        expect(game.fire(20, 40, 0, 100, 50)).toBeUndefined();
        expect(game.fire(20, 40, 300, 0, 50)).toBeUndefined();
        expect(game.fire(20, 40, 300, Infinity, 50)).toBeUndefined();
        expect(game.lastShot).toBe(-Infinity);
    });

    it('все пальцы стреляют одновременно, сюрпризы чередуются даже после оборота пула', () => {
        const game = new KidsGame();
        game.start(5, 10);
        const first = Array.from({ length: 5 }, (_, i) => game.fire(30 * i, 190, 390, 844, 20)!);
        expect(new Set(first).size).toBe(5);
        expect(first.slice(1).every((s, i) => s.surprise !== first[i].surprise)).toBe(true);
        const afterFlower = new Set<string>();
        const seen = new Set<string>();
        const poolSize = game.shots.length;
        let last = first.at(-1)!.surprise;
        for (let i = 0; i < 2000; i++) {
            const item = game.fire(109, 236, 390, 844, 20 + i)!;
            expect(item.surprise).not.toBe(last);
            seen.add(item.surprise);
            if (last === 'flower') afterFlower.add(item.surprise);
            last = item.surprise;
        }
        expect(seen).toEqual(new Set(SURPRISES));
        expect(afterFlower.size).toBe(SURPRISES.length - 1);
        expect(game.shots.length).toBe(poolSize);
        game.update(12000);
        expect(game.shots.every((s) => s.toX === 0 && s.toY === 0)).toBe(true);
    });

    it('друг реагирует в момент попадания, другой палец не прерывает прыжок', () => {
        const game = new KidsGame();
        game.start(5, 0);
        const x = FRIEND_X * 390,
            y = dune(FRIEND_X) * 844;
        const shot = game.fire(x, y - 20, 390, 844, 0)!;
        game.fire(385, 150, 390, 844, 0);
        game.update(shot.duration - 1);
        expect(game.reaction).not.toBe('hop');
        game.update(shot.duration + 435);
        expect(game.friendMotion(shot.duration + 435, 'hop')).toBe(1);
        expect(game.fire(x, y - 75, 390, 844, shot.duration + 435)?.hit).toBe(true);
        expect(game.friendMotion(shot.duration + 900, 'hop')).toBe(0);
    });

    it('на промах друг машет или прячется и не отвечает выстрелом', () => {
        const game = new KidsGame();
        game.start(5, 0);
        game.fire(10, 590, 390, 844, 10);
        game.update(850);
        expect(game.reaction).toBe('wave');
        game.fire(105, 490, 390, 844, 1000);
        game.update(1430);
        expect(game.reaction).toBe('peek');
        expect(game.lastShot).toBe(1000);
    });

    it('земля плавно возвращается в исходное состояние', () => {
        expect(craterScale(-1)).toBe(0);
        expect(craterScale(100)).toBeGreaterThan(0);
        expect(craterScale(500)).toBe(1);
        expect(craterScale(HEAL_MS - 1)).toBeGreaterThan(0);
        expect(craterScale(HEAL_MS)).toBe(0);
        expect(craterScale(HEAL_MS + 1)).toBe(0);
        expect(dune(PLAYER_X)).toBeLessThan(dune(0.5));
        expect(tankSize(390, 844)).toBeGreaterThan(64);
    });
});
