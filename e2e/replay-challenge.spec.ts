import { expect, test, type Page } from '@playwright/test';

const start = async (page: Page) => {
    await page.waitForFunction(
        () =>
            window.__gameDebug?.getSnapshot()?.player &&
            document.querySelector('.game-canvas')?.getAttribute('data-engine-mode') === 'idle',
    );
    return page.evaluate(() => {
        const state = window.__gameDebug?.getSnapshot();
        const canvas = document.querySelector<HTMLCanvasElement>('.game-canvas');
        return {
            player: state?.player,
            enemy: state?.enemy,
            width: canvas?.width,
            height: canvas?.height,
        };
    });
};

test('друг открывает ссылку на телефоне, видит тот же счёт и начинает свой бой на той же карте', async ({
    page,
    browser,
}, testInfo) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/game?seed=4196');
    const initial = await start(page);
    const origin = await page.evaluate(() => performance.timeOrigin);
    const result = page.locator('#game-over-title');
    const deck = page.getByTestId('game-hud');
    await expect(deck).toHaveAttribute('data-weapons-remaining', '7');
    await page.screenshot({ path: testInfo.outputPath('open.png') });

    // Тот же угол и одна поправка силы. Порядок расхода отличается от начального.
    await page.getByRole('button', { name: 'Уменьшить силу', exact: true }).click();
    for (const [i, kind] of [
        'digger',
        'heavy',
        'high-explosive',
        'cluster',
        'cluster',
        'high-explosive',
        'high-explosive',
    ].entries()) {
        if (await result.count()) break;
        await deck.locator('[data-weapon-kind="' + kind + '"]').click();
        await deck.getByRole('button', { name: /^Огонь ·/ }).click();
        await expect(deck).toHaveAttribute('data-weapons-remaining', String(6 - i));
        if (i === 0) {
            await page.waitForFunction(() => window.__gameDebug?.getSnapshot()?.bulletInFlight);
            await page.getByRole('button', { name: 'Пауза', exact: true }).click();
            await expect(page.getByRole('dialog', { name: 'Пауза' })).toBeVisible();
            const frame = () =>
                page
                    .getByTestId('game-canvas')
                    .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
            const frozen = await frame();
            await page.keyboard.press('ArrowDown');
            await page.waitForTimeout(300);
            expect((await frame()) === frozen).toBe(true);
            await page.getByRole('button', { name: 'Продолжить' }).click();
        }
        await page.waitForFunction(
            () =>
                document.querySelector('#game-over-title') ||
                document.querySelector<HTMLButtonElement>('.battle-deck .fire-control')
                    ?.disabled === false,
            undefined,
            { timeout: 30000 },
        );
    }
    await expect(result).toBeVisible();
    const hp = await page
        .locator('.battle-hud [role=meter]')
        .evaluateAll((nodes) => nodes.map((el) => el.getAttribute('aria-valuenow')));
    await page.screenshot({ path: testInfo.outputPath('end.png') });
    await page.getByRole('button', { name: 'Вызвать друга' }).click();
    await expect(page.getByRole('button', { name: 'Ссылка на бой скопирована' })).toBeVisible();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(new URL(url).pathname).toMatch(/^\/replay\/[A-Za-z0-9_-]+$/);
    expect(new URL(url).origin).toBe(new URL(page.url()).origin);
    await page.getByRole('button', { name: 'Та же карта' }).click();
    await expect(result).toBeHidden();
    expect(await start(page)).toEqual(initial);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
    await expect(deck).toHaveAttribute('data-weapons-remaining', '7');

    const friend = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1,
        locale: 'en-GB',
    });
    try {
        await friend.goto(url);
        await expect(friend.getByTestId('verified-result')).toHaveText(/^Score: \d+$/, {
            timeout: 100000,
        });
        await expect(friend.getByTestId('replay-hud').locator('.text-hud')).toHaveText(
            hp.map(String),
        );
        await friend.screenshot({ path: testInfo.outputPath('replay.png') });
        await friend.getByRole('link', { name: 'Beat my score' }).tap();
        await friend.waitForURL(/\/game\?.*challenge=/);
        expect(await start(friend)).toEqual(initial);
        await expect(friend.getByTestId('game-hud')).toHaveAttribute('data-weapons-remaining', '7');
        await expect(friend.getByRole('dialog')).toHaveCount(0);
        await friend.screenshot({ path: testInfo.outputPath('challenge.png') });
        await friend.getByRole('button', { name: /^Fire ·/ }).tap();
        await expect(friend.getByTestId('game-hud')).toHaveAttribute('data-weapons-remaining', '6');
    } finally {
        await friend.close();
    }
});
