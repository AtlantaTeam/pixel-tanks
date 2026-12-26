import type { TMessage } from '@/shared/lib/i18n';
import type { TLocale } from '@/shared/model';
import { EBotReplyCategory, type TBotReply } from './t-bot-reply';

// У обоих языков одни и те же категории, порядок и число вариантов для данного сида.
const LINES = [
    {
        ru: 'Так я же во-о-он там!',
        en: 'Hey, taking you out is my job!',
        category: EBotReplyCategory.Sarcasm,
    },
    {
        ru: 'Зачем ты за меня стреляешь?',
        en: 'Wrong tank, champ!',
        category: EBotReplyCategory.Sarcasm,
    },
    {
        ru: 'Вам посылка. Распишитесь гусеницей!',
        en: 'Special delivery! Sign with a tread.',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Бум!',
        en: 'Kaboom!',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Тук-тук! Броня дома?',
        en: 'Knock knock. Anybody in that tin can?',
        category: EBotReplyCategory.Happy,
    },
    {
        ru: 'Запиши, а то сам не повторю!',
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
        ru: 'Эй, я ещё не досчитал до трёх!',
        en: 'I demand a replay!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'А по горе нельзя было?',
        en: 'Oh, now it’s personal.',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Моя любимая гайка!',
        en: 'My favorite bolt!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Я ж только покрасился!',
        en: 'I just waxed that!',
        category: EBotReplyCategory.Angry,
    },
    {
        ru: 'Кто подкрутил ветер?!',
        en: 'Who moved the wind?',
        category: EBotReplyCategory.Angry,
    },
] satisfies (TMessage & Pick<TBotReply, 'category'>)[];

const repliesFor = (locale: TLocale): TBotReply[] =>
    LINES.map((line) => ({ text: line[locale], category: line.category, message: line }));

export const BOT_REPLIES = repliesFor('ru');
export const BOT_REPLIES_BY_LOCALE = { ru: BOT_REPLIES, en: repliesFor('en') };
