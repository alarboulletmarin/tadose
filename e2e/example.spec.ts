import { expect, test, type Page } from './test';

// Journée d'exemple (SPEC §5.1) : à part, en mémoire, jamais mêlée aux vraies prises.
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const open = (page: Page) => page.getByRole('button', { name: /^(Voir un exemple|See an example)$/ });
const close = (page: Page) => page.getByRole('button', { name: /^(Quitter l’exemple|Leave the example)$/ });
const title = (page: Page) => page.locator('.header__title');
const marks = (page: Page) => page.locator('[data-mark]');

async function start(page: Page, now = at(4, 9)) {
  await page.clock.install({ time: now });
  await page.goto('/');
}

/** Tout ce que l'app a écrit, tel quel. */
const stored = (page: Page) => page.evaluate(() => new Promise<string>((ok) => {
  const r = indexedDB.open('keyval-store');
  r.onsuccess = () => {
    const store = r.result.transaction('keyval').objectStore('keyval');
    const keys = store.getAllKeys();
    const values = store.getAll();
    values.onsuccess = () => { r.result.close(); ok(JSON.stringify([keys.result, values.result])); };
  };
}));

const noScroll = (page: Page) => page.evaluate(() => {
  const e = document.documentElement;
  return e.scrollHeight <= innerHeight && e.scrollWidth <= innerWidth;
});

test.use({ viewport: { width: 390, height: 844 } });

test('retirer l’espresso de 22h fait baisser le reste au coucher, le remettre le ramène', async ({ page }) => {
  await start(page);
  await open(page).click();
  await expect(title(page)).toHaveText('Exemple');
  await expect(marks(page)).toHaveCount(3);
  await expect(page.locator('.bed-row__value')).toHaveText('≈ 90 mg');
  await expect(page.locator('.chart-card__mg')).toHaveText('90');
  await page.getByRole('button', { name: 'Retirer l’espresso de 22h' }).click();
  await expect(marks(page)).toHaveCount(2);
  await expect(page.locator('.bed-row__value')).toHaveText('≈ 32 mg');
  await expect(page.locator('.example-bar').getByRole('status')).toHaveText('Au coucher : 32 mg estimés sans l’espresso de 22h00.');
  await page.getByRole('button', { name: 'Le remettre' }).click();
  await expect(page.locator('.bed-row__value')).toHaveText('≈ 90 mg');
  await expect(marks(page)).toHaveCount(3);
});

test('rien n’est enregistré : stockage, Journal et suivi inchangés', async ({ page }) => {
  await start(page, at(3, 9));
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click(); // une vraie prise la veille
  await expect.poll(() => stored(page)).toContain('esp');
  await page.clock.setSystemTime(at(4, 9));
  await page.reload();
  await expect(open(page)).toBeVisible();
  // ce que montrent le Journal et le suivi
  const sheets = async () => {
    const seen: string[] = [];
    for (const button of ['.recent__all', '.header__actions button[aria-label^="Suivi"]']) {
      await page.locator(button).click();
      await page.clock.runFor(1000);
      seen.push(await page.getByRole('dialog').innerText());
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    return seen;
  };
  const seen = await sheets();
  const before = await stored(page);
  await open(page).click();
  await page.locator('.recent__row').first().click(); // sélectionne le repère de 22h
  await page.getByRole('button', { name: /^Supprimer Espresso/ }).click();
  await expect(marks(page)).toHaveCount(2);
  await marks(page).first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); // aucune feuille dans l'exemple
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await close(page).click();
  await expect(page.locator('.toast:not([data-leaving])').getByRole('button', { name: 'Annuler' })).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
  await expect(page.locator('.recent__count')).toHaveText('0');
  expect(await stored(page)).toBe(before);
  expect(await sheets()).toEqual(seen);
  await page.reload();
  await expect(marks(page)).toHaveCount(0);
  expect(await stored(page)).toBe(before);
});

test('Échap désélectionne puis quitte, et le focus revient au bouton', async ({ page }) => {
  await start(page);
  await open(page).focus();
  await page.keyboard.press('Enter');
  await expect(close(page)).toBeFocused();
  await page.locator('.recent__row').first().click();
  await expect(page.locator('.chart-card__actions')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.chart-card__actions')).toHaveCount(0);
  await expect(title(page)).toHaveText('Exemple');
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveText('Aujourd’hui');
  await expect(open(page)).toBeFocused();
});

test('quitter au milieu d’un geste rend la vraie journée', async ({ page }) => {
  await start(page);
  const before = await stored(page);
  for (const target of ['[data-mark]', '.explore__range']) {
    await open(page).click();
    const box = (await page.locator(target).first().boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, y, { steps: 4 });
    await page.keyboard.press('Escape');
    if (await title(page).textContent() === 'Exemple') await page.keyboard.press('Escape');
    await expect(title(page)).toHaveText('Aujourd’hui');
    await page.mouse.move(box.x + 90, y, { steps: 4 });
    await page.mouse.up();
    await expect(marks(page)).toHaveCount(0);
    await expect(page.locator('.dock__band')).toHaveCount(0);
  }
  expect(await stored(page)).toBe(before);
});

test('jamais sur une journée qui a des prises, ni sur un jour passé', async ({ page }) => {
  await start(page);
  await expect(open(page)).toBeVisible();
  await page.getByRole('button', { name: 'Jour précédent' }).click();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Jour suivant' }).click();
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await expect(marks(page)).toHaveCount(1);
  await expect(open(page)).toHaveCount(0);
});

test('un « Annuler » en attente ne survit pas à l’ouverture de l’exemple', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await marks(page).focus();
  await page.keyboard.press('Delete');
  await open(page).click();
  await expect(page.locator('.toast:not([data-leaving])')).toHaveCount(0);
  await expect(title(page)).toHaveText('Exemple');
});

test('tout retirer, puis passer 6h : l’exemple tient et la sortie rend la vraie journée', async ({ page }) => {
  await start(page, at(5, 5, 50));
  await open(page).click();
  for (const left of [2, 1, 0]) {
    await marks(page).first().focus();
    await page.keyboard.press('Delete');
    await expect(marks(page)).toHaveCount(left);
  }
  await expect(page.locator('.recent__empty')).toHaveText('Aucune prise ce jour.');
  await expect(page.locator('.bed-row__value')).toHaveText('< 1 mg');
  await page.clock.setSystemTime(at(5, 6, 10));
  await page.clock.runFor(31_000);
  await expect(title(page)).toHaveText('Exemple');
  await close(page).click();
  await expect(title(page)).not.toHaveText('Exemple');
  await expect(marks(page)).toHaveCount(0);
  await page.reload();
  await expect(title(page)).toHaveText('Aujourd’hui');
  await expect(open(page)).toBeVisible();
});

test('réglages de la personne ignorés : coucher à 21h, l’exemple garde 23h', async ({ page }) => {
  await page.addInitScript(() => {
    const r = indexedDB.open('keyval-store');
    r.onsuccess = () => r.result.transaction('keyval', 'readwrite').objectStore('keyval')
      .put({ tourDone: true, halfLifeH: 7, bedtime: '21:00', theme: 'auto', lang: 'auto', shortcuts: ['esp', 'dbl', 'noi'] }, 'dose:v1:settings');
  });
  await start(page);
  await expect(page.locator('.bed-row__title')).toContainText('21h');
  await open(page).click();
  await expect(page.locator('.bed-row__title')).toContainText('23h');
  await expect(page.locator('.bed-row__value')).toHaveText('≈ 90 mg');
});

test.describe('dans la visite', () => {
  test.use({ skipTour: false });
  test('l’étape 1 ouvre l’exemple, en sortir y ramène', async ({ page }) => {
    await start(page);
    const card = page.locator('.tour__card');
    await card.getByRole('button', { name: 'Voir un exemple' }).click();
    await expect(card).toHaveCount(0);
    await expect(title(page)).toHaveText('Exemple');
    await page.keyboard.press('Escape');
    await expect(card).toContainText('1 sur 5');
    await expect(card).toBeFocused();
    await card.getByRole('button', { name: 'Suivant' }).click();
    await expect(card.getByRole('button', { name: 'Voir un exemple' })).toHaveCount(0);
  });

  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1440, 900]] as const) for (const locale of ['fr-FR', 'en-US']) {
    test.describe(`${width} × ${height} ${locale}`, () => {
      test.use({ viewport: { width, height }, locale });
      test('la carte tient avec le bouton', async ({ page }) => {
        await start(page);
        const card = page.locator('.tour__card');
        await expect(card).toBeInViewport({ ratio: 1 });
        for (const b of await card.getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
        expect(await card.evaluate((e) => e.scrollWidth <= e.clientWidth && [...e.querySelectorAll('button')].every((b) => b.offsetHeight < 50))).toBe(true);
        if (process.env.EXAMPLE_SHOTS) await page.screenshot({ path: `${process.env.EXAMPLE_SHOTS}/tour-${width}x${height}-${locale}.png` });
      });
    });
  }
});

test.describe('PWA installée', () => {
  test('le retour du téléphone quitte l’exemple', async ({ page }) => {
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q === '(display-mode: standalone)' ? { ...real(q), matches: true } as MediaQueryList : real(q));
    });
    await start(page);
    await open(page).click();
    await expect.poll(() => page.evaluate(() => history.state?.doseSheet)).toBe(1);
    await page.goBack();
    await expect(title(page)).toHaveText('Aujourd’hui');
    // la croix consomme l'entrée : pas de retour fantôme
    await open(page).click();
    await expect.poll(() => page.evaluate(() => history.state?.doseSheet)).toBe(1);
    await close(page).click();
    await expect.poll(() => page.evaluate(() => history.state?.doseSheet ?? null)).toBe(null);
    await expect(title(page)).toHaveText('Aujourd’hui');
  });
});

for (const [width, height] of [[320, 568], [375, 553], [390, 844], [640, 900], [834, 1194], [844, 390], [1024, 768], [1440, 900]] as const) {
  for (const locale of ['fr-FR', 'en-US']) {
    test.describe(`${width} × ${height} ${locale}`, () => {
      test.use({ viewport: { width, height }, locale, colorScheme: width === 390 ? 'light' : 'dark' });
      test('zéro scroll, « Exemple » lisible, rien ne déborde', async ({ page }) => {
        await start(page);
        const check = async (name: string) => {
          expect.soft(await noScroll(page), name).toBe(true);
          const cut = await page.locator('.example-bar, .example-bar *, .header__title, .recent__list, .recent__empty, .recent__example').evaluateAll((els) =>
            els.filter((e) => {
              const r = e.getBoundingClientRect();
              // en hauteur, l'interligne serré du titre et les cibles de 44 px (::after) dépassent exprès
              const tall = !e.matches('.header__title, button') && e.scrollHeight > e.clientHeight + 1;
              return tall || e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight + 1;
            }).map((e) => `${e.className || e.tagName} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`));
          expect.soft(cut, name).toEqual([]);
          if (process.env.EXAMPLE_SHOTS) await page.screenshot({ path: `${process.env.EXAMPLE_SHOTS}/${width}x${height}-${locale}-${name}.png` });
        };
        await expect.soft(open(page)).toBeInViewport({ ratio: 1, timeout: 500 });
        await check('empty');
        await open(page).click();
        await page.clock.runFor(2000);
        await expect(title(page)).toHaveText(locale === 'fr-FR' ? 'Exemple' : 'Example');
        await expect.soft(title(page)).toBeInViewport({ ratio: 1, timeout: 500 });
        await check('open');
        await page.locator('.example-bar button').click();
        await page.clock.runFor(2000);
        await check('removed');
      });
    });
  }
}
