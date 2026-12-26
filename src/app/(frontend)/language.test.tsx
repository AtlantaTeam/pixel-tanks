import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { encodeReplay } from '@/entities/replays';
import { LocaleProvider } from '@/shared/lib/i18n';
import type { TLocale } from '@/shared/model';
import { GamePage, RoomPage, ROOM_TEXT } from '@/views/game-page';
import { BattleLoading, BattleStatus } from '@/widgets/battle-status';
import { KidsPage } from '@/views/kids-page';
import { MainPage } from '@/views/main-page';
import { MusicPage } from '@/views/music-page';
import { ReplayPage } from '@/views/replay-page';
import { BattlePause, PauseOverlay } from '@/widgets/pause-overlay';
import { PauseSound } from '@/features/music-player';
import { DEFAULT_PLAYER_SETTINGS, patchPlayerSettings } from '@/shared/lib/player-settings';
import { pageInfo } from './page-info';
import { PAGES, type TPage } from './page.messages';

vi.mock('next/navigation', () => ({
    useRouter: () => ({}),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

// Только собственные имена. Позывные экипажа и имя бота должны быть переведены.
const PROPER_NAMES = ['Pixel Tanks', 'Astra', 'Lyria', 'iPhone'];
const LANGUAGE_CODES = ['RU', 'EN'];
const PHYSICAL_KEYS = ['Ctrl', 'Enter', 'Backspace', 'Esc', 'A', 'L'];
const ALLOWED = new RegExp(
    '\\b(' + [...PROPER_NAMES, ...LANGUAGE_CODES, ...PHYSICAL_KEYS].join('|') + ')\\b',
    'gi',
);

function foreign(locale: TLocale, value: string) {
    return locale === 'ru'
        ? /\p{Script=Latin}/u.test(value.replace(ALLOWED, ''))
        : /\p{Script=Cyrillic}/u.test(value);
}

const code = encodeReplay({ seed: 42, width: 800, height: 600, moves: [] });
const SCREENS = {
    главная: <MainPage />,
    классика: <MainPage classic />,
    арена: <GamePage seed="42" wow />,
    'прежняя арена': <GamePage seed="42" />,
    дуэль: <GamePage seed="42" wow versus={{ mode: 'duel', first: 0, assist: [false, true] }} />,
    команда: <GamePage seed="42" wow versus={{ mode: 'team', first: 0, assist: [false, true] }} />,
    пауза: (
        <BattlePause open onResume={vi.fn()} onRestart={vi.fn()} soundControls={<PauseSound />} />
    ),
    'пауза в классике': (
        <PauseOverlay
            open
            onResume={vi.fn()}
            onRestart={vi.fn()}
            settings={DEFAULT_PLAYER_SETTINGS}
            soundControls={<PauseSound />}
        />
    ),
    малыши: <KidsPage />,
    музыка: <MusicPage />,
    'пульт классики': <MusicPage classic />,
    'подключение к другу': <RoomPage id={'A'.repeat(22)} />,
    'закрытый бой': <RoomPage id="expired" />,
    'загрузка боя': <BattleLoading />,
    'загрузка записи': <BattleLoading film />,
    'нет страницы': <BattleStatus kind="missing" />,
    'ошибка игры': <BattleStatus kind="error" retry={vi.fn()} />,
    реплей: <ReplayPage code={code} />,
    'битая ссылка': <ReplayPage code="!*!" />,
    'битая ссылка в классике': <ReplayPage code="!*!" wow={false} />,
};

describe.each(['ru', 'en'] as const)('Язык экрана · %s', (locale) => {
    it.each(Object.entries(SCREENS))(
        '%s — только выбранный язык, включая подписи для диктора',
        (_, screen) => {
            const html = renderToStaticMarkup(
                <LocaleProvider locale={locale}>{screen}</LocaleProvider>,
            );
            const fragment = document.createElement('template');
            fragment.innerHTML = html;
            const texts: string[] = [];
            for (const element of fragment.content.querySelectorAll('*')) {
                if (element.matches('script, style')) continue;
                for (const node of element.childNodes) {
                    if (node.nodeType === Node.TEXT_NODE && node.textContent)
                        texts.push(node.textContent);
                }
                for (const attribute of [
                    'aria-label',
                    'aria-description',
                    'title',
                    'alt',
                    'placeholder',
                    'data-caption',
                ]) {
                    const value = element.getAttribute(attribute);
                    if (value) texts.push(value);
                }
            }
            expect(texts.length).toBeGreaterThan(0);
            expect(texts.filter((text) => foreign(locale, text))).toEqual([]);
        },
    );

    it('приглашение, ожидание, реакции и сообщения о потере связи говорят на языке пилота', () => {
        const labels = Object.values(ROOM_TEXT).map((text) => text[locale].replace(/\{\w+\}/g, ''));
        expect(labels.filter((value) => foreign(locale, value))).toEqual([]);
    });

    it('вкладка и описание картинки соответствуют языку', () => {
        for (const key of Object.keys(PAGES) as TPage[]) {
            const { title, description, alt, image } = pageInfo(key, locale);
            expect([title, description, alt].filter((text) => foreign(locale, text))).toEqual([]);
            expect(image).toBe('/home/share-' + locale + '.jpg');
        }
    });
});

it('при открытом пульте даёт сменить язык внутри окна, после закрытия оставляет его на главной', async () => {
    const page = (open: boolean) => (
        <>
            <MainPage />
            {open && <MusicPage overlay />}
        </>
    );
    const view = render(page(false));
    try {
        expect(
            await screen.findByRole('button', { name: /Переключить на английский/ }),
        ).toBeVisible();
        view.rerender(page(true));
        const dialog = await screen.findByRole('dialog', { name: 'Выбор музыки' });
        fireEvent.click(
            await within(dialog).findByRole('button', { name: /Переключить на английский/ }),
        );
        expect(dialog).toHaveAccessibleName('Music selection');
        view.rerender(page(false));
        expect(await screen.findByRole('button', { name: /Switch to Russian/ })).toBeVisible();
        expect(screen.getByRole('link', { name: 'Play' })).toBeVisible();
    } finally {
        view.unmount();
        patchPlayerSettings({ locale: 'auto' });
    }
});

it('список имён не пропускает английскую фразу с именем и кириллицу в любой позиции', () => {
    expect(foreign('ru', 'Astra · Terminator')).toBe(true);
    expect(foreign('ru', 'Спокойный HUD')).toBe(true);
    expect(foreign('en', 'Replay · Терминатор')).toBe(true);
});
