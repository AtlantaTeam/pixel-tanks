import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { MainPage } from './main-page';

it('предлагает отдельный вход для малышей и сохраняет обычный бой', () => {
    render(<MainPage />);
    expect(screen.getByRole('link', { name: /для малышей/i })).toHaveAttribute(
        'href',
        '/game?mode=kids',
    );
    expect(screen.getByRole('link', { name: /начать игру/i })).toHaveAttribute('href', '/game');
});
