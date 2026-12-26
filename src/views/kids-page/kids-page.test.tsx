import { fireEvent, render, screen } from '@testing-library/react';
import { vi, describe, it, expect, afterEach } from 'vitest';
import { KidsPage } from './kids-page';

const { start, stopMusic, replace, previewSound, mute } = vi.hoisted(() => ({
    start: vi.fn(),
    stopMusic: vi.fn(),
    replace: vi.fn(),
    previewSound: vi.fn(),
    mute: { isMuted: false, setMuted: vi.fn() },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/shared/lib/audio', () => ({
    getAudioEngine: () => ({ stopMusic, isMuted: () => false }),
    useMuteState: () => mute,
}));
vi.mock('./lib/kids-scene', () => ({
    KidsScene: class {
        start = start;
        previewSound = previewSound;
        tap = vi.fn();
        destroy = vi.fn();
    },
}));
afterEach(() => {
    mute.isMuted = false;
    vi.clearAllMocks();
});

describe('Экран взрослого', () => {
    it('до нажатия старта игра не запущена, музыка меню остановлена', () => {
        render(<KidsPage />);
        expect(stopMusic).toHaveBeenCalled();
        expect(start).not.toHaveBeenCalled();
        expect(screen.getByTestId('sky-canvas')).toHaveAttribute('data-sky-preset', 'day');
        expect(screen.getByText('5 мин')).toHaveAttribute('aria-pressed', 'true');
    });
    it('даёт выбрать время и тишину, после старта оставляет только игру', () => {
        render(<KidsPage />);
        fireEvent.click(screen.getByText('10 мин'));
        fireEvent.click(screen.getByRole('button', { name: 'Без звука' }));
        fireEvent.click(screen.getByRole('button', { name: 'Начать игру' }));
        expect(start).toHaveBeenCalledWith(10, 'off', 1);
        expect(mute.setMuted).not.toHaveBeenCalled();
        expect(screen.getByRole('main')).toHaveTextContent(/^$/);
        expect(screen.getByTestId('kids-arena')).toBeVisible();
        expect(screen.queryByRole('link')).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByRole('checkbox')).toBeNull();
    });
    it('вход вдвоём сохраняет уже выбранное время и тишину, после старта настроек на поле нет', () => {
        render(<KidsPage />);
        fireEvent.click(screen.getByText('15 мин'));
        fireEvent.click(screen.getByRole('button', { name: 'Без звука' }));
        fireEvent.click(screen.getByRole('button', { name: 'Вдвоём' }));
        expect(start).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Начать игру' }));
        expect(start).toHaveBeenCalledExactlyOnceWith(15, 'off', 2);
        expect(screen.getByRole('main')).toHaveTextContent(/^$/);
        expect(screen.queryByRole('button')).toBeNull();
    });
    it('включает общий звук и даёт тихую пробу тем же касанием без старта игры', () => {
        mute.isMuted = true;
        const view = render(<KidsPage />);
        expect(screen.getByRole('button', { name: 'Без звука' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        expect(screen.getByText(/Звук сайта выключен/)).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Тихо' }));
        expect(mute.setMuted).toHaveBeenCalledWith(false);
        expect(previewSound).toHaveBeenCalledWith('soft');
        expect(start).not.toHaveBeenCalled();
        mute.isMuted = false;
        view.rerender(<KidsPage />);
        fireEvent.click(screen.getByRole('button', { name: 'Начать игру' }));
        expect(start).toHaveBeenCalledWith(5, 'soft', 1);
    });
});
