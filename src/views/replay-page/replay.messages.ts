import type { TDictionary } from '@/shared/lib/i18n';

export const REPLAY_TEXT = {
    home: { ru: 'В меню', en: 'Main menu' },
    shot: { ru: 'Выстрел', en: 'Shot' },
    power: { ru: 'Сила', en: 'Power' },
    angle: { ru: 'Угол', en: 'Angle' },
    against: { ru: '×', en: 'VS' },
    field: { ru: 'Карта', en: 'Map' },
    ready: { ru: 'На позиции', en: 'Ready' },
    result: { ru: 'Результат', en: 'Result' },
    record: { ru: 'Запись боя', en: 'Battle recording' },
    pause: { ru: 'Пауза', en: 'Pause' },
    resume: { ru: 'Продолжить', en: 'Resume' },
    challenge: { ru: 'Побей мой бой', en: 'Beat my score' },
    restart: { ru: 'Смотреть снова', en: 'Replay again' },
    missing: { ru: 'Реплей не найден', en: 'Replay not found' },
    invalid: {
        ru: 'Ссылка обрезана или бой записан в другой версии игры. Попроси новую ссылку.',
        en: 'This link is incomplete or from an unsupported version. Ask for a fresh one.',
    },
    start: { ru: 'Сыграть самому', en: 'Play a battle' },
    over: { ru: 'Бой завершён', en: 'Battle over' },
    replay: { ru: 'Реплей', en: 'Replay' },
    player: { ru: 'Игрок', en: 'Player' },
    crew: { ru: 'Экипаж', en: 'Crew' },
    terminator: { ru: 'Терминатор', en: 'Terminator' },
    pair: { ru: 'Играть вдвоём', en: 'Play together' },
    verified: { ru: 'Очки: {points}', en: 'Score: {points}' },
    mismatch: {
        ru: 'Итог не совпал с проверкой',
        en: 'Replay result does not match the verified score',
    },
} satisfies TDictionary;
