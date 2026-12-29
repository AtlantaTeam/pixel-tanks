import type { TBotLevel } from './t-battle-rules';
import type { TTankSkinId } from './t-tank-skin-id';
import type { TWorld } from './t-world';

export type TLocale = 'ru' | 'en';

/** Стабильные ключи пульта. Названия файлов и позиция в локальной очереди остаются на устройстве. */
export const MUSIC_CHOICES = [
    'auto',
    'andrey',
    'dj',
    'local',
    'hero',
    'hope',
    'acid',
    'desert',
    'night',
    'steel',
    'party',
] as const;
export type TMusicChoice = (typeof MUSIC_CHOICES)[number];

/** Единая запись в браузере и в аккаунте. Пауза и видимость вкладки сюда не пишутся. */
export type TPlayerSettings = Readonly<{
    version: 1;
    /** auto учитывает порядок языков браузера, явный выбор имеет приоритет. */
    locale: TLocale | 'auto';
    soundOn: boolean;
    musicOn: boolean;
    fxOn: boolean;
    /** Общая громкость от 0 до 1. */
    volume: number;
    choice: TMusicChoice;
    calmHud: boolean;
    botLevel: TBotLevel;
    look: 'auto' | 'classic' | 'wow';
    world: TWorld;
    tankSkinId: TTankSkinId;
}>;

export type TPlayerSettingsPatch = Partial<Omit<TPlayerSettings, 'version'>>;
