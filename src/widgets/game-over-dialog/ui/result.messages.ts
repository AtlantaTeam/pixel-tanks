import type { TDictionary } from '@/shared/lib/i18n';

export const RESULT_TEXT = {
    damage: { ru: 'Урон', en: 'Damage' },
    accuracy: { ru: 'Точность', en: 'Accuracy' },
    shots: { ru: 'Выстрелов', en: 'Shots' },
    maneuvers: { ru: 'Манёвров', en: 'Moves' },
    victory: { ru: 'Победа!', en: 'Victory!' },
    defeat: { ru: 'Поражение', en: 'Defeat' },
    draw: { ru: 'Ничья', en: 'Draw' },
    daily: { ru: 'Бой дня пройден', en: 'Daily battle complete' },
    rematch: { ru: 'Реванш', en: 'Rematch' },
    same: { ru: 'Та же карта', en: 'Same map' },
    watch: { ru: 'Смотреть бой', en: 'Watch replay' },
    home: { ru: 'В меню', en: 'Main menu' },
} satisfies TDictionary;
