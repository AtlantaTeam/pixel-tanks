import type { TMessage } from '@/shared/lib/i18n';

export enum EBotReplyCategory {
    Sarcasm = 'sarcasm',
    Happy = 'happy',
    Angry = 'angry',
}

export type TBotReply = {
    /** Текст в момент попадания задаёт ритм голоса. Для уже открытой реплики доступны оба языка. */
    text: string;
    message?: TMessage;
    category: EBotReplyCategory;
    opening?: true;
};
