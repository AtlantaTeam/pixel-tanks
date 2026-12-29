import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, afterEach } from 'vitest';
import { KidsPage } from './kids-page';

const { start, showWorld, reset, stopMusic, replace, previewSound, mute } = vi.hoisted(() => ({
    start: vi.fn(),
    showWorld: vi.fn(),
    reset: vi.fn(),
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
        showWorld = showWorld;
        reset = reset;
        adultMenu = vi.fn();
        tap = vi.fn();
        destroy = vi.fn();
    },
}));
afterEach(() => {
    mute.isMuted = false;
    vi.clearAllMocks();
});

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const escape = () => fireEvent.keyDown(window, { key: 'Escape' });

function checkLocked() {
    expect(screen.getByTestId('kids-arena')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    // В игре виден единственный вход во взрослое меню, без прямого выхода.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Меню/ })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
}

describe('Экран взрослого', () => {
    it('до нажатия старта игра не запущена, музыка меню остановлена', () => {
        render(<KidsPage />);
        expect(stopMusic).toHaveBeenCalled();
        expect(start).not.toHaveBeenCalled();
        expect(screen.getByTestId('sky-canvas')).toHaveAttribute('data-sky-preset', 'day');
        expect(screen.getByText('5 мин')).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('Танчики')).toHaveAttribute('aria-pressed', 'true');
    });

    it('даёт выбрать время и тишину, после старта оставляет только игру и защищённое меню', () => {
        render(<KidsPage />);
        press('10 мин');
        press('Без звука');
        press('Начать игру');
        expect(start).toHaveBeenCalledWith(10, 'off', 1);
        expect(mute.setMuted).not.toHaveBeenCalled();
        checkLocked();
    });

    it('вход вдвоём сохраняет уже выбранное время и тишину, после старта настроек на поле нет', () => {
        render(<KidsPage />);
        fireEvent.click(screen.getByText('15 мин'));
        fireEvent.click(screen.getByRole('button', { name: 'Без звука' }));
        fireEvent.click(screen.getByRole('button', { name: 'Вдвоём' }));
        expect(start).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Начать игру' }));
        expect(start).toHaveBeenCalledExactlyOnceWith(15, 'off', 2);
        checkLocked();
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

    it('не применяет отложенную загрузку ракет, если взрослый вернулся к танкам', async () => {
        render(<KidsPage />);
        press('Ракеты');
        press('Танчики');
        await import('./lib/space/space-scene');
        press('Начать игру');
        expect(showWorld).toHaveBeenCalledExactlyOnceWith();
        expect(screen.getByTestId('kids-arena')).toHaveAccessibleName('Танчики на песке');
        checkLocked();
    });

    it('перезапускает те же ракеты вдвоём, затем даёт сменить мир и число игроков без потери настроек', async () => {
        render(<KidsPage />);
        press('Вдвоём');
        press('10 мин');
        press('Без звука');
        press('Ракеты');
        await waitFor(() => expect(showWorld).toHaveBeenCalledWith(expect.anything()));
        press('Начать игру');
        expect(start).toHaveBeenCalledExactlyOnceWith(10, 'off', 2);
        expect(screen.getByTestId('kids-arena')).toHaveAccessibleName(/Ракеты.*половина/);
        escape();
        press('Начать заново');
        expect(reset).toHaveBeenCalledOnce();
        expect(start).toHaveBeenNthCalledWith(2, 10, 'off', 2);
        checkLocked();
        escape();
        press('Выбрать игру');
        expect(screen.getByText('Ракеты')).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('Вдвоём')).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Без звука' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        press('Танчики');
        press('Один');
        press('Начать игру');
        expect(start).toHaveBeenNthCalledWith(3, 10, 'off', 1);
        checkLocked();
    });

    it('Escape из игры даёт выбор, возврат не перезапускает сеанс. Выход ведёт на главную', () => {
        render(<KidsPage />);
        press('Начать игру');
        escape();
        expect(replace).not.toHaveBeenCalled();
        press('Вернуться в игру');
        checkLocked();
        expect(start).toHaveBeenCalledOnce();
        expect(reset).not.toHaveBeenCalled();
        escape();
        press('В главное меню');
        expect(replace).toHaveBeenCalledExactlyOnceWith('/');
    });

    it.each(['кнопке', 'Escape'])(
        'со стартовой карточки по %s можно уйти без запуска',
        (action) => {
            render(<KidsPage />);
            if (action === 'Escape') escape();
            else press('В главное меню');
            expect(replace).toHaveBeenCalledExactlyOnceWith('/');
            expect(start).not.toHaveBeenCalled();
        },
    );
});
