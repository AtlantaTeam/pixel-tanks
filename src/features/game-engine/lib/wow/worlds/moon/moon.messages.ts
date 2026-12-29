import type { TDictionary } from '@/shared/lib/i18n';
export const MOON = {
    angry: [
        { ru: 'Это не вмятина. Это кратер!', en: 'That’s a crater, not a dent!' },
        { ru: 'Хьюстон, у меня дырка.', en: 'Houston, I have a hole.' },
        { ru: 'Кто выключил гравитацию?!', en: 'Who switched gravity off?!' },
    ],
    happy: [
        { ru: 'Привет с орбиты!', en: 'Greetings from orbit!' },
        { ru: 'Загадай желание. Быстро.', en: 'Make a wish. Quick.' },
        { ru: 'Узнал? Это я, твой спутник.', en: 'Hi! I’m your new satellite.' },
    ],
    sarcasm: [
        { ru: 'Видно даже с Земли.', en: 'They saw that from Earth.' },
        { ru: 'Луна тут вообще ни при чём.', en: 'Don’t blame the Moon.' },
        { ru: 'Очень мягкая посадка!', en: 'A very soft landing!' },
    ],
    team: { ru: 'Вас двое, а шлем один!', en: 'Two heads. One helmet!' },
    enemy: { ru: 'Я ТЕПЕРЬ\nСПУТНИК?', en: 'AM I A\nMOON NOW?' },
    player: { ru: 'Я ЗА\nЗВЁЗДАМИ!', en: 'OFF TO THE\nSTARS!' },
} satisfies Record<string, TDictionary[string] | TDictionary[string][]>;
