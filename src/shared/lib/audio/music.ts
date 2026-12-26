import type { EWeaponKind, TMusicChoice } from '@/shared/model';
import catalog from './catalog.json';

export const TRACKS = catalog;
export type TTrack = keyof typeof TRACKS;
export const DJ_TRACKS = ['hope', 'acid', 'desert', 'night', 'steel', 'party'] as const;
export type TDjTrack = (typeof DJ_TRACKS)[number];
export type TMusicPlace = 'hero' | 'menu' | 'battle' | 'workshop' | 'leaders';
export type TSky = 'day' | 'night' | 'sunset';
export type { TMusicChoice };
export type TMusicEvent =
    | {
          type:
              'aim' | 'cancel' | 'land' | 'bot' | 'victory' | 'defeat' | 'draw' | 'drone' | 'cover';
      }
    | { type: 'shot'; seconds: number; weapon?: EWeaponKind }
    | { type: 'impact'; weapon: EWeaponKind }
    | { type: 'health'; low: boolean };

export type TMusicSettings = {
    choice: TMusicChoice;
    volume: number;
    musicOn: boolean;
    fxOn: boolean;
    localIndex: number;
};

export const DEFAULT_SETTINGS: TMusicSettings = {
    choice: 'auto',
    volume: 0.6,
    musicOn: true,
    fxOn: true,
    localIndex: 0,
};

// В горах тему по-прежнему задаёт время суток. Остальные миры
// приходят из поля боя или записи, независимо от настроек зрителя.
const WORLD_TRACKS = {
    desert: 'desert',
    winter: 'hope',
    city: 'acid',
    moon: 'night',
    volcano: 'steel',
} as const satisfies Record<string, TDjTrack>;
const SKY_TRACKS = { day: 'desert', night: 'night', sunset: 'acid' } as const;

export type TScene = {
    place: TMusicPlace;
    classic: boolean;
    world?: 'mountains' | keyof typeof WORLD_TRACKS;
    sky: TSky;
    weather?: 'clear' | 'rain' | 'snow' | 'sandstorm';
    maxWind?: number;
    low: boolean;
    outcome?: 'victory' | 'defeat' | 'draw';
};

export const HOME: TScene = { place: 'hero', classic: false, sky: 'day', low: false };

export function pickTrack(choice: TMusicChoice, scene: TScene): TTrack | 'local' {
    const { place, classic, sky, world, outcome } = scene;
    if (choice === 'andrey' || (choice === 'auto' && classic)) {
        return place === 'battle' && !outcome ? 'battle' : 'menu';
    }
    if (choice !== 'auto' && choice !== 'dj') return choice;
    if (!classic && outcome === 'victory') return 'party';
    if (!classic && outcome === 'draw') return 'hope';
    if (place === 'workshop') return 'acid';
    if (place === 'leaders') return 'desert';
    if (!classic && world && world !== 'mountains') return WORLD_TRACKS[world];
    return place === 'battle' ? SKY_TRACKS[sky] : 'hope';
}

export function nextChoice(choice: TTrack | 'local'): TMusicChoice {
    if (choice === 'battle' || choice === 'menu') return 'hope';
    if (choice === 'hero') return 'andrey';
    if (choice === 'local') return 'local';
    return DJ_TRACKS[DJ_TRACKS.indexOf(choice) + 1] ?? 'hero';
}
