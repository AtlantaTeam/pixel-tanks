import { act, fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import {
    getPlayerSettings,
    patchPlayerSettings,
    PLAYER_SETTINGS_KEY,
} from '@/shared/lib/player-settings';
import { MainPage } from './main-page';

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
