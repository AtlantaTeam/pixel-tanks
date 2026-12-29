import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '@/shared/lib/random';
import { pickBotReply } from './pick-bot-reply';
import { BOT_REPLIES } from '../bot-messages.data';
import { EBotReplyCategory } from '../t-bot-reply';

describe('pickBotReply', () => {
    it.each(Object.values(EBotReplyCategory))(
        'адаптирует шутки категории %s без изменения случайной последовательности',
        (category) => {
            const ru = createSeededRandom('4196');
            const en = createSeededRandom('4196');
            const expected = createSeededRandom('4196');
            expected();

            const original = pickBotReply(category, ru);
            const translated = pickBotReply(category, en, 'en');

            expect(translated.category).toBe(original.category);
            expect(translated.text).toMatch(/[a-z]/i);
            expect(translated.text).not.toMatch(/[а-яё]/i);
            const next = expected();
            expect(ru()).toBe(next);
            expect(en()).toBe(next);
        },
    );

    it('picks a reply from the requested category', () => {
        const random = createSeededRandom(1);

        const reply = pickBotReply(EBotReplyCategory.Happy, random);

        expect(reply.category).toBe(EBotReplyCategory.Happy);
        expect(BOT_REPLIES).toContainEqual(reply);
    });

    it('is deterministic for the same seed', () => {
        const reply1 = pickBotReply(EBotReplyCategory.Angry, createSeededRandom('battle-1'));
        const reply2 = pickBotReply(EBotReplyCategory.Angry, createSeededRandom('battle-1'));

        expect(reply1).toEqual(reply2);
    });

    it('can produce different replies across draws from the same random stream', () => {
        const random = createSeededRandom(7);
        const seen = new Set<string>();

        for (let i = 0; i < 20; i++) {
            seen.add(pickBotReply(EBotReplyCategory.Angry, random).text);
        }

        expect(seen.size).toBeGreaterThan(1);
    });

    it('throws for a category with no replies instead of returning undefined', () => {
        const emptyCategory = 'nonexistent' as EBotReplyCategory;

        expect(() => pickBotReply(emptyCategory, createSeededRandom(1))).toThrow(/Нет реплик/);
    });

    it('clamps the index when random() returns exactly 1 (never undefined)', () => {
        const alwaysOne = (() => 1) as ReturnType<typeof createSeededRandom>;

        const reply = pickBotReply(EBotReplyCategory.Happy, alwaysOne);

        expect(reply).toBeDefined();
        expect(reply.category).toBe(EBotReplyCategory.Happy);
    });
});
