import { expect, test, type Page } from './test';

async function open(page: Page) {
  await page.goto('/');
  await page.locator('button.chart-card__trend').click();
  await expect(page.locator('.learn-diagram')).toBeVisible();
}
const grains = (page: Page) => page.locator('.learn-diagram path').nth(1);

test('schéma : cadence, visibilité, fermeture et mouvement réduit dynamique', async ({ page }) => {
  await page.clock.install();
  await open(page);
  const first = await grains(page).getAttribute('d');
  await page.clock.runFor(220);
  expect(await grains(page).getAttribute('d')).not.toBe(first);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  // une image déjà demandée peut encore passer : on attend que le schéma soit figé, puis on vérifie qu'il le reste
  const settled = async () => {
    let d = '';
    await expect(async () => {
      d = (await grains(page).getAttribute('d'))!;
      await page.clock.runFor(440);
      expect(await grains(page).getAttribute('d')).toBe(d);
    }).toPass({ timeout: 3000 });
    return d;
  };
  const hidden = await settled();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(440);
  expect(await grains(page).getAttribute('d')).not.toBe(hidden);
  const moving = await grains(page).getAttribute('d');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => grains(page).getAttribute('d')).not.toBe(moving);
  const still = await settled();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => {
    await page.clock.runFor(220);
    return grains(page).getAttribute('d');
  }).not.toBe(still);
  await page.evaluate(() => {
    const path = document.querySelector('.learn-diagram path:nth-child(2)')!;
    (window as unknown as { changes: number }).changes = 0;
    new MutationObserver(() => (window as unknown as { changes: number }).changes++).observe(path, { attributes: true });
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.evaluate(() => { (window as unknown as { changes: number }).changes = 0; });
  await page.clock.runFor(440);
  expect(await page.evaluate(() => (window as unknown as { changes: number }).changes)).toBe(0);
  await expect(page.locator('.learn-diagram')).toBeHidden();
});

test('phases : barres, couleurs et indication textuelle', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 4, 10) });
  await page.goto('/');
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.runFor(60_000);
  await page.locator('button.chart-card__trend').click();
  await expect(page.locator('.learn__phases [aria-current]')).toContainText('Absorption · maintenant');
  await expect(page.locator('.phase-column--future')).toHaveCount(2);
  await expect(page.locator('.phase-column--future').first()).toHaveCSS('opacity', '0.55');
  const colors = await page.locator('.phase-column--current').evaluate((el) => ({
    actual: getComputedStyle(el).fill, expected: getComputedStyle(el).getPropertyValue('--accent').trim(),
  }));
  expect(colors.actual).toBe(await page.evaluate((color) => { const el = document.createElement('span'); el.style.color = color; document.body.append(el); const value = getComputedStyle(el).color; el.remove(); return value; }, colors.expected));
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.clock.setSystemTime(new Date(2026, 11, 4, 14));
  await page.clock.runFor(31_000);
  await page.locator('button.chart-card__trend').click();
  await expect(page.locator('.phase-column--past')).toHaveCount(2);
  await expect(page.locator('.learn__phases [aria-current]')).toContainText('Élimination · maintenant');
});

for (const [width, height] of [[390, 844], [320, 568], [820, 1180], [1440, 900]]) {
  for (const colorScheme of ['dark', 'light'] as const) {
    test(`schéma fixe accessible ${width}×${height} ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width: width!, height: height! });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await open(page);
      await expect(page.getByRole('img', { name: /Schéma : la caféine passe/ })).toHaveAttribute('aria-label', /toutes les 5 heures/);
      await expect(page.locator('.learn-diagram__legend')).toHaveAttribute('aria-hidden', 'true');
      const before = await grains(page).getAttribute('d');
      await page.waitForTimeout(240);
      expect(await grains(page).getAttribute('d')).toBe(before);
      const xs = [...before!.matchAll(/M(\d+) \d+h1v1h-1z/g)].map((m) => Number(m[1]));
      expect(xs.filter((x) => x >= 32 && x < 64).length).toBeGreaterThan(xs.length / 2);
      const bounds = await page.locator('.learn-diagram').boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width!);
      if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/learn-${width}-${colorScheme}.png` });
    });
  }
}

test('légende et phrase accessible suivent la demi-vie et la langue', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: 'Lente', exact: true }).check();
  await page.getByRole('radio', { name: 'English', exact: true }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('button.chart-card__trend').click();
  await expect(page.locator('.learn-diagram__legend')).toHaveText('DrinkIn the blood · 45 min½ in 7 h');
  await expect(page.locator('.learn-diagram svg')).toHaveAttribute('aria-label', /halving every 7 hours/);
});
