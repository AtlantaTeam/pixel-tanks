import type { TDictionary } from '@/shared/lib/i18n';

export const TEXT = {
    arena: { ru: 'Танчики на песке', en: 'Tanks in the sand' },
    title: { ru: 'Во что играем?', en: 'What shall we play?' },
    world: { ru: 'Мир', en: 'World' },
    tanks: { ru: 'Танчики', en: 'Tanks' },
    rockets: { ru: 'Ракеты', en: 'Rockets' },
    space: { ru: 'Ракеты на Луне', en: 'Rockets on the Moon' },
    spaceTogether: {
        ru: 'Ракеты на Луне. У каждого своя половина экрана.',
        en: 'Rockets on the Moon. Each player has half of the screen.',
    },
    hintSpace: {
        ru: 'Коснитесь экрана, и ракета пустит звёздочку. Погладьте кита или разбудите планету!',
        en: 'Tap anywhere to send a star. Pet the whale or wake a planet!',
    },
    loading: { ru: 'Готовим ракеты…', en: 'Preparing rockets…' },
    retry: {
        ru: 'Космос не загрузился. Выберите ракеты ещё раз или играйте в танчики.',
        en: 'Space didn’t load. Try rockets again or play with tanks.',
    },
    hint: {
        ru: 'Танчик сам выстрелит туда, куда вы нажмёте. Попробуйте коснуться игрушек!',
        en: 'Tap anywhere to make the little tank fire. Try touching the toys!',
    },
    arenaTogether: {
        ru: 'Танчики на песке. У каждого своя половина экрана.',
        en: 'Tanks in the sand. Each player has half of the screen.',
    },
    players: { ru: 'Сколько игроков', en: 'Number of players' },
    one: { ru: 'Один', en: 'Solo' },
    two: { ru: 'Вдвоём', en: 'Together' },
    hintTogether: {
        ru: 'Ловите мяч на своей половине. Держите палец — у друга появится светлячок. Коснитесь вместе для сюрприза!',
        en: 'Catch the ball on your side. Hold a finger to send your friend a firefly. Tap together for a surprise!',
    },
    duration: { ru: 'Время игры', en: 'Play time' },
    minutes: { ru: '{n} мин', en: '{n} min' },
    soft: { ru: 'Тихие звуки', en: 'Soft sounds' },
    start: { ru: 'Начать игру', en: 'Start playing' },
    home: { ru: 'В главное меню', en: 'Main menu' },
    lock: { ru: 'Меню', en: 'Menu' },
    hold: { ru: 'держите 3 с', en: 'hold 3 sec' },
    parent: { ru: 'Меню для взрослых', en: 'Grown-up menu' },
    continue: { ru: 'Вернуться в игру', en: 'Back to game' },
    close: { ru: 'Закрыть', en: 'Close' },
    restart: { ru: 'Начать заново', en: 'Start over' },
    change: { ru: 'Выбрать игру', en: 'Change game' },
    timer: { ru: 'Время игры продолжает идти.', en: 'Play time keeps running.' },
    asleep: { ru: 'Игра закончилась. Все уснули.', en: 'Play time is over. Everyone is asleep.' },
} satisfies TDictionary;
