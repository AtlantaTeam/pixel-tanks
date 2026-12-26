import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.use({ locale: 'ru-RU' });

test('пульт поверх боя возвращает к паузе и сохраняет аудиоконтекст', async ({ page }) => {
    const audio: string[] = [];
    page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/audio/')) audio.push(request.url());
    });
    // Наблюдаем реальную сетку Web Audio. Метки не влияют на время старта.
    await page.addInitScript(() => {
        window.AudioContext = class extends AudioContext {
            constructor(opts?: AudioContextOptions) {
                super(opts);
                const root = document.documentElement;
                root.dataset.contexts = String(Number(root.dataset.contexts ?? 0) + 1);
                this.onstatechange = () => {
                    root.dataset.audioState = this.state;
                };
            }
            createBufferSource() {
                const root = document.documentElement;
                const source = super.createBufferSource();
                const start = source.start.bind(source);
                source.start = (...args) => {
                    const [at = 0] = args;
                    // Периодические эффекты неба тоже зациклены. Входные поля
                    // и границы периода есть только у музыкальных дорожек.
                    if (source.loop && source.loopEnd > 0)
                        root.dataset.beats = (root.dataset.beats ?? '') + at + ',';
                    start(...args);
                };
                return source;
            }
        };
    });
    await page.goto('/');
    const root = page.locator('html');
    const choose = page.getByRole('link', { name: 'Выбрать музыку' });
    await expect(choose).toBeVisible();
    expect(audio).toEqual([]);
    await choose.click();
    await expect(page.getByRole('dialog', { name: 'Выбор музыки' })).toBeVisible();
    const starts = async () =>
        ((await root.getAttribute('data-beats')) ?? '').split(',').filter(Boolean).map(Number);
    await expect.poll(starts).toHaveLength(4);
    await page.getByRole('button', { name: 'Послушать · Ночь' }).click();
    await expect.poll(starts).toHaveLength(8);
    const before = await starts();
    const elapsed = ((before[4] - before[0]) * 125) / 60;
    expect(elapsed).toBeCloseTo(Math.round(elapsed), 7);
    await page.goBack();
    await page.getByRole('link', { name: 'Играть', exact: true }).click();
    await page.getByRole('button', { name: 'Пауза', exact: true }).click();
    const pause = page.getByRole('dialog', { name: 'Пауза' });
    await expect(root).toHaveAttribute('data-audio-state', 'suspended');
    await pause.getByRole('link', { name: 'Выбрать музыку' }).click();
    await expect(page.getByRole('dialog', { name: 'Выбор музыки' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(pause).toBeVisible();
    await expect(root).toHaveAttribute('data-audio-state', 'suspended');
    await pause.getByRole('link', { name: 'В меню', exact: true }).click();
    await expect(root).toHaveAttribute('data-audio-state', 'running');
    await expect(root).toHaveAttribute('data-contexts', '1');
    expect(await starts()).toEqual(before);
});

test('файлы остаются в браузере и доступны после перезагрузки', async ({ page }) => {
    await page.goto('/music');
    const sent: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST' || request.url().includes('my-private-song.mp3'))
            sent.push(request.url());
    });
    await expect(page.getByRole('button', { name: 'Выбрать файлы' })).toBeVisible();
    await page.locator('input[type=file]').setInputFiles({
        name: 'my-private-song.mp3',
        mimeType: 'audio/mpeg',
        buffer: await readFile('public/audio/dj/hope-bass.mp3'),
    });
    const item = page.getByRole('button', { name: /my-private-song\.mp3/ });
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Очистить' }).click();
    await expect(item).toHaveCount(0);
    expect(sent).toEqual([]);
});
