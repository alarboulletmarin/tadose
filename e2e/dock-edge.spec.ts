import { expect, test } from './test';

const formats = [[320, 568], [375, 553], [375, 667], [390, 844], [430, 932], [820, 1180], [1280, 800], [1440, 900]] as const;

for (const [width, height] of formats) for (const colorScheme of ['light', 'dark'] as const) {
  test(`${width} × ${height} ${colorScheme}: pixel rule on the dock edge, no grain above it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    await page.clock.install({ time: new Date(2026, 11, 4, 14, 20) });
    await page.goto('/');
    await expect(page.locator('.dock')).toBeVisible();
    await page.locator('.dock__shortcut').first().click();
    await page.clock.runFor(6000);
    // le panache a été retiré (#8) : la liste touche toujours le dock, il passait sous la dernière prise
    await expect(page.locator('.dock-plume')).toHaveCount(0);
    if (width >= 1024) expect(await page.locator('.dock').evaluate(el => getComputedStyle(el, '::before').display)).toBe('none');
    else expect(await page.locator('.dock').evaluate(el => getComputedStyle(el, '::before').backgroundImage)).toContain('data:image/svg+xml');
    if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/dock-${width}-${height}-${colorScheme}.png` });
  });
}
