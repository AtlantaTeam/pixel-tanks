export { resolveLocale as musicLocale } from '@/shared/lib/i18n';
import type { TMusicSettings } from './music';

type TSharedSound = Omit<TMusicSettings, 'localIndex'> & {
    soundOn: boolean;
    locale: 'ru' | 'en' | 'auto';
};

// Не читаем ключ профиля и никогда не передаём туда сведения из IndexedDB.
export type TMusicSettingsPort = {
    getPlayerSettings: () => TSharedSound;
    subscribePlayerSettings: (notify: () => void) => () => void;
    patchPlayerSettings: (patch: Partial<TSharedSound>) => void;
};

export function sharedSound({ choice, volume, musicOn, fxOn }: Omit<TMusicSettings, 'localIndex'>) {
    return { choice, volume, musicOn, fxOn };
}
