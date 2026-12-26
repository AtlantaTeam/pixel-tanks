import { describe, it, expect } from 'vitest';
import { BOT_REPLIES, BOT_REPLIES_BY_LOCALE } from './bot-messages.data';
import { EBotReplyCategory } from './t-bot-reply';

describe('bot-messages', () => {
    it('каждой реплике соответствует английская реплика той же категории', () => {
        const english = BOT_REPLIES_BY_LOCALE.en;
        expect(english).toHaveLength(BOT_REPLIES.length);
        BOT_REPLIES.forEach((reply, index) => {
            expect(english[index].category).toBe(reply.category);
            expect(reply.text).not.toMatch(/\p{Script=Latin}/u);
            expect(english[index].text).toMatch(/[a-z]/i);
            expect(english[index].text).not.toMatch(/\p{Script=Cyrillic}/u);
            expect(english[index].text).not.toBe(reply.text);
        });
    });

    it('has at least 15 replies', () => {
        expect(BOT_REPLIES.length).toBeGreaterThanOrEqual(15);
    });

    it('has sarcasm category replies', () => {
        const sarcasm = BOT_REPLIES.filter((r) => r.category === EBotReplyCategory.Sarcasm);
        expect(sarcasm.length).toBeGreaterThan(0);
    });

    it('has happy category replies', () => {
        const happy = BOT_REPLIES.filter((r) => r.category === EBotReplyCategory.Happy);
        expect(happy.length).toBeGreaterThan(0);
    });

    it('has angry category replies', () => {
        const angry = BOT_REPLIES.filter((r) => r.category === EBotReplyCategory.Angry);
        expect(angry.length).toBeGreaterThan(0);
    });

    it('all replies have text and category', () => {
        BOT_REPLIES.forEach((reply) => {
            expect(reply.text).toBeTruthy();
            expect(reply.text.length).toBeGreaterThan(0);
            expect(Object.values(EBotReplyCategory)).toContain(reply.category);
        });
    });
});
