import { musicLocale, sharedSound, type TMusicSettingsPort } from './music-settings';
import { DEFAULT_SETTINGS, HOME, pickTrack } from './music';
import { MusicSet } from './music-set';

it('берёт первый поддерживаемый язык и уважает явный выбор', () => {
    expect(musicLocale('auto', ['fr', 'en-US', 'ru'])).toBe('en');
    expect(musicLocale('auto', ['ko'])).toBe('en');
    expect(musicLocale('ru', ['en-GB'])).toBe('ru');
});

it('после смены вида и перезагрузки хранит два выбора, общий уровень и отдельные позиции очереди', async () => {
    const saved: ReturnType<TMusicSettingsPort['getPlayerSettings']> = {
        ...sharedSound(DEFAULT_SETTINGS),
        choice: 'night',
        soundOn: true,
        locale: 'ru',
    };
    const port: TMusicSettingsPort = {
        getPlayerSettings: () => saved,
        subscribePlayerSettings: () => () => {},
        patchPlayerSettings: (patch) => Object.assign(saved, patch),
    };
    const classic = { ...HOME, classic: true, place: 'battle' as const };
    const set = new MusicSet();
    const detach = set.bindSettings(port);
    try {
        await set.restore();
        set.configure({ localIndex: 2 });
        set.locate(classic);
        expect(pickTrack(set.panel.getState().settings.choice, classic)).toBe('battle');
        set.configure({ choice: 'acid', localIndex: 5, volume: 0.41 });
        expect(saved.choice).toBe('night');
        set.locate(HOME);
        expect(set.panel.getState().settings).toMatchObject({
            choice: 'night',
            localIndex: 2,
            volume: 0.41,
        });
        set.choose('steel');
        const fresh = new MusicSet();
        fresh.locate(classic);
        const off = fresh.bindSettings(port);
        await fresh.restore();
        expect(fresh.panel.getState().settings).toMatchObject({
            choice: 'acid',
            localIndex: 5,
            volume: 0.41,
        });
        fresh.locate(HOME);
        expect(fresh.panel.getState().settings).toMatchObject({ choice: 'steel', localIndex: 2 });
        off();
    } finally {
        detach();
        localStorage.clear();
    }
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
