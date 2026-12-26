import type { TMessage } from '@/shared/lib/i18n';
import type { TLocale } from '@/shared/model';
import { EBotReplyCategory, type TBotReply } from './t-bot-reply';

// У обоих языков одни и те же категории, порядок и число вариантов для данного сида.
const LINES = [
    {
        ru: 'Хаха, ты решил самоуничтожиться от страха?',
        en: 'Hey, taking you out is my job!',
        category: EBotReplyCategory.Sarcasm,
    },
    {
        ru: 'Это что, харакири? :D',
        en: 'Wrong tank, champ!',
        category: EBotReplyCategory.Sarcasm,
    },
    {
        ru: 'Hasta la vista, baby',
        en: 'That one had your name on it.',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Бум!',
        en: 'Kaboom!',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Как тебе такое?',
        en: 'How do you like that?',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Как я хорош! :)',
        en: 'Autographs after the match!',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Точно в цель!',
        en: 'Bullseye!',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Ух, как зарядил!',
        en: 'That shook my tracks!',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Бью без промаха!',
        en: 'All skill. Zero luck.',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Эй, полегче!',
        en: 'Easy on the paint!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Я тебе это припомню!',
        en: 'Saving that one for the rematch.',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Не честно!',
        en: 'I demand a replay!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Ах, вот ты как?',
        en: 'Oh, now it’s personal.',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Меня подбили!',
        en: 'My favorite bolt!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Не так сильно!',
        en: 'I just waxed that!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Да как так то?',
        en: 'Who moved the wind?',
        category: EBotReplyCategory.Angry,
    },
] satisfies (TMessage & Pick<TBotReply, 'category'>)[];

const repliesFor = (locale: TLocale): TBotReply[] =>
    LINES.map((line) => ({ text: line[locale], category: line.category }));

export const BOT_REPLIES = repliesFor('ru');
export const BOT_REPLIES_BY_LOCALE = { ru: BOT_REPLIES, en: repliesFor('en') };
