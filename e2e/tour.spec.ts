import { expect, test, type Page } from './test';

// Une vraie première visite, sans drapeau injecté par les autres recettes.
test.use({ skipTour: false, viewport: { width: 390, height: 844 } });

const tour = (page: Page) => page.locator('.tour__card');
const next = (page: Page) => tour(page).getByRole('button', { name: 'Suivant', exact: true });

// l'écriture IndexedDB est asynchrone : on attend qu'elle soit posée avant de recharger
const tourSaved = (page: Page) => expect.poll(() => page.evaluate(() => new Promise((ok) => {
  const r = indexedDB.open('keyval-store');
  r.onsuccess = () => {
    const g = r.result.transaction('keyval').objectStore('keyval').get('dose:v1:settings');
    g.onsuccess = () => ok(!!g.result?.tourDone);
    g.onerror = () => ok(false);
  };
  r.onerror = () => ok(false);
}))).toBe(true);

// la carte se replace une image après un redimensionnement ou un ajout : on laisse la mesure se poser
async function checkViewport(page: Page) {
  await expect(async () => {
    expect(await page.evaluate(() => ({
      height: document.documentElement.scrollHeight <= innerHeight,
      width: document.documentElement.scrollWidth <= innerWidth,
    }))).toEqual({ height: true, width: true });
    const box = (await tour(page).boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    const step = Number(await page.locator('.tour').getAttribute('data-step'));
    const selectors = ['.chart-card', '.add-panel, .screen > .dock', '.chart-card__plot', '.bed-row', '.header'];
    const zone = (await page.locator(selectors[step - 1]!).boundingBox())!;
    expect(box.y + box.height <= zone.y - 4 || box.y >= zone.y + zone.height + 4
      || box.x + box.width <= zone.x - 4 || box.x >= zone.x + zone.width + 4).toBe(true);
  }).toPass({ timeout: 2000 });
  await expect(tour(page).getByRole('button', { name: 'Passer' })).toBeInViewport();
}

test('la première visite suit le lancement ; Passer persiste au rechargement', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem('dose-launched'));
  await page.goto('/');
  await expect(page.locator('.launch')).toBeVisible();
  await expect(page.locator('.tour')).toHaveCount(0);
  await expect(tour(page)).toBeVisible();
  await expect(page.locator('.launch')).toHaveCount(0);
  await expect(tour(page)).toBeFocused();
  await expect(tour(page)).toHaveAttribute('aria-modal', 'true');
  await expect(tour(page)).toContainText('Prise en main · 1 sur 5');
  await tour(page).getByRole('button', { name: 'Passer' }).click();
  await expect(page.locator('.tour')).toHaveCount(0);
  await tourSaved(page);
  await page.reload();
  await expect(page.locator('.launch')).toHaveCount(0);
  await expect(page.locator('.tour')).toHaveCount(0);
});

test('flèches, Retour, Échap et relance depuis Réglages', async ({ page }) => {
  await page.goto('/');
  await expect(tour(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(tour(page)).toContainText('1 sur 5');
  await page.keyboard.press('ArrowRight');
  await expect(tour(page)).toContainText('2 sur 5');
  await page.keyboard.press('ArrowLeft');
  await expect(tour(page)).toContainText('1 sur 5');
  await next(page).click();
  await tour(page).getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(tour(page)).toContainText('1 sur 5');
  await page.keyboard.press('Escape');
  await expect(page.locator('.tour')).toHaveCount(0);
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  await page.getByRole('button', { name: 'Revoir la prise en main' }).click();
  await expect(page.locator('.sheet-host')).not.toHaveAttribute('data-open');
  await expect(tour(page)).toBeVisible();
  await expect(tour(page)).toBeFocused();
  await expect(tour(page)).toContainText('1 sur 5');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.screen')).toBeVisible();
  await expect(page.locator('.tour')).toHaveCount(0);
});

test('la zone éclairée répond, le voile bloque et le clavier reste dans la visite', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 4, 14, 20) });
  await page.goto('/');
  await expect(tour(page)).toBeVisible();
  await next(page).click();
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await expect(tour(page)).toContainText('2 sur 5');
  const header = (await page.locator('.header').boundingBox())!;
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, { x: header.x + 10, y: header.y + 10 })).toBe('tour__veil');
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.tour__card, .dock'))).toBe(true);
  }
  await next(page).click();
  const plot = (await page.locator('.explore').boundingBox())!;
  await page.locator('.explore__range').click({ position: { x: plot.width * .3, y: plot.height * .5 } });
  await expect(page.locator('.chart-card__trend--add')).toBeVisible();
  await next(page).click();
  await page.locator('.bed-row').click();
  await expect(page.locator('.sheet-host[data-open]')).toBeVisible();
  await expect(page.locator('.tour')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(tour(page)).toContainText('4 sur 5');
  await next(page).click();
  await expect(tour(page)).toContainText('5 sur 5');
  await tour(page).getByRole('button', { name: 'C’est parti' }).click();
  await expect(page.locator('.tour')).toHaveCount(0);
  await tourSaved(page);
  await page.reload();
  await expect(page.locator('.screen')).toBeVisible();
  await expect(page.locator('.tour')).toHaveCount(0);
});

for (const [width, height] of [[390, 844], [320, 568], [820, 1180], [1440, 900]] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`visite ${width} × ${height} ${colorScheme} : étapes et zéro scroll`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      for (let step = 1; step <= 5; step++) {
        await expect(tour(page)).toContainText(`${step} sur 5`);
        await checkViewport(page);
        await page.screenshot({ path: testInfo.outputPath(`tour-${width}-${colorScheme}-${step}.png`), animations: 'disabled' });
        if (step === 2) {
          await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
          await expect(page.locator('.recent__row')).toHaveCount(1);
        }
        if (step < 5) await next(page).click();
      }
      await tour(page).getByRole('button', { name: 'C’est parti' }).click();
      await expect(page.locator('.tour')).toHaveCount(0);
    });
  }
}

test('320 × 568 : texte défilant, carte sans chevauchement et Passer atteignable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(tour(page)).toBeVisible();
  await checkViewport(page);
  const description = page.locator('#tour-description');
  await description.focus();
  await page.keyboard.press('End');
  await expect.poll(() => description.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await tour(page).getByRole('button', { name: 'Passer' }).click();
  await expect(page.locator('.tour')).toHaveCount(0);
});

test('redimensionnement et mouvement réduit : zones remesurées et projecteur fixe', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(tour(page)).toBeVisible();
  await expect(page.locator('.tour__veil')).toHaveCSS('transition-duration', '0s');
  const before = await page.locator('.tour__veil').evaluate((el) => getComputedStyle(el).clipPath);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => page.locator('.tour__veil').evaluate((el) => getComputedStyle(el).clipPath)).not.toBe(before);
  await checkViewport(page);
  await next(page).click();
  await expect(page.locator('.tour__outline')).toHaveCSS('transition-duration', '0s');
  await checkViewport(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.add-panel')).toBeVisible();
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await checkViewport(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: /^Ajouter Double \+130 mg/ }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await checkViewport(page);
});

const nextIsHit = (page: Page) => page.evaluate(() => {
  const b = document.querySelector('.tour__next')!.getBoundingClientRect();
  return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.tour__next');
});

test('étape 2 : le toast d’ajout ne recouvre pas Suivant, il attend la fin de la visite', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 4, 14, 20) });
  await page.goto('/');
  await next(page).click();
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  expect(await nextIsHit(page)).toBe(true);
  await page.clock.runFor(10_000); // bien au-delà des 5 s du toast
  await page.keyboard.press('Escape');
  await expect(page.locator('.tour')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeVisible();
});

test('568 × 320 paysage : à chaque étape, la carte tient à l’écran et Suivant se touche', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/');
  for (let step = 1; step <= 5; step++) {
    await expect(tour(page)).toContainText(`${step} sur 5`);
    const box = (await tour(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(320);
    expect(await nextIsHit(page)).toBe(true);
    await page.keyboard.press('ArrowRight');
  }
});

for (const [width, height] of [[844, 390], [932, 430]] as const) {
  test(`${width} × ${height} paysage : la carte ne couvre jamais la zone éclairée`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    for (let step = 1; step <= 5; step++) {
      await expect(page.locator('.tour')).toHaveAttribute('data-step', String(step));
      await checkViewport(page);
      if (step < 5) await next(page).click();
    }
  });
}
