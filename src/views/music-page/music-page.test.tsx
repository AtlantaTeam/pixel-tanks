import { render, screen, fireEvent } from '@testing-library/react';
import { MusicPage } from './music-page';

const back = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ back }) }));

it('прямая ссылка открывает страницу с выходом на главную', () => {
    render(<MusicPage />);
    expect(screen.getByRole('main')).toBeVisible();
    expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('закрытие пульта возвращает к предыдущей странице', () => {
    render(<MusicPage overlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть пульт' }));
    expect(back).toHaveBeenCalledOnce();
});
