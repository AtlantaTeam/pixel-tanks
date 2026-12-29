import { act, fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import {
    getPlayerSettings,
    patchPlayerSettings,
    PLAYER_SETTINGS_KEY,
} from '@/shared/lib/player-settings';
import { MainPage } from './main-page';

// Кнопка приглашения запрашивает роутер при открытии окна «Вдвоём».
// Вход в комнату через реальный сервер проверяется отдельно в браузере.
vi.mock('next/navigation', async (load) => ({
    ...(await load<typeof import('next/navigation')>()),
    useRouter: () => ({ push: vi.fn() }),
}));

it('прежняя главная предлагает отдельный вход для малышей и сохраняет обычный бой', () => {
    render(<MainPage classic />);
    expect(screen.getByRole('link', { name: /для малышей/i })).toHaveAttribute(
        'href',
        '/game?mode=kids',
    );
    expect(screen.getByRole('link', { name: /начать игру/i })).toHaveAttribute(
        'href',
        '/game?look=classic',
    );
});

it('с гребня игра и выстрел по логотипу ведут в новый бой, малыш остаётся на отдельном маршруте', () => {
    render(<MainPage />);
    expect(screen.getByRole('link', { name: 'Играть' })).toHaveAttribute('href', '/game?look=wow');
    expect(screen.getByRole('link', { name: /выстрелить по логотипу/i })).toHaveAttribute(
        'href',
        '/game?look=wow',
    );
    expect(screen.getByRole('link', { name: /для малышей/i })).toHaveAttribute(
        'href',
        '/game?mode=kids',
    );
    expect(screen.getByRole('link', { name: 'Бой дня' }).getAttribute('href')).toMatch(
        /^\/game\?look=wow&seed=daily-\d{4}-\d{2}-\d{2}$/,
    );
});

it('после закрытия меню выбор сложности сохраняется, а «Играть» ведёт в выбранный вид боя', () => {
    const initial = getPlayerSettings();
    const page = render(<MainPage />);
    const press = (role: 'radio' | 'button', name: string) =>
        fireEvent.click(screen.getByRole(role, { name }));
    try {
        press('button', 'Меню');
        press('radio', 'Стрелок');
        press('radio', 'Классика');
        press('button', 'Закрыть меню');
        expect(screen.getByRole('link', { name: 'Играть' })).toHaveAttribute(
            'href',
            '/game?look=classic',
        );
        expect(JSON.parse(localStorage.getItem(PLAYER_SETTINGS_KEY) ?? 'null')).toMatchObject({
            look: 'classic',
            botLevel: 3,
        });
        press('button', 'Меню');
        press('radio', 'Новый');
        press('button', 'Закрыть меню');
        expect(screen.getByRole('link', { name: 'Играть' })).toHaveAttribute(
            'href',
            '/game?look=wow',
        );
        expect(JSON.parse(localStorage.getItem(PLAYER_SETTINGS_KEY) ?? 'null')).toMatchObject({
            look: 'wow',
            botLevel: 3,
        });
    } finally {
        page.unmount();
        act(() => patchPlayerSettings(initial));
        localStorage.clear();
    }
});

it('мир из ссылки важнее сохранённого, а следующий выбор ведёт в ту же арену и после возврата', () => {
    const initial = getPlayerSettings();
    const original = window.location.href;
    act(() => patchPlayerSettings({ look: 'wow', world: 'city' }));
    window.history.replaceState(null, '', '/?world=moon&lang=ru');
    const page = render(<MainPage world="moon" />);
    const play = () => screen.getByRole('link', { name: 'Играть' }).getAttribute('href');
    try {
        expect(play()).toBe('/game?look=wow&world=moon');
        expect(
            screen.getByRole('link', { name: 'Выстрелить по логотипу и играть' }),
        ).toHaveAttribute('href', play());
        expect(screen.getByRole('link', { name: 'Бой дня' })).toHaveAttribute(
            'href',
            expect.stringMatching(/^\/game\?look=wow&seed=daily-\d{4}-\d{2}-\d{2}$/),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Предыдущий мир' }));
        expect(play()).toBe('/game?look=wow');
        expect(new URL(window.location.href).searchParams.get('world')).toBe('mountains');
        expect(new URL(window.location.href).searchParams.get('lang')).toBe('ru');
        fireEvent.click(screen.getByRole('button', { name: 'Следующий мир' }));
        expect(JSON.parse(localStorage.getItem(PLAYER_SETTINGS_KEY) ?? 'null').world).toBe('moon');
        page.unmount();
        render(<MainPage />);
        expect(play()).toBe('/game?look=wow&world=moon');
        fireEvent.click(screen.getByRole('button', { name: 'Вдвоём' }));
        expect(screen.getByRole('link', { name: 'На одном телефоне' })).toHaveAttribute(
            'href',
            '/game?mode=team&world=moon',
        );
    } finally {
        act(() => patchPlayerSettings(initial));
        window.history.replaceState(null, '', original);
        localStorage.clear();
    }
});

it('«Удивить» выбирает другой доступный мир до старта и сохраняет именно его', () => {
    const initial = getPlayerSettings();
    act(() => patchPlayerSettings({ look: 'wow', world: 'mountains' }));
    const page = render(<MainPage />);
    try {
        fireEvent.click(screen.getByRole('button', { name: 'Удивить' }));
        const { world } = getPlayerSettings();
        expect(['moon', 'city']).toContain(world);
        expect(screen.getByRole('link', { name: 'Играть' })).toHaveAttribute(
            'href',
            '/game?look=wow&world=' + world,
        );
        expect(JSON.parse(localStorage.getItem(PLAYER_SETTINGS_KEY) ?? 'null').world).toBe(world);
    } finally {
        page.unmount();
        act(() => patchPlayerSettings(initial));
        localStorage.clear();
    }
});
