import type { TMessage } from '@/shared/lib/i18n';
export const CITY = {
    angry: [
        { ru: 'А лифт-то за что?!', en: 'Hey! What did the lift do?!' },
        { ru: 'Я тут вообще-то живу!', en: 'I live here, you know!' },
        { ru: 'За свет теперь платишь ты.', en: 'The power bill is yours.' },
    ],
    happy: [
        { ru: 'Осторожно, двери закрываются!', en: 'Stand clear of the doors!' },
        { ru: 'Доставил прямо на крышу!', en: 'Rooftop delivery!' },
        { ru: 'Соседи, я попал!', en: 'Hey neighbours, I got one!' },
    ],
    sarcasm: [
        { ru: 'Это твой этаж?', en: 'Is this your floor?' },
        { ru: 'Опять пробки выбило.', en: 'There goes the fuse again.' },
        { ru: 'Парковка этажом ниже.', en: 'Parking’s one floor down.' },
    ],
    team: { ru: 'Тише! Кот проснётся.', en: 'Shh! You’ll wake the cat.' },
    enemy: { ru: 'Я НА\nКАКОМ ЭТАЖЕ?', en: 'WHICH\nFLOOR?' },
    player: { ru: 'Я ЗА\nЭЛЕКТРИКОМ!', en: 'GETTING A\nSPARKY!' },
} satisfies Record<string, TMessage | TMessage[]>;
