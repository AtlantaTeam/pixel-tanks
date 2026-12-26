import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { musicSet } from '@/shared/lib/audio';
import { MusicPlayer, MusicScreen, PauseSound } from './music-player';

vi.mock('next/navigation', () => ({
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ru']);
});
afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    localStorage.clear();
    musicSet.panel.setState(musicSet.panel.getInitialState(), true);
});

it('переключает трек с мини-пульта после выбора на полном экране', () => {
    render(<MusicPlayer />);
    expect(screen.getByRole('link', { name: 'Выбрать музыку' })).toHaveAttribute('href', '/music');
    const overlay = render(<MusicScreen close={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Послушать · Ночь' }));
    expect(musicSet.panel.getState().settings.choice).toBe('night');
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть пульт' }));
    overlay.unmount();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Следующий трек' }));
    expect(musicSet.panel.getState().settings.choice).toBe('steel');
});

it('связывает громкость мини-пульта и тумблеры паузы', () => {
    render(
        <>
            <MusicPlayer />
            <PauseSound />
        </>,
    );
    fireEvent.change(screen.getByRole('slider'), { target: { value: '42' } });
    fireEvent.click(screen.getByRole('switch', { name: /^Музыка/ }));
    fireEvent.click(screen.getByRole('switch', { name: /^Эффекты/ }));
    expect(musicSet.panel.getState().settings).toMatchObject({
        fxOn: false,
        musicOn: false,
        volume: 0.42,
    });
});

it('на паузе даёт выбрать трек без запуска звука', () => {
    musicSet.panel.setState({ paused: true });
    render(<PauseSound />);
    expect(screen.getByRole('link', { name: 'Выбрать музыку' })).toHaveAttribute('href', '/music');
    render(<MusicScreen close={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать · Пустыня' }));
    expect(musicSet.panel.getState().paused).toBe(true);
    expect(musicSet.panel.getState().settings.choice).toBe('desert');
});
