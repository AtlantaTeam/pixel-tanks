import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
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
