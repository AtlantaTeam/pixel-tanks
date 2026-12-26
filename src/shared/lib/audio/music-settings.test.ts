import { musicLocale, sharedSound } from './music-settings';
import { DEFAULT_SETTINGS } from './music';
import { MusicSet } from './music-set';

it('берёт первый поддерживаемый язык и уважает явный выбор', () => {
    expect(musicLocale('auto', ['fr', 'en-US', 'ru'])).toBe('en');
    expect(musicLocale('auto', ['ko'])).toBe('en');
    expect(musicLocale('ru', ['en-GB'])).toBe('ru');
});

it('передаёт в общий профиль только четыре поля пульта', () => {
    const session = new MusicSet();
    const saved = {
        ...sharedSound(DEFAULT_SETTINGS),
        soundOn: true,
        locale: 'en' as const,
        volume: 0.7,
    };
    const patchPlayerSettings = vi.fn();
    const unsubscribe = vi.fn();
    const stop = session.bindSettings({
        getPlayerSettings: () => saved,
        subscribePlayerSettings: () => unsubscribe,
        patchPlayerSettings,
    });
    expect(session.panel.getState().locale).toBe('en');
    expect(session.panel.getState().settings.volume).toBe(0.7);
    session.configure({ choice: 'night', localIndex: 55 });
    expect(patchPlayerSettings).toHaveBeenCalledWith({
        choice: 'night',
        musicOn: true,
        fxOn: true,
        volume: 0.7,
    });
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
    localStorage.clear();
});
