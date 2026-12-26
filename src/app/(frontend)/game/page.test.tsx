import { describe, expect, it, vi } from 'vitest';
import Page from './page';

vi.mock('@/views/game-page', () => ({ GamePage: () => null }));

describe('Выбор вида арены по адресу', () => {
    it('включает сцену обложки по look=wow, сохраняя сид боя', async () => {
        const page = await Page({ searchParams: Promise.resolve({ look: 'wow', seed: ' 42 ' }) });
        expect(page.props).toEqual({ seed: '42', wow: true });
    });

    it.each([undefined, '', 'WOW', 'other', ['wow', 'wow']].map((look) => ({ look })))(
        'оставляет обычную арену при значении %j',
        async ({ look }) => {
            const page = await Page({ searchParams: Promise.resolve({ look }) });
            expect(page.props.wow).toBe(false);
        },
    );
});
