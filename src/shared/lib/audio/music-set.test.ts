import { MusicSet } from './music-set';
import { HOME } from './music';

describe('Общий сет', () => {
    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });
    it('помнит выбор между экземплярами и не запрашивает звук без касания', async () => {
        const fetchSpy = vi.spyOn(globalThis, 'fetch');
        const session = new MusicSet();
        session.choose('night');
        session.configure({ volume: 0.35 });
        const restored = new MusicSet();
        await restored.restore();
        expect(restored.panel.getState().settings).toMatchObject({ choice: 'night', volume: 0.35 });
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(restored.phase()).toBe(0);
        expect(restored.level()).toBe(0);
    });
    it('после финала игнорирует запоздалые сигналы предыдущего боя', () => {
        const set = new MusicSet();
        set.locate({ ...HOME, place: 'battle' });
        set.event({ type: 'health', low: true });
        expect(set.panel.getState().scene.low).toBe(true);
        set.event({ type: 'victory' });
        set.event({ type: 'defeat' });
        expect(set.panel.getState().scene.outcome).toBe('victory');
        set.locate(HOME);
        set.event({ type: 'health', low: true });
        expect(set.panel.getState().scene).toEqual(HOME);
    });
    it('перебирает локальный список по кругу, даже если IndexedDB недоступна', async () => {
        const set = new MusicSet();
        const fetchSpy = vi.spyOn(globalThis, 'fetch');
        await set.replaceFiles([new File(['a'], 'one.mp3'), new File(['b'], 'two.mp3')]);
        set.next();
        expect(set.panel.getState().settings.localIndex).toBe(1);
        set.next();
        expect(set.panel.getState().settings.localIndex).toBe(0);
        expect(fetchSpy).not.toHaveBeenCalled();
        await set.replaceFiles([]);
        expect(set.panel.getState().settings.choice).toBe('auto');
    });
});
