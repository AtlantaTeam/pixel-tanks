import type { TDictionary } from '@/shared/lib/i18n';

export const PAUSE_TEXT = {
    title: { ru: 'Пауза', en: 'Paused' },
    close: { ru: 'Закрыть', en: 'Close' },
    sound: { ru: 'Звук', en: 'Audio' },
    master: { ru: 'Общий звук', en: 'Sound' },
    music: { ru: 'Музыка', en: 'Music' },
    background: { ru: 'фоновая тема', en: 'background tracks' },
    fx: { ru: 'Эффекты', en: 'Sound effects' },
    shots: { ru: 'выстрелы, взрывы', en: 'shots and explosions' },
    display: { ru: 'Отображение', en: 'Display' },
    calm: { ru: 'Спокойная подсветка', en: 'Soft lighting' },
    calmHint: { ru: 'уменьшает свечение', en: 'reduces glow' },
    language: { ru: 'Язык', en: 'Language' },
    auto: { ru: 'Авто', en: 'Auto' },
    difficulty: { ru: 'Сложность', en: 'Difficulty' },
    next: {
        ru: 'Для следующего боя в новом виде. В классике и «Бое дня» — Новобранец.',
        en: 'For your next battle in the new view. Classic and daily battles use Rookie.',
    },
    rookie: { ru: 'Новобранец', en: 'Rookie' },
    shooter: { ru: 'Стрелок', en: 'Gunner' },
    terminator: { ru: 'Терминатор', en: 'Terminator' },
    resume: { ru: 'Продолжить', en: 'Resume' },
    restart: { ru: 'Начать заново', en: 'Restart' },
    exit: { ru: 'Выйти в меню', en: 'Main menu' },
    showcase: { ru: 'Витрина компонентов', en: 'Component showcase' },
} satisfies TDictionary;
