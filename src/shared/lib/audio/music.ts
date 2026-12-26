import type { EWeaponKind } from '@/shared/model';
import catalog from './catalog.json';

export const TRACKS = catalog;
export type TTrack = keyof typeof TRACKS;
export const DJ_TRACKS = ['hope', 'acid', 'desert', 'night', 'steel', 'party'] as const;
export type TDjTrack = (typeof DJ_TRACKS)[number];
export type TMusicPlace = 'hero' | 'menu' | 'battle' | 'workshop' | 'leaders';
export type TSky = 'day' | 'night' | 'sunset';
export type TMusicChoice = 'auto' | 'andrey' | 'dj' | 'local' | 'hero' | TDjTrack;
export type TMusicEvent =
    | {
          type:
              'aim' | 'cancel' | 'land' | 'bot' | 'victory' | 'defeat' | 'draw' | 'drone' | 'cover';
      }
    | { type: 'shot'; seconds: number }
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

export type TScene = {
    place: TMusicPlace;
    classic: boolean;
    sky: TSky;
    weather?: 'clear' | 'rain' | 'snow' | 'sandstorm';
    maxWind?: number;
    low: boolean;
    outcome?: 'victory' | 'defeat' | 'draw';
};

export const HOME: TScene = { place: 'hero', classic: false, sky: 'day', low: false };

export function pickTrack(choice: TMusicChoice, scene: TScene): TTrack | 'local' {
    const { place, classic, sky, low, outcome } = scene;
    if (choice === 'andrey' || (choice === 'auto' && classic)) {
        return place === 'battle' && !outcome ? 'battle' : 'menu';
    }
    if (choice !== 'auto' && choice !== 'dj') return choice;
    if (outcome === 'victory') return 'party';
    if (outcome === 'draw') return 'hope';
    if (place === 'workshop') return 'acid';
    if (place === 'leaders') return 'desert';
    if (place !== 'battle') return 'hope';
    if (low) return 'steel';
    return { day: 'desert', night: 'night', sunset: 'acid' }[sky] as TDjTrack;
}

export function nextChoice(choice: TTrack | 'local'): TMusicChoice {
    if (choice === 'battle' || choice === 'menu') return 'hope';
    if (choice === 'hero') return 'andrey';
    if (choice === 'local') return 'local';
    return DJ_TRACKS[DJ_TRACKS.indexOf(choice) + 1] ?? 'hero';
}
