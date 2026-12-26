import { test, expect } from '@playwright/test';

test.use({
    locale: 'ru-RU',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
});

test('проба на гребне и попадание в логотип оставляют все семь снарядов в настоящем бою', async ({
    page,
}) => {
    await page.goto('/');
    await expect(page.locator('main canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Следующий танк' }).tap();
    await page.getByRole('button', { name: 'Пробный выстрел по Терминатору' }).tap();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('link', { name: /выстрелить по логотипу/i }).tap();
    await expect(page).toHaveURL(/\/game\?look=wow$/);
    await expect(page.locator('body > canvas')).toHaveCount(0);
    await expect(page.getByTestId('game-hud')).toHaveAttribute('data-weapons-remaining', '7');
    await page.goBack();
    await expect(page.getByRole('button', { name: /классика · багрянец/i })).toBeVisible();
    await expect(page.locator('main canvas')).toHaveCount(1);
});

test('без движения по-прежнему можно выбрать танк и войти в бой дня', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const canvas = page.locator('main canvas');
    await expect(canvas).toBeVisible();
    const snapshot = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
    const first = await snapshot();
    await page.waitForTimeout(420);
    expect((await snapshot()) === first).toBe(true);
    await page.getByRole('button', { name: 'Предыдущий танк' }).tap();
    expect((await snapshot()) === first).toBe(false);
    await page.getByRole('link', { name: 'Бой дня' }).tap();
    await expect(page).toHaveURL(/\/game\?look=wow&seed=daily-\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator('body > canvas')).toHaveCount(0);
    await expect(page.getByTestId('game-hud')).toHaveAttribute('data-weapons-remaining', '7');
});
