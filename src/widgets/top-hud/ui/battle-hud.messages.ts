import type { TDictionary } from '@/shared/lib/i18n';

export const TEXT = {
    player: { ru: 'Командир', en: 'Commander' },
    team: { ru: 'Экипаж', en: 'Crew' },
    enemy: { ru: 'Терминатор', en: 'Terminator' },
    acting: { ru: 'Твой ход', en: 'Your turn' },
    opponent: { ru: 'Ход врага', en: 'Their turn' },
    victory: { ru: 'Победа!', en: 'Victory!' },
    defeat: { ru: 'Подбит!', en: 'Tank down!' },
    draw: { ru: 'Ничья!', en: 'Draw!' },
    inFlight: { ru: 'Выстрел', en: 'Firing' },
    round: { ru: 'Раунд', en: 'Round' },
    armor: { ru: 'Броня', en: 'Armor' },
    danger: { ru: 'Броня на пределе', en: 'Armor critical' },
    pause: { ru: 'Пауза', en: 'Pause' },
    mute: { ru: 'Выключить звук', en: 'Mute' },
    unmute: { ru: 'Включить звук', en: 'Unmute' },
    wind: { ru: 'Ветер', en: 'Wind' },
    calm: { ru: 'Штиль', en: 'Calm' },
    left: { ru: 'влево', en: 'left' },
    right: { ru: 'вправо', en: 'right' },
    shift: { ru: 'Смена ветра', en: 'Wind changed' },
} satisfies TDictionary;
