import { DEFAULT_SETTINGS } from './music';
import { readSettings, saveSettings } from './music-storage';

describe('Предпочтения музыки', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
    });
    it('восстанавливает выбор, уровень и выключатели, без имён файлов', () => {
        const settings = {
            ...DEFAULT_SETTINGS,
            choice: 'local' as const,
            localIndex: 2,
            volume: 0.13,
            fxOn: false,
        };
        const data = { ...settings, files: ['личное.mp3'] };
        saveSettings(data);
        expect(readSettings()).toEqual(settings);
        expect(localStorage.getItem('pt-music-v1')).not.toContain('личное');
    });
    it('отвергает повреждённую запись и неизвестный выбор', () => {
        localStorage.setItem('pt-music-v1', 'null');
        expect(readSettings()).toEqual(DEFAULT_SETTINGS);
        localStorage.setItem(
            'pt-music-v1',
            '{"volume":21,"choice":"file:///test","localIndex":-2}',
        );
        expect(readSettings()).toEqual({ ...DEFAULT_SETTINGS, volume: 1 });
    });
    it('не блокирует игру при запрете хранения', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error();
        });
        expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    });
});
