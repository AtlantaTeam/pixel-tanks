import type { TDictionary } from '@/shared/lib/i18n';

export const STATUS = {
    lost: { ru: 'Страница пропала', en: 'Page not found' },
    aim: { ru: 'Я целился в ноль!', en: 'I was aiming for the zero!' },
    lostHint: {
        ru: 'Похоже, Терминатор попал по ссылке. Вернёмся на базу?',
        en: 'Terminator blew a hole in the link. Back to base?',
    },
    film: { ru: 'Зажевало плёнку!', en: 'Who fed the tank my tape?!' },
    repair: { ru: 'Технический перерыв', en: 'Repairs in progress' },
    loose: { ru: 'А эта гайка откуда?', en: 'Was that bolt important?' },
    broken: {
        ru: 'Не получилось открыть экран. Попробуй ещё раз или вернись в меню.',
        en: 'This screen couldn’t open. Try again or return to the menu.',
    },
    retry: { ru: 'Повторить', en: 'Try again' },
    home: { ru: 'В главное меню', en: 'Main menu' },
    battle: { ru: 'В бой', en: 'Play' },
    loading: { ru: 'Заряжаем…', en: 'Loading…' },
    loadingFilm: { ru: 'Заправляем плёнку…', en: 'Loading replay…' },
} satisfies TDictionary;
