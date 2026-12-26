import { describe, expect, it, vi } from 'vitest';
import { KidsGame, SURPRISES, shotHeight, tankSize, dune, PLAYER_X, FRIEND_X } from './kids-game';
import { TogetherGame } from './together-game';
import {
    BOARD_MS,
    HATCH_MS,
    GIFT_MS,
    JOURNEYS,
    REPLY_MS,
    STORY_MS,
    WONDER_MS,
    Toy,
} from './playroom';

describe('Игрушки и путешествия', () => {
    it('вход определяет первую историю и редких гостей без привязки к часам или частоте отрисовки', () => {
        const first = new Set<string>();
        const wonders = new Set<string>();
        let lucky = 0;
        for (let seed = 0; seed < 100; seed++) {
            const { room } = new KidsGame(seed);
            first.add(room.journey);
            if (room.wonder) {
                lucky++;
                wonders.add(room.wonder);
            }
        }
        expect(first).toEqual(new Set(JOURNEYS));
        expect(wonders).toEqual(new Set(['starTrain', 'balloonParade']));
        expect(lucky).toBeGreaterThan(10);
        expect(lucky).toBeLessThan(40);
    });

    it('путешествие продолжится само, сколько бы раз ни ткнули. После подарка ждёт ребёнка', () => {
        const cue = vi.fn();
        const game = new KidsGame(8, cue);
        const { room } = game;
        const first = room.journey;
        room.update(15000);
        expect(cue).not.toHaveBeenCalled();
        room.touch(50, 80, 16000);
        for (const t of [50, HATCH_MS, HATCH_MS + 90, BOARD_MS, BOARD_MS + 90, GIFT_MS]) {
            room.touch(40, 100, 16000 + t);
            room.update(16000 + t);
        }
        expect(room.storyAt).toBe(16000);
        expect(cue).toHaveBeenCalledTimes(4);
        expect(new Set(cue.mock.calls.map(([name]) => name)).size).toBe(4);
        room.update(95000);
        expect(room.journey).toBe(first);
        room.touch(30, 30, 96000);
        expect(room.journey).not.toBe(first);
    });

    it('редкое чудо приходит один раз, не прерывает гостя и не перезапускается пальцами', () => {
        const cue = vi.fn();
        const room = new KidsGame(1, cue).room;
        expect(room.wonder).toBeDefined();
        room.touch(20, 20, 0);
        room.touch(20, 20, STORY_MS - 1);
        expect(room.wonderAt).toBe(Infinity);
        room.touch(20, 20, STORY_MS);
        room.touch(20, 20, STORY_MS + WONDER_MS - 1);
        expect(room.wonderAt).toBe(STORY_MS);
        expect(room.storyAt).toBe(0);
        room.touch(20, 20, STORY_MS + WONDER_MS);
        room.touch(20, 20, 2 * STORY_MS + WONDER_MS);
        expect(room.storyAt).toBe(2 * STORY_MS + WONDER_MS);
        expect(cue.mock.calls.filter(([name]) => name === room.wonder)).toHaveLength(1);
    });

    it('под пальцем отвечает видимый предмет, у него три разных ответа. Скрытый больше не отвечает', () => {
        const room = new KidsGame(8).room;
        const top = new Toy();
        room.place(room.butterfly, 50, 200, 15);
        room.place(top, 50, 200, 22);
        const replies = new Set<number>();
        for (let i = 0; i < 30; i++) {
            const last = top.reply;
            room.touch(68, 210, 40 + i);
            expect(top.reply).not.toBe(last);
            replies.add(top.reply);
        }
        expect(replies.size).toBe(3);
        expect(room.butterfly.touched).toBe(-Infinity);
        room.beginFrame();
        room.touch(50, 200, 100);
        expect(top.touched).toBe(69);
    });

    it('три посещения цветка зовут разных друзей. Тычок в подарок даёт ответ до смены истории', () => {
        const game = new KidsGame(8);
        game.start(5, 0);
        const { room } = game;
        room.place(room.bud, 201, 400, 48);
        const items = [0, 1, 2].map((n) => game.fire(190, 394, 390, 844, 200 * n)!.surprise);
        expect(new Set(items)).toEqual(new Set(['bee', 'chick', 'balloon']));
        room.place(room.reward, 230, 735, 22);
        room.touch(230, 735, STORY_MS);
        room.update(STORY_MS + REPLY_MS - 1);
        expect(room.storyAt).toBe(0);
        expect(room.reward.touched).toBe(STORY_MS);
        room.update(STORY_MS + REPLY_MS);
        expect(room.storyAt).toBe(STORY_MS + REPLY_MS);
    });

    it('у двух пилотов на Луне свои сопла и свои пальцы, история и часы общие', () => {
        const game = new KidsGame(14);
        game.rockets = true;
        game.start(5, 0);
        const team = new TogetherGame(game);
        const left = team.press(7, 120, 110, 390, 844, 100)!;
        const right = team.press(6, 375, 723, 390, 844, 100)!;
        expect(game.room.storyAt).toBe(100);
        expect(team.magicAt).toBe(100);
        expect(left.fromX).toBeLessThan(0.5);
        expect(right.fromX).toBeGreaterThan(0.5);
        expect(
            Math.atan2(
                (right.toY - right.fromY - 4 * right.lift) * 844,
                (right.fromX - right.toX) * 390,
            ),
        ).toBeCloseTo(team.players[1].angle);
        expect(shotHeight(left, 1) * 844).toBeCloseTo(110);
        expect(shotHeight(right, 1) * 844).toBeCloseTo(723);
        expect(left.surprise).not.toBe(right.surprise);
        const items = Array.from(
            { length: 80 },
            (_, i) => team.press(i + 10, 100, 200, 390, 844, 270 + i)!.surprise,
        );
        expect(new Set(items)).toEqual(new Set(SURPRISES));
        expect(items.slice(1).every((s, i) => s !== items[i])).toBe(true);
        const at = game.room.storyAt;
        expect(team.press(8, 320, 400, 390, 844, game.deadline)).toBeUndefined();
        expect(game.room.storyAt).toBe(at);
    });

    it('пуск идёт от носа ракеты, попадание в верхнюю часть второй радует, ответа выстрелом нет', () => {
        const game = new KidsGame(14);
        game.rockets = true;
        game.start(5, 0);
        const size = tankSize(390, 844);
        const shot = game.fire(390 * FRIEND_X, dune(FRIEND_X) * 844 - size, 390, 844, 110)!;
        expect(shot.hit).toBe(true);
        expect(shot.fromX * 390).toBeCloseTo(390 * PLAYER_X + Math.cos(game.angle) * size * 0.56);
        expect(shot.fromY * 844).toBeCloseTo(
            844 * dune(PLAYER_X) - size * 0.58 + Math.sin(game.angle) * size * 0.56,
        );
        game.update(110 + shot.duration + 435);
        expect(game.friendMotion(110 + shot.duration + 435, 'hop')).toBe(1);
        expect(game.lastShot).toBe(110);
    });
});
