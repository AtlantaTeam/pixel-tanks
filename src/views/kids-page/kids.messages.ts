import type { TDictionary } from '@/shared/lib/i18n';

export const TEXT = {
    arena: { ru: 'Танчики на песке', en: 'Tanks in the sand' },
    title: { ru: 'Танчики для малышей', en: 'Little tanks' },
    hint: {
        ru: 'Коснитесь экрана, и танчик сам выстрелит. Здесь никто не проиграет.',
        en: 'Tap anywhere to make the little tank fire. Everyone wins here.',
    },
    duration: { ru: 'Время игры', en: 'Play time' },
    minutes: { ru: '{n} мин', en: '{n} min' },
    soft: { ru: 'Тихие звуки', en: 'Soft sounds' },
    start: { ru: 'Начать игру', en: 'Start playing' },
    exit: {
        ru: 'Для выхода удерживайте верхний левый угол 3 секунды.',
        en: 'To leave, press and hold the top-left corner for 3 seconds.',
    },
} satisfies TDictionary;
