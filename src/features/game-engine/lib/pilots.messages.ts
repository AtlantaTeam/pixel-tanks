import type { TDictionary } from '@/shared/lib/i18n';
import type { TPilot, TTankSkinId } from '@/shared/model';

export const PILOTS = [
    { name: { ru: 'Росток', en: 'Sprout' }, color: '#bafa50', skin: 'classic-verdant' },
    { name: { ru: 'Искра', en: 'Spark' }, color: '#ffc043', skin: 'heavy-amber' },
] as const satisfies readonly { name: TDictionary[string]; color: string; skin: TTankSkinId }[];

const GRUMBLES = {
    four: { ru: 'Четыре руки на один танк?!', en: 'Four hands on one tank?!' },
    together: { ru: 'Вы хоть по одному промахнитесь!', en: 'Could ONE of you miss, please?' },
    turn: { ru: 'А мне когда дадут порулить?', en: 'When do I get to drive?' },
    lost: { ru: 'Так, а кто из вас сейчас за рулём?', en: 'Wait, which one of you is driving?' },
    sprout: {
        ru: 'Росток, не учи Искру этому трюку!',
        en: 'Sprout, don’t teach Spark that trick!',
    },
    spark: { ru: 'Искра, ты с Ростком сговорилась?!', en: 'Did you two plan that, Spark?!' },
    missed: { ru: 'Кто из вас обещал попасть?', en: 'Which one of you called that shot?' },
    both: { ru: 'Одна кочка на двоих!', en: 'One pothole for the both of you!' },
} satisfies TDictionary;

export function teamGrumble(shot: number, pilot: TPilot | undefined, dealt: number) {
    if (pilot === undefined) return shot % 4 === 0 ? GRUMBLES.both : GRUMBLES.lost;
    if (!dealt) return shot % 4 === 1 ? GRUMBLES.missed : GRUMBLES.turn;
    if (shot > 3) return shot % 4 === 1 ? GRUMBLES.together : GRUMBLES.four;
    return pilot === 0 ? GRUMBLES.sprout : GRUMBLES.spark;
}
