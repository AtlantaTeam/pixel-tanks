import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ChangeWorld } from './change-world';

it('при смене мира после вызова не переносит карту, запись и дневной сид в новую игру', () => {
    render(<ChangeWorld world="mountains" />);
    expect(screen.getByRole('link', { name: /Сменить мир/ })).toHaveAttribute(
        'href',
        '/game?look=wow&world=moon',
    );
});

it.each(['duel', 'team'] as const)(
    'при смене мира режим %s и личная помощь остаются у своих пилотов',
    (mode) => {
        render(<ChangeWorld world="moon" versus={{ mode, first: 1, assist: [true, false] }} />);
        expect(screen.getByRole('link', { name: /Сменить мир/ })).toHaveAttribute(
            'href',
            '/game?mode=' + mode + '&assist=10&world=city',
        );
    },
);
