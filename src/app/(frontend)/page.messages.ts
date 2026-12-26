import { MENU_TEXT } from '@/views/main-page';
import { DAILY_SEED_PATTERN } from '@/shared/config';
import type { TMessage } from '@/shared/lib/i18n';

export const PAGES = {
    home: { title: MENU_TEXT.title, description: MENU_TEXT.description },
    game: {
        title: { ru: 'В бой!', en: 'Battle' },
        description: {
            ru: 'Ветер в спину, палец на спуске. Сможешь перехитрить Терминатора?',
            en: 'Line up your shot and outsmart Terminator. Mind the wind!',
        },
    },
    daily: {
        title: { ru: 'Бой дня', en: 'Daily battle' },
        description: {
            ru: 'Одна карта, один ветер. Кто сегодня стреляет точнее?',
            en: 'Same hills. Same wind. Who’s got the sharpest aim today?',
        },
    },
    duel: {
        title: { ru: 'Друг против друга', en: 'Head to head' },
        description: {
            ru: 'Два танка на одном экране. Стреляйте по очереди и передавайте ход.',
            en: 'Two tanks, one screen. Fire a shot and pass it on.',
        },
    },
    team: {
        title: { ru: 'Вместе против Терминатора', en: 'Team up against Terminator' },
        description: {
            ru: 'Один танк на двоих. Меняйтесь за рычагами после ответа Терминатора.',
            en: 'One tank, two pilots. Take turns at the controls and beat Terminator together.',
        },
    },
    kids: {
        title: { ru: 'Для малышей', en: 'For kids' },
        description: {
            ru: 'Танчики и ракеты для одного или двух малышей. Выращивайте цветы и будите кита.',
            en: 'Tanks and rockets for one or two little players. Grow flowers or wake up a whale.',
        },
    },
    replay: {
        title: { ru: 'Реплей боя', en: 'Battle replay' },
        description: {
            ru: 'Смотри, как прошёл бой. Повторишь лучший выстрел?',
            en: 'Watch the shots fly. Think you can top that?',
        },
    },
    missing: {
        title: { ru: 'Реплей не найден', en: 'Replay not found' },
        description: {
            ru: 'По этой ссылке бой не открылся. Попросите новую ссылку или начните свой бой.',
            en: 'This replay won’t play. Ask for a fresh link or start your own battle.',
        },
    },
    music: {
        title: { ru: 'Музыка', en: 'Music' },
        description: {
            ru: 'Выбери музыку для боя. Андрей, диджей или твои любимые треки.',
            en: 'Pick a soundtrack for your battle. Play Andrey’s originals, let the DJ take over or bring your own tracks.',
        },
    },
} satisfies Record<string, { title: TMessage; description: TMessage }>;

export type TPage = keyof typeof PAGES;

export function gamePage(mode: unknown, seed: unknown): TPage {
    if (mode === 'kids' || mode === 'duel' || mode === 'team') return mode;
    return typeof seed === 'string' && DAILY_SEED_PATTERN.test(seed) ? 'daily' : 'game';
}
