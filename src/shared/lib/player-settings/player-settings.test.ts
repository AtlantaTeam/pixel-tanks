import { beforeEach, describe, expect, it } from 'vitest';
import {
    DEFAULT_PLAYER_SETTINGS,
    PLAYER_SETTINGS_KEY,
    PLAYER_SETTINGS_SCHEMA,
    readPlayerSettings,
    resolveBattleLook,
} from './player-settings';

describe('запись настроек игрока', () => {
    beforeEach(() => localStorage.clear());

    it('в старой записи без нового поля восстанавливает только недостающее', () => {
        localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify({ locale: 'ru', choice: 'acid' }));
        expect(readPlayerSettings(localStorage)).toEqual({
            ...DEFAULT_PLAYER_SETTINGS,
            locale: 'ru',
            choice: 'acid',
            look: 'auto',
        });
    });

    it('пропускает новые поля и читает знакомые поля будущей версии', () => {
        localStorage.setItem(
            PLAYER_SETTINGS_KEY,
            JSON.stringify({ version: 3, botLevel: 5, extra: true }),
        );
        expect(readPlayerSettings(localStorage)).toEqual({
            ...DEFAULT_PLAYER_SETTINGS,
            botLevel: 5,
        });
    });

    it('битая громкость не сбрасывает звук и выбор танка', () => {
        const saved = {
            ...DEFAULT_PLAYER_SETTINGS,
            soundOn: false,
            tankSkinId: 'heavy-amber',
            volume: -5,
        };
        localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify(saved));
        expect(readPlayerSettings(localStorage)).toEqual({
            ...saved,
            volume: DEFAULT_PLAYER_SETTINGS.volume,
        });
    });

    it('автоматический вид определяется только при запуске, явный выбор сохраняется', () => {
        expect(DEFAULT_PLAYER_SETTINGS.look).toBe('auto');
        expect(resolveBattleLook('auto')).toBe('wow');
        expect(resolveBattleLook('classic')).toBe('classic');
        expect(resolveBattleLook('wow')).toBe('wow');
    });

    it('с первого запуска переносит прежние звук и танк', () => {
        localStorage.setItem('audio-mute', 'true');
        localStorage.setItem('tank-skin', 'heavy-amber');

        expect(readPlayerSettings(localStorage)).toEqual({
            ...DEFAULT_PLAYER_SETTINGS,
            soundOn: false,
            tankSkinId: 'heavy-amber',
        });
    });

    it('предпочитает общую запись даже при наличии старых ключей', () => {
        const settings = { ...DEFAULT_PLAYER_SETTINGS, locale: 'en', botLevel: 5 };
        localStorage.setItem('audio-mute', 'true');
        localStorage.setItem('tank-skin', 'heavy-amber');
        localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify(settings));

        expect(readPlayerSettings(localStorage)).toEqual(settings);
    });

    it('из временной записи пульта берёт только общие поля', () => {
        const panel = { choice: 'local', volume: 0.3, musicOn: true, fxOn: false };
        localStorage.setItem('pt-music-v1', JSON.stringify({ ...panel, localIndex: 2 }));

        expect(readPlayerSettings(localStorage)).toEqual({ ...DEFAULT_PLAYER_SETTINGS, ...panel });
    });

    it('при обновлении пульта оставляет пригодные поля предыдущей версии', () => {
        localStorage.setItem(
            'pt-music-v1',
            JSON.stringify({ choice: 'steel', volume: 'loud', fxOn: false }),
        );
        expect(readPlayerSettings(localStorage)).toEqual({
            ...DEFAULT_PLAYER_SETTINGS,
            choice: 'steel',
            fxOn: false,
        });
    });

    it('испорченные данные пульта не сбрасывают выключенный звук', () => {
        localStorage.setItem('pt-music-v1', '{');
        localStorage.setItem('audio-mute', 'true');

        expect(readPlayerSettings(localStorage).soundOn).toBe(false);
    });

    it.each(['{', 'null', '{"version": 5}'])(
        'восстанавливает дефолты при битой записи %s',
        (raw) => {
            localStorage.setItem(PLAYER_SETTINGS_KEY, raw);
            expect(readPlayerSettings(localStorage)).toEqual(DEFAULT_PLAYER_SETTINGS);
        },
    );

    it('работает при недоступном хранилище', () => {
        const storage = {
            getItem() {
                throw new Error('Нет доступа');
            },
        };
        expect(readPlayerSettings(storage)).toEqual(DEFAULT_PLAYER_SETTINGS);
    });

    it.each([
        { locale: 'de' },
        { version: 2 },
        { volume: 1.1 },
        { volume: -1 },
        { botLevel: 4 },
        { look: 'kids' },
        { tankSkinId: 'fake-amber' },
        { choice: 'мой-файл.mp3' },
        { choice: 'local', localIndex: 3 },
    ])('отклоняет посторонние или недопустимые данные %j', (patch) => {
        const result = PLAYER_SETTINGS_SCHEMA.safeParse({ ...DEFAULT_PLAYER_SETTINGS, ...patch });
        expect(result.success).toBe(false);
    });
});

it('восстанавливает выбранный мир, а при устаревшем ключе сохраняет остальные настройки', () => {
    for (const world of ['moon', 'lost']) {
        localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify({ world, botLevel: 5 }));
        expect(readPlayerSettings(localStorage)).toMatchObject({
            world: world === 'moon' ? 'moon' : 'mountains',
            botLevel: 5,
        });
    }
});
