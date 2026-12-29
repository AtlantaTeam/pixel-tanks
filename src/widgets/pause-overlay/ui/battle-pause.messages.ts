import type { TDictionary } from '@/shared/lib/i18n';

export const TEXT = {
    pause: { ru: 'Пауза', en: 'Paused' },
    resume: { ru: 'Продолжить', en: 'Resume' },
    restart: { ru: 'Заново', en: 'Restart' },
    menu: { ru: 'В меню', en: 'Main menu' },
    sound: { ru: 'Звук', en: 'Audio' },
    controls: { ru: 'Наведение', en: 'Controls' },
    linked: {
        ru: 'Пауза только на этом экране. Бой дождётся тебя по той же ссылке.',
        en: 'Only this screen is paused. Come back using the same link.',
    },
    duel: {
        ru: 'Тяни от цели. После выстрела передай ход другому пилоту.',
        en: 'Pull away from your target. Pass the turn after firing.',
    },
    team: {
        ru: 'У вас общая броня. После ответа Терминатора меняйтесь за рычагами.',
        en: 'You share armor. Swap pilots after Terminator fires back.',
    },
    desktop: {
        ru: 'Мышь задаёт угол, колесо меняет силу. Выстрел — клик или пробел.',
        en: 'Aim with the mouse, scroll to set power. Click or press Space to fire.',
    },
    touch: {
        ru: 'Оттяни прицел на поле и отпусти. Для точной настройки нажимай − и +.',
        en: 'Pull back on the field and release. Fine-tune your shot with − and +.',
    },
    level: { ru: 'Соперник', en: 'Opponent' },
    next: { ru: 'Со следующего боя', en: 'Next battle' },
    language: { ru: 'Язык', en: 'Language' },
    rookie: { ru: 'Новобранец', en: 'Rookie' },
    marksman: { ru: 'Стрелок', en: 'Gunner' },
    expert: { ru: 'Терминатор', en: 'Terminator' },
    calm: { ru: 'Спокойная подсветка', en: 'Calm lighting' },
    showcase: { ru: 'Витрина компонентов', en: 'Design system' },
    close: { ru: 'Закрыть', en: 'Close' },
} satisfies TDictionary;
