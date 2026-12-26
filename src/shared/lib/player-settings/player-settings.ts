import * as z from 'zod/mini';
import {
    BOT_LEVELS,
    DEFAULT_WORLD,
    WORLDS,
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
    look: 'auto',
    world: DEFAULT_WORLD,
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
    look: z.enum(['auto', 'classic', 'wow']),
    world: z.enum(WORLDS),
    tankSkinId: SKIN_ID,
}) satisfies z.ZodMiniType<TPlayerSettings>;

export const PLAYER_SETTINGS_KEY = 'pixel-tanks.settings.v1';

/** При выпуске меняется только здесь. Сохранённое auto остаётся auto. */
export function resolveBattleLook(look: TPlayerSettings['look']): 'classic' | 'wow' {
    return look === 'auto' ? 'wow' : look;
}

/** Мягкое чтение старых и более новых записей. Запись по-прежнему проверяется строго. */
export function restorePlayerSettings(value: unknown): TPlayerSettings {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return DEFAULT_PLAYER_SETTINGS;
    const restored = { ...DEFAULT_PLAYER_SETTINGS };
    for (const [key, schema] of Object.entries(PLAYER_SETTINGS_SCHEMA.shape)) {
        if (!Object.hasOwn(value, key)) continue;
        const field = schema.safeParse(Reflect.get(value, key));
        if (field.success) Object.assign(restored, { [key]: field.data });
    }
    return restored;
}

function readOldMusic(raw: string | null) {
    if (!raw) return;
    try {
        // Берём только настройки пульта, отбрасываем localIndex и любые данные файлов.
        const { musicOn, fxOn, choice, volume } = restorePlayerSettings(JSON.parse(raw));
        return { musicOn, fxOn, choice, volume };
    } catch {
        return;
    }
}

export function readPlayerSettings(storage: Pick<Storage, 'getItem'>): TPlayerSettings {
    try {
        const saved = storage.getItem(PLAYER_SETTINGS_KEY);
        if (saved !== null) {
            return restorePlayerSettings(JSON.parse(saved));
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
