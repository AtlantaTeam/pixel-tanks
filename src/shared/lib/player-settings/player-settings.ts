import * as z from 'zod/mini';
import {
    BOT_LEVELS,
    DEFAULT_TANK_SKIN_ID,
    MUSIC_CHOICES,
    TANK_GEOMETRY_IDS,
    TANK_PALETTE_IDS,
    type TPlayerSettings,
} from '@/shared/model';

export const DEFAULT_PLAYER_SETTINGS: TPlayerSettings = {
    version: 1,
    locale: 'auto',
    soundOn: true,
    musicOn: true,
    fxOn: true,
    volume: 0.6,
    choice: 'auto',
    calmHud: false,
    botLevel: 1,
    look: 'classic',
    tankSkinId: DEFAULT_TANK_SKIN_ID,
};

const SKIN_ID = z.templateLiteral([z.enum(TANK_GEOMETRY_IDS), '-', z.enum(TANK_PALETTE_IDS)]);

const MUSIC_FIELDS = {
    musicOn: z.boolean(),
    fxOn: z.boolean(),
    volume: z.number().check(z.gte(0), z.lte(1)),
    choice: z.enum(MUSIC_CHOICES),
};

/** Одна проверка для данных браузера и поля настроек в аккаунте. */
export const PLAYER_SETTINGS_SCHEMA = z.strictObject({
    version: z.literal(1),
    locale: z.enum(['auto', 'ru', 'en']),
    soundOn: z.boolean(),
    ...MUSIC_FIELDS,
    calmHud: z.boolean(),
    botLevel: z.literal(BOT_LEVELS),
    look: z.enum(['classic', 'wow']),
    tankSkinId: SKIN_ID,
}) satisfies z.ZodMiniType<TPlayerSettings>;

export const PLAYER_SETTINGS_KEY = 'pixel-tanks.settings.v1';

function readOldMusic(raw: string | null) {
    if (!raw) return;
    try {
        // Берём только настройки пульта, отбрасываем localIndex и любые данные файлов.
        return z.object(MUSIC_FIELDS).safeParse(JSON.parse(raw)).data;
    } catch {
        return;
    }
}

export function readPlayerSettings(storage: Pick<Storage, 'getItem'>): TPlayerSettings {
    try {
        const saved = storage.getItem(PLAYER_SETTINGS_KEY);
        if (saved !== null) {
            const result = PLAYER_SETTINGS_SCHEMA.safeParse(JSON.parse(saved));
            return result.success ? result.data : DEFAULT_PLAYER_SETTINGS;
        }
        // До первой общей записи сохраняем выбор из прежних настроек звука и скина.
        const skin = SKIN_ID.safeParse(storage.getItem('tank-skin'));
        return {
            ...DEFAULT_PLAYER_SETTINGS,
            ...readOldMusic(storage.getItem('pt-music-v1')),
            soundOn: storage.getItem('audio-mute') !== 'true',
            tankSkinId: skin.success ? skin.data : DEFAULT_PLAYER_SETTINGS.tankSkinId,
        };
    } catch {
        return DEFAULT_PLAYER_SETTINGS;
    }
}
