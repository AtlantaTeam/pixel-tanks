import type { TDictionary } from '@/shared/lib/i18n';

export const TEXT = {
    arena: { ru: 'Танчики на песке', en: 'Tanks in the sand' },
    title: { ru: 'Танчики для малышей', en: 'Little tanks' },
    hint: {
        ru: 'Коснитесь экрана, и танчик сам выстрелит. Здесь никто не проиграет.',
        en: 'Tap anywhere to make the little tank fire. Everyone wins here.',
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
    volume: { ru: 'Звук', en: 'Sound' },
    sample: { ru: 'Звук · нажмите для пробы', en: 'Sound · tap to preview' },
    muted: {
        ru: 'Звук сайта выключен. Выберите громкость, чтобы включить.',
        en: 'Site sound is off. Choose a volume to turn it on.',
    },
    on: { ru: 'Со звуком', en: 'Sound on' },
    soft: { ru: 'Тихо', en: 'Soft' },
    off: { ru: 'Без звука', en: 'Silent' },
    start: { ru: 'Начать игру', en: 'Start playing' },
    exit: {
        ru: 'Для выхода удерживайте верхний левый угол 3 секунды.',
        en: 'To leave, press and hold the top-left corner for 3 seconds.',
    },
} satisfies TDictionary;
