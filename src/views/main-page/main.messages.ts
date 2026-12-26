import type { TDictionary } from '@/shared/lib/i18n';

export const MAIN_TEXT = {
    live: { ru: 'Новая главная', en: 'New home' },
    mouse: {
        ru: 'Мышь задаёт угол, колесо меняет силу, клик выпускает снаряд. Стрелки уточняют угол и силу. Ctrl со стрелками меняет оружие или двигает танк. Enter или пробел — огонь.',
        en: 'Aim with the mouse, scroll to set power and click to fire. Fine-tune with the arrow keys. Hold Ctrl and press an arrow to switch weapons or move. Press Enter or Space to fire.',
    },
    touch: {
        ru: 'Тяни пальцем по арене, чтобы задать угол и силу. Отпусти для выстрела. Верни палец к началу жеста для отмены.',
        en: 'Drag on the field to set angle and power. Release to fire, or slide back to where you started to cancel.',
    },
    start: { ru: 'Начать игру', en: 'Play' },
    view: { ru: 'Вид боя', en: 'Battle view' },
    classic: { ru: 'Классика', en: 'Classic' },
    wow: { ru: 'Новый', en: 'New' },
    auto: { ru: 'Авто', en: 'Auto' },
    difficulty: { ru: 'Сложность', en: 'Difficulty' },
    rookie: { ru: 'Новобранец', en: 'Rookie' },
    shooter: { ru: 'Стрелок', en: 'Gunner' },
    expert: { ru: 'Терминатор', en: 'Terminator' },
} satisfies TDictionary;
