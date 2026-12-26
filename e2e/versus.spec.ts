import { writeFile } from 'node:fs/promises';
import { expect, test, type Page, type Locator, type CDPSession } from '@playwright/test';

const field = async (page: Page) =>
    page.evaluate(() => {
        const state = window.__gameDebug?.getSnapshot();
        return [state?.player, state?.enemy];
    });

async function pull(touch: CDPSession, right: boolean) {
    // Живые события Chromium, включая захват пальца и отпускание над ареной.
    const from = { x: 195, y: 340, id: 1 };
    const to = { x: 195 + (right ? 29 : -29), y: 369, id: 1 };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const mode of ['duel', 'team'] as const) {
    test(
        mode + ' — передача, личный запас, реванш и просмотр без повторного ввода',
        async ({ browser, baseURL }, info) => {
            test.setTimeout(180_000);
            const phone = mode === 'duel';
            const page = await browser.newPage({
                baseURL,
                locale: 'ru-RU',
                hasTouch: phone,
                isMobile: phone,
                viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
            });
            const touch = phone ? await page.context().newCDPSession(page) : null;
            const press = (target: Locator) => (phone ? target.tap() : target.click());
            const deck = page.getByTestId('game-hud');
            const trigger = deck.locator('.fire-control');
            const pass = page.getByTestId('pass-turn');
            const result = page.locator('#game-over-title');
            try {
                await page.goto('/game?mode=' + mode + '&seed=4196&world=moon');
                await expect(trigger).toBeEnabled({ timeout: 30000 });
                const before = await field(page);
                const origin = await page.evaluate(() => performance.timeOrigin);
                await page.screenshot({ path: info.outputPath('start.png') });
                for (let i = 0; i < 14; i++) {
                    const next = i % 2;
                    const right = mode === 'duel' && next === 1;
                    if (i) {
                        await expect(pass.or(result)).toBeVisible({ timeout: 30000 });
                        if (await result.count()) break;
                        if (i === 1) {
                            await page.screenshot({ path: info.outputPath('pass.png') });
                            await expect(trigger).toBeDisabled();
                        }
                        await press(pass);
                    }
                    await expect(trigger).toBeEnabled();
                    await expect(deck).toHaveAttribute('data-pilot', String(next));
                    await expect(deck).toHaveAttribute(
                        'data-weapons-remaining',
                        String(7 - Math.floor(i / 2)),
                    );
                    await expect(page.locator('main')).toHaveAttribute(
                        'data-turn',
                        right ? 'enemy' : 'player',
                    );
                    if (i < 2) await press(deck.locator('[data-weapon-kind="heavy"]'));
                    if (touch) await pull(touch, right);
                    else await trigger.click();
                    await expect(deck).toHaveAttribute(
                        'data-weapons-remaining',
                        String(6 - Math.floor(i / 2)),
                    );
                }
                await expect(result).toBeVisible({ timeout: 30000 });
                await page.screenshot({ path: info.outputPath('end.png') });
                const hp = await page
                    .getByRole('meter', { includeHidden: true })
                    .evaluateAll((nodes) => nodes.map((el) => el.getAttribute('aria-valuenow')!));
                expect(hp).toHaveLength(2);
                const playback = await page
                    .getByRole('link', { name: 'Смотреть бой' })
                    .getAttribute('href');
                expect(playback).toMatch(/^\/replay\//);
                const title = await result.textContent();
                await press(page.getByRole('button', { name: /Реванш/ }));
                await expect(trigger).toBeEnabled();
                await expect(deck).toHaveAttribute('data-pilot', '1');
                await expect(deck).toHaveAttribute('data-assisted', 'true');
                await expect(deck).toHaveAttribute('data-weapons-remaining', '7');
                expect(await field(page)).toEqual(before);
                expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
                await page.screenshot({ path: info.outputPath('revenge.png') });
                await page.goto(playback!);
                await expect(page.getByRole('button', { name: 'Смотреть снова' })).toBeVisible({
                    timeout: 100000,
                });
                await expect(pass).toHaveCount(0);
                await expect(page.getByTestId('verified-result')).toHaveCount(0);
                const finalScore = page.getByTestId('replay-hud').locator('.text-hud');
                await expect(finalScore).toHaveText(hp);
                await writeFile(
                    info.outputPath('match.json'),
                    JSON.stringify(
                        {
                            title,
                            href: playback,
                            end: { hp: hp.map(Number) },
                            replay: { hp: (await finalScore.allTextContents()).map(Number) },
                        },
                        null,
                        2,
                    ),
                );
                await page.screenshot({ path: info.outputPath('replay.png') });
            } finally {
                await page.close();
            }
        },
    );
}
