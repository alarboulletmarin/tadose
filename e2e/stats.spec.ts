import { expect, test, type Page } from './test';

const SHOTS = process.env.SHOTS_DIR;
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', hasTouch: true });
const dialog = (page: Page) => page.getByRole('dialog');

// 1er déc. : espresso 8h ; 3 déc. : double espresso 22h ; aujourd'hui (ven. 4) : espresso 8h
async function open(page: Page) {
  await page.clock.install({ time: at(1, 8) });
  await page.goto('/');
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.setSystemTime(at(3, 22));
  await page.getByRole('button', { name: /^Ajouter Double \+130 mg/ }).click();
  await page.clock.setSystemTime(at(4, 8));
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.setSystemTime(at(4, 14, 20));
  await page.clock.runFor(31_000);
}
async function shot(page: Page, name: string) {
  await page.clock.runFor(1000);
  await page.waitForTimeout(450);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}
const fits = async (page: Page) => {
  expect(await page.locator('.screen').evaluate((s) => s.scrollHeight <= s.clientHeight)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
};

test('le bouton Suivi de l’en-tête ouvre la semaine : 7 jours nommés, à venir désactivés', async ({ page }) => {
  await open(page);
  await fits(page);
  await page.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
  const d = dialog(page);
  await expect(d.getByRole('heading', { name: 'Suivi' })).toBeVisible();
  await expect(d.getByRole('heading', { name: 'Cette semaine' })).toBeVisible();
  await expect(d.getByText('Touche un jour pour voir son détail.')).toBeVisible();
  await expect(d.getByText('400 mg, repère EFSA')).toBeVisible();
  await expect(d.getByRole('button', { name: /^Lun\. 30 nov\., 0 mg, 0 mg estimés au coucher$/ })).toBeVisible();
  await expect(d.getByRole('button', { name: /^Mar\. 1 déc\., \d+ mg, \d+ mg estimés au coucher$/ })).toBeEnabled();
  await expect(d.getByRole('button', { name: 'Sam. 5 déc., à venir' })).toBeDisabled();
  await expect(d.getByRole('button', { name: 'Dim. 6 déc., à venir' })).toBeDisabled();
  // résumé pour lecteurs d'écran
  await expect(d.getByText(/^Caféine bue par jour, Cette semaine : /)).toHaveCount(1);
  // tuiles de la première prise (mar.) à aujourd'hui (ven.) : 4 jours
  await expect(d.getByText('4 jours comptés')).toBeVisible();
  await expect(d.getByText('Des estimations et des repères, jamais des objectifs.')).toBeVisible();
  await expect(d.getByText(/^\d+ sur 4$/)).toBeVisible();
});

test('toucher un jour : détail, puis « Voir ce jour » affiche ce jour', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
  const d = dialog(page);
  const tue = d.getByRole('button', { name: /^Mar\. 1 déc\./ });
  await tue.click();
  await expect(tue).toHaveAttribute('aria-pressed', 'true');
  await expect(d.getByText(/^\d+ mg bus · ≈ \d+ mg au coucher · dernière à 8h00$/)).toBeVisible();
  await tue.click(); // retoucher désélectionne
  await expect(d.getByText('Touche un jour pour voir son détail.')).toBeVisible();
  // un jour sans boisson
  await d.getByRole('button', { name: /^Mer\. 2 déc\./ }).click();
  await expect(d.getByText(/^Aucune boisson caféinée · ≈ \d+ mg au coucher$/)).toBeVisible();
  await tue.click();
  await d.getByRole('button', { name: 'Voir ce jour' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('.header__title')).toHaveText(/^mar\. 1 déc\.$/i);
});

test('semaine et mois : chevrons plafonnés à la période en cours', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
  const d = dialog(page);
  const next = d.getByRole('button', { name: 'Semaine suivante' });
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await d.getByRole('button', { name: 'Semaine précédente' }).click();
  await expect(d.getByRole('heading', { name: 'La semaine dernière' })).toBeVisible();
  await expect(d.getByRole('button', { name: /^Lun\. 23 nov\./ })).toBeVisible();
  await d.getByRole('button', { name: 'Semaine précédente' }).click();
  await expect(d.getByRole('heading', { name: /^Du 16 au 22 nov\.$/ })).toBeVisible();
  // avant la première prise : aucun jour compté, pas de faux 0 mg
  await expect(d.locator('.stats__tiles strong')).toHaveText(['—', '—', '—', '—']);
  await next.click();
  await next.click();
  await expect(d.getByRole('heading', { name: 'Cette semaine' })).toBeVisible();
  await next.click({ force: true }); // plafonné
  await expect(d.getByRole('heading', { name: 'Cette semaine' })).toBeVisible();

  await d.getByRole('radio', { name: 'Mois' }).check();
  await expect(d.getByRole('heading', { name: 'Décembre 2026' })).toBeVisible();
  await expect(d.getByRole('button', { name: /déc\./ })).toHaveCount(31);
  await expect(d.getByRole('button', { name: /à venir$/ })).toHaveCount(27);
  await expect(d.getByText('4 jours comptés')).toBeVisible();
  await expect(d.getByText('400 mg et plus')).toBeVisible();
  await d.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(d.getByRole('heading', { name: 'Novembre 2026' })).toBeVisible();
  await expect(d.locator('.stats__tiles strong')).toHaveText(['—', '—', '—', '—']);
  await expect(d.getByRole('button', { name: 'Mois suivant' })).not.toHaveAttribute('aria-disabled', 'true');
  await d.getByRole('button', { name: 'Mois suivant' }).click();
  await d.getByRole('button', { name: /^Jeu\. 3 déc\./ }).click();
  await expect(d.getByText(/mg bus · ≈ \d+ mg au coucher · dernière à 22h00/)).toBeVisible();
});

test('Journal → Suivi : retour « ‹ Journal », plus de bloc 7 jours', async ({ page }) => {
  await open(page);
  await page.locator('.recent__all').click();
  const d = dialog(page);
  await expect(d.getByText('7 derniers jours')).toHaveCount(0);
  await d.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
  await expect(d.getByRole('heading', { name: 'Suivi' })).toBeVisible();
  await d.getByRole('button', { name: /Journal/ }).click();
  await expect(d.getByRole('heading', { name: 'Journal' })).toBeVisible();
  await d.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
  await page.keyboard.press('Escape'); // Échap dépile : retour au Journal
  await expect(d.getByRole('heading', { name: 'Journal' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
});

for (const [width, height] of [[390, 844], [320, 568]] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`rendu ${width} × ${height}, ${scheme} : rien ne déborde`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      await fits(page);
      await shot(page, `home-${width}-${scheme}`);
      await page.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click();
      const d = dialog(page);
      await d.getByRole('button', { name: /^Mar\. 1 déc\./ }).click();
      await shot(page, `stats-week-${width}-${scheme}`);
      const body = d.locator('.sheet__body');
      expect(await body.evaluate((s) => s.scrollWidth <= s.clientWidth)).toBe(true);
      await d.getByRole('radio', { name: 'Mois' }).check();
      await d.getByRole('button', { name: /^Jeu\. 3 déc\./ }).click();
      await shot(page, `stats-month-${width}-${scheme}`);
      await d.getByRole('button', { name: 'Mois précédent' }).click();
      await d.locator('.stats__tiles').scrollIntoViewIfNeeded();
      await shot(page, `stats-empty-${width}-${scheme}`);
      await d.getByRole('button', { name: 'Mois suivant' }).click();
      expect(await body.evaluate((s) => s.scrollWidth <= s.clientWidth)).toBe(true);
      // cibles de 44 px
      for (const b of await d.locator('.stats__day:not(:disabled), .stats__cell:not(:disabled)').all()) {
        const r = await b.evaluate((e) => {
          const a = getComputedStyle(e, '::after');
          return { w: parseFloat(a.width), h: parseFloat(a.height) };
        });
        expect(r.h).toBeGreaterThanOrEqual(44);
        expect(r.w).toBeGreaterThanOrEqual(44);
      }
    });
  }
}
