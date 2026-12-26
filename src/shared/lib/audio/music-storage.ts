import { DEFAULT_SETTINGS, DJ_TRACKS, type TMusicSettings } from './music';

const KEY = 'pt-music-v1';
const CHOICES: readonly string[] = ['auto', 'andrey', 'dj', 'local', 'hero', ...DJ_TRACKS];

export function readSettings(): TMusicSettings {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
        return {
            choice: CHOICES.includes(saved.choice) ? saved.choice : DEFAULT_SETTINGS.choice,
            volume: Number.isFinite(saved.volume)
                ? Math.max(0, Math.min(1, saved.volume))
                : DEFAULT_SETTINGS.volume,
            musicOn: saved.musicOn !== false,
            fxOn: saved.fxOn !== false,
            localIndex:
                Number.isSafeInteger(saved.localIndex) && saved.localIndex >= 0
                    ? saved.localIndex
                    : 0,
        };
    } catch {
        return { ...DEFAULT_SETTINGS };
    }
}

export function saveSettings(
    { choice, volume, musicOn, fxOn, localIndex }: TMusicSettings,
    deviceOnly = false,
) {
    try {
        localStorage.setItem(
            KEY,
            JSON.stringify(
                deviceOnly ? { localIndex } : { choice, volume, musicOn, fxOn, localIndex },
            ),
        );
    } catch {
        // При запрете записи выбор живёт до закрытия страницы.
    }
}

/** Весь плейлист меняется одной транзакцией. Даже имена файлов остаются на устройстве. */
export async function localPlaylist(files?: File[]): Promise<File[]> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('pt-music', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('library');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    try {
        return await new Promise<File[]>((resolve, reject) => {
            const tx = db.transaction('library', files ? 'readwrite' : 'readonly');
            const store = tx.objectStore('library');
            const request = files ? store.put(files, 'playlist') : store.get('playlist');
            tx.oncomplete = () => resolve(files ?? request.result ?? []);
            tx.onabort = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}
