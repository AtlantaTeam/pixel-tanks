import { act, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { patchPlayerSettings } from '@/shared/lib/player-settings';
import { LocaleProvider } from './locale-provider';
import { useI18n } from './use-i18n';

function Label() {
    return useI18n().t({ ru: 'Огонь', en: 'Fire' });
}

afterEach(() => {
    vi.restoreAllMocks();
    patchPlayerSettings({ locale: 'auto' });
});

it.each([
    ['en', 'Fire'],
    ['ru', 'Огонь'],
] as const)('первый HTML сразу на языке %s', (locale, title) => {
    expect(
        renderToString(
            <LocaleProvider locale={locale}>
                <Label />
            </LocaleProvider>,
        ),
    ).toBe(title);
});

it('обновляет язык документа и подсказку серверу, снимает её при выборе auto', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr']);
    const { unmount } = render(
        <LocaleProvider locale="en">
            <Label />
        </LocaleProvider>,
    );
    expect(document.documentElement.lang).toBe('en');
    act(() => patchPlayerSettings({ locale: 'ru' }));
    expect(screen.getByText('Огонь')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ru');
    expect(document.cookie).toContain('pt-locale=ru');
    act(() => patchPlayerSettings({ locale: 'auto' }));
    expect(document.cookie).not.toContain('pt-locale=');
    expect(document.documentElement.lang).toBe('en');
    unmount();
});
