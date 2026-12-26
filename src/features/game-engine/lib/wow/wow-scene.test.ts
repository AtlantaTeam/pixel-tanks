import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

describe('Загрузка атласа обложки', () => {
    it('две сцены ждут одну декодированную текстуру', async () => {
        const { loadHeroParts } = await import('./wow-scene');
        const decode = vi.fn().mockResolvedValue(undefined);
        const image = { src: '', onload: () => {}, decode };
        const ctor = vi.fn(function () {
            return image;
        });
        vi.stubGlobal('Image', ctor);
        const first = loadHeroParts();
        const second = loadHeroParts();
        image.onload();
        expect(await first).toBe(image);
        expect(await second).toBe(image);
        expect(ctor).toHaveBeenCalledOnce();
        expect(decode).toHaveBeenCalledOnce();
        expect(image.src).toBe('/game/hero-parts.png');
    });

    it('при ошибке сети даёт движку перейти на обычную арену', async () => {
        const { loadHeroParts } = await import('./wow-scene');
        const image = { src: '', onerror: () => {} };
        vi.stubGlobal(
            'Image',
            class {
                constructor() {
                    return image;
                }
            },
        );
        const pending = loadHeroParts();
        image.onerror();
        await expect(pending).resolves.toBeUndefined();
        const retry = loadHeroParts();
        expect(retry).not.toBe(pending);
        image.onerror();
        await retry;
    });
});
