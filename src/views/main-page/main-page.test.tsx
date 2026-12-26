import { render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { MainPage } from './main-page';

vi.mock('@/shared/lib/audio', () => ({ SceneMusic: () => null, SoundPrompt: () => null }));

it('предлагает отдельный вход для малышей и сохраняет обычный бой', () => {
    render(<MainPage />);
    expect(screen.getByRole('link', { name: /для малышей/i })).toHaveAttribute(
        'href',
        '/game?mode=kids',
    );
    expect(screen.getByRole('link', { name: /начать игру/i })).toHaveAttribute('href', '/game');
});
