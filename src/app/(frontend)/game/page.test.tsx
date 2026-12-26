import { describe, expect, it, vi } from 'vitest';
import { KidsPage } from '@/views/kids-page';
import Page, { generateViewport } from './page';

vi.mock('@/views/kids-page', () => ({ KidsPage: () => null }));
vi.mock('@/views/game-page', () => ({ GamePage: () => null }));

describe('Выбор вида арены по адресу', () => {
    it('включает сцену обложки по look=wow, сохраняя сид боя', async () => {
        const page = await Page({ searchParams: Promise.resolve({ look: 'wow', seed: ' 42 ' }) });
        expect(page.props).toEqual({ seed: '42', wow: true });
    });

    it('включает классические правила только по явной ссылке', async () => {
        const page = await Page({ searchParams: Promise.resolve({ look: 'classic', seed: '42' }) });
        expect(page.props).toEqual({ seed: '42', wow: false });
    });

    it.each([undefined, 'auto', '', 'WOW', 'other', ['wow', 'wow']].map((look) => ({ look })))(
        'показывает арену выпуска при значении %j',
        async ({ look }) => {
            const page = await Page({ searchParams: Promise.resolve({ look }) });
            expect(page.props.wow).toBe(true);
        },
    );
});

describe('Детский режим', () => {
    it('открывает только светлую игру, даже если в адресе остался look=wow', async () => {
        const props = { searchParams: Promise.resolve({ mode: 'kids', look: 'wow', seed: '3' }) };
        const page = await Page(props);
        expect(page.type).toBe(KidsPage);
        expect(page.props).toEqual({});
        expect(await generateViewport(props)).toMatchObject({
            maximumScale: 1,
            userScalable: false,
        });
    });

    it.each([{ mode: undefined }, { mode: 'other' }, { mode: ['kids', 'kids'] }])(
        'не ограничивает масштаб в обычном бою для $mode',
        async ({ mode }) => {
            const props = { searchParams: Promise.resolve({ mode, seed: '3', look: 'wow' }) };
            expect((await Page(props)).props).toEqual({ seed: '3', wow: true });
            expect(await generateViewport(props)).toEqual({});
        },
    );
});
