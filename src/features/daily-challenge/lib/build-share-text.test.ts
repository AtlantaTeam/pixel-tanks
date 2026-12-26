import { describe, expect, it } from 'vitest';
import { buildDailyShareText } from './build-share-text';

describe('buildDailyShareText', () => {
    it('includes the score in the share text', () => {
        const { text } = buildDailyShareText({
            points: 42,
            seed: 'daily-2026-07-19',
            origin: 'https://example.com',
        });
        expect(text).toContain('42');
    });

    it('declines the points word correctly (42 очка, 1 очко, 5 очков)', () => {
        const build = (points: number) =>
            buildDailyShareText({ points, seed: 'daily-2026-07-19', origin: 'https://x' }).text;
        expect(build(42)).toContain('42 очка');
        expect(build(1)).toContain('1 очко');
        expect(build(5)).toContain('5 очков');
    });

    it('builds a URL pointing to the game with the given seed', () => {
        const { url } = buildDailyShareText({
            points: 0,
            seed: 'daily-2026-07-19',
            origin: 'https://example.com',
        });
        expect(url).toBe('https://example.com/game?seed=daily-2026-07-19');
    });

    it('приглашение из классики сохраняет старые правила даже после смены вида по умолчанию', () => {
        const { url } = buildDailyShareText({
            points: 90,
            seed: 'daily-2026-07-19',
            origin: 'https://example.com',
            wow: false,
        });
        expect(new URL(url).searchParams.get('look')).toBe('classic');
    });

    it('returns a non-empty title', () => {
        const { title } = buildDailyShareText({
            points: 10,
            seed: 'daily-2026-07-19',
            origin: 'https://example.com',
        });
        expect(title.length).toBeGreaterThan(0);
    });
});
