import type { TMusicSettings } from './music';

type TSharedSound = Omit<TMusicSettings, 'localIndex'> & {
    soundOn: boolean;
    locale: 'ru' | 'en' | 'auto';
};

// При сведении веток сюда передаются публичные функции player-settings.
// Не читаем ключ профиля и никогда не передаём туда сведения из IndexedDB.
export type TMusicSettingsPort = {
    getPlayerSettings: () => TSharedSound;
    subscribePlayerSettings: (notify: () => void) => () => void;
    patchPlayerSettings: (patch: Partial<TSharedSound>) => void;
};

export function musicLocale(choice: TSharedSound['locale'], languages: readonly string[]) {
    if (choice !== 'auto') return choice;
    for (const language of languages) {
        const code = language.trim().toLowerCase().split('-')[0];
        if (code === 'ru' || code === 'en') return code;
    }
    return 'en';
}

export function sharedSound({ choice, volume, musicOn, fxOn }: Omit<TMusicSettings, 'localIndex'>) {
    return { choice, volume, musicOn, fxOn };
}
