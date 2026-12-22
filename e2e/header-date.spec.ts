import { expect, test } from './test';

// un jour passé : la date n'apparaît qu'une fois, en entier, sans points de suspension
const sizes = [[430, 932], [390, 844], [375, 667], [320, 568], [820, 1180]] as const;
for (const [locale, today] of [['fr-FR', 'Aujourd’hui'], ['en-US', 'Today']] as const) {
  for (const [width, height] of sizes) {
    test.describe(`${locale} ${width}`, () => {
      test.use({ locale, viewport: { width, height } });
      test('jours passés : date unique et entière', async ({ page }) => {
        // jeudi 10 décembre : on remonte jusqu'au mercredi 2 (jour au nom le plus long)
        await page.clock.install({ time: new Date(2026, 11, 10, 14, 20) });
        await page.goto('/');
        const title = page.locator('.header__title');
        await expect(title).toHaveText(today);
        for (let i = 1; i <= 8; i++) {
          await page.getByRole('button', { name: /Jour précédent|Previous day/ }).click();
          const t = (await title.textContent())!;
          expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          if (i >= 2) {
            await expect(page.locator('.header__date')).toHaveCount(0);
            expect(t).toMatch(/\d/);
          }
        }
      });
    });
  }
}

// passage de 6h, app restée ouverte (SPEC §9, Minuit) : aujourd'hui suit l'horloge, un jour passé reste où il est
for (const [name, before, after] of [
  ['vide', 'Aujourd’hui', 'Aujourd’hui'],
  ['avec une prise', 'Aujourd’hui', 'Aujourd’hui'],
  ['hier affiché', 'Hier', 'jeu. 3 déc.'],
] as const) {
  test(`passage de 6h, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.install({ time: new Date(2026, 11, 5, 5, 50) });
    await page.goto('/');
    const title = page.locator('.header__title');
    if (name === 'avec une prise') await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
    if (name === 'hier affiché') await page.getByRole('button', { name: 'Jour précédent' }).click();
    await expect(title).toHaveText(before);
    await page.clock.setSystemTime(new Date(2026, 11, 5, 5, 59));
    await page.clock.runFor(30_000);
    await expect(title).toHaveText(before);
    for (const day of [5, 6]) { // deux matins de suite
      await page.clock.setSystemTime(new Date(2026, 11, day, 6, 0));
      await page.clock.runFor(31_000);
      await expect(title).toHaveText(after);
      await expect(page.locator('.recent__count')).toHaveText('0');
    }
  });
}
