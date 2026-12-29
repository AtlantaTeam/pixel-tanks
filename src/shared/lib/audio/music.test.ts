import { statSync } from 'node:fs';
import { DJ_TRACKS, HOME, TRACKS, nextChoice, pickTrack, type TScene } from './music';
import { LAYERS } from './music-mixer';

const BATTLE: TScene = { ...HOME, place: 'battle' };

describe('Каталог и выбор сета', () => {
    it.each(DJ_TRACKS)('запускает %s меньше чем с мегабайта аудио', (key) => {
        const track = TRACKS[key];
        expect(track.author).toBeTruthy();
        expect(track.link).toBeTruthy();
        const files = track.file.includes('{layer}')
            ? LAYERS.map((layer) => track.file.replace('{layer}', layer))
            : [track.file];
        const bytes = files.reduce((sum, path) => sum + statSync('public' + path).size, 0);
        expect(bytes).toBeGreaterThan(0);
        expect(bytes).toBeLessThan(1_000_000);
    });
    it('даёт классике Андрея, а новому виду выбирает по небу и исходу', () => {
        expect(pickTrack('auto', { ...BATTLE, classic: true })).toBe('battle');
        expect(pickTrack('andrey', HOME)).toBe('menu');
        expect(pickTrack('auto', HOME)).toBe('hope');
        expect(pickTrack('auto', BATTLE)).toBe('desert');
        expect(pickTrack('auto', { ...BATTLE, sky: 'night' })).toBe('night');
        expect(pickTrack('dj', { ...BATTLE, sky: 'sunset', classic: true })).toBe('acid');
        expect(pickTrack('dj', { ...BATTLE, low: true })).toBe(pickTrack('dj', BATTLE));
        expect(pickTrack('auto', { ...BATTLE, low: true, outcome: 'victory' })).toBe('party');
    });
    it('берёт мир боя или записи, уважает закрепление и сохраняет старые горы', () => {
        const scene = { ...BATTLE, sky: 'sunset' } as const;
        expect(pickTrack('auto', { ...scene, world: 'mountains' })).toBe(pickTrack('auto', scene));
        expect(pickTrack('auto', { ...scene, world: 'moon' })).toBe('night');
        expect(pickTrack('auto', { ...scene, world: 'volcano' })).toBe('steel');
        expect(pickTrack('hope', { ...scene, world: 'volcano' })).toBe('hope');
        expect(pickTrack('auto', { ...scene, world: 'moon', classic: true })).toBe('battle');
    });
    it('не перебивает закреплённый трек даже при смене места', () => {
        expect(pickTrack('night', HOME)).toBe('night');
        expect(pickTrack('local', { ...BATTLE, outcome: 'victory' })).toBe('local');
        expect(pickTrack('acid', { ...BATTLE, classic: true })).toBe('acid');
        expect(nextChoice('party')).toBe('hero');
        expect(nextChoice('hero')).toBe('andrey');
        expect(nextChoice('menu')).toBe('hope');
    });
});
