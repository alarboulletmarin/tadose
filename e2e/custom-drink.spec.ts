// Ma boisson (SPEC §6, §9.2, §9.3) : création, réutilisation, export, et prises passées intactes.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './test';

const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m).getTime();
const SHOTS = process.env.SHOTS_DIR;
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

type Drink = { id: string; name: string; mg: number; mgPer100?: number; volumeMl?: number };

const dialog = (page: Page) => page.getByRole('dialog');
const field = (page: Page, name: string) => dialog(page).getByLabel(name, { exact: true });
const submit = (page: Page) => dialog(page).locator('button[type="submit"]');
const live = (page: Page) => page.locator('.toast:not(.toast--leaving)');
const shortcuts = (page: Page) => page.locator('.dock__shortcut');
const openSettings = (page: Page) => page.getByRole('button', { name: 'Réglages', exact: true }).click();

async function open(page: Page) {
  await page.clock.install({ time: at(14) });
  await page.goto('/');
}

/** Recharge une fois l'écriture faite : un rechargement immédiat coupe une transaction IndexedDB en cours. */
async function reloadOnceSaved(page: Page, key: 'settings' | 'drinks' | 'intakes', saved: (value: string) => boolean) {
  await expect.poll(async () => saved(await page.evaluate((k) => new Promise<string>((done) => {
    const request = indexedDB.open('keyval-store');
    request.onsuccess = () => {
      const get = request.result.transaction('keyval').objectStore('keyval').get(`dose:v1:${k}`);
      get.onsuccess = () => { request.result.close(); done(JSON.stringify(get.result ?? null)); };
    };
  }), key))).toBe(true);
  await page.reload();
}

async function openForm(page: Page) {
  await page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click();
  await dialog(page).getByRole('button', { name: 'Perso', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Créer ma boisson' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Ma boisson' })).toBeVisible();
}

async function create(page: Page, name: string, mg: string) {
  await openForm(page);
  await field(page, 'Nom').fill(name);
  await field(page, 'Caféine').fill(mg);
  await submit(page).click();
}

const fileOf = (drinks: Drink[], over: object = {}) =>
  JSON.stringify({ app: 'tadose', format: 2, exportedAt: '', settings: {}, intakes: [], drinks, ...over });

async function importFile(page: Page, content: string) {
  await openSettings(page);
  await page.locator('input[type="file"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(content) });
}

async function exported(page: Page) {
  await openSettings(page);
  const download = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: /Exporter mes données/ }).click();
  const data = JSON.parse(readFileSync(await (await download).path(), 'utf-8'));
  await page.keyboard.press('Escape');
  return data;
}

test('créer par portion : de retour dans Ajouter, cochée, ajoutée à l’heure choisie, gardée au rechargement', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click();
  await dialog(page).getByRole('button', { name: '15 minutes plus tôt' }).click();
  await dialog(page).getByRole('button', { name: 'Perso', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Créer ma boisson' }).click();
  await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
  await field(page, 'Nom').fill('  Mon café  ');
  await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
  await field(page, 'Caféine').fill('95');
  await expect(dialog(page).getByRole('status')).toHaveText('Soit 95 mg par portion.');
  await field(page, 'Caféine').press('Enter');

  const mine = dialog(page).getByRole('button', { name: /^Mon café/ });
  await expect(mine).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog(page).locator('.add__hour')).toHaveText('13h45');
  await dialog(page).locator('.add__cta').click();
  await expect(live(page)).toContainText('Mon café ajouté à 13h45');
  await expect(page.locator('.recent__row')).toContainText('Mon café');
  await expect(page.locator('.recent__row')).toContainText('95 mg');

  await reloadOnceSaved(page, 'intakes', (v) => v.includes('Mon café'));
  await page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click();
  await dialog(page).getByRole('button', { name: 'Perso', exact: true }).click();
  await expect(mine).toHaveAttribute('aria-pressed', 'false');
});

test('créer pour 100 ml × volume, avec une virgule ; la saisie se retrouve dans Modifier', async ({ page }) => {
  await open(page);
  await openForm(page);
  await field(page, 'Nom').fill('Canette');
  await dialog(page).getByRole('radio', { name: 'Pour 100 ml' }).check();
  await field(page, 'Caféine').fill('31,5');
  await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
  await field(page, 'Volume bu').fill('330');
  await expect(dialog(page).getByRole('status')).toHaveText('Soit 104 mg par portion.');
  await submit(page).click();
  await page.keyboard.press('Escape');

  const { format, drinks } = await exported(page);
  expect(format).toBe(2);
  expect(drinks).toEqual([{ id: expect.any(String), name: 'Canette', mg: 104, mgPer100: 31.5, volumeMl: 330 }]);
  await openSettings(page);
  await dialog(page).getByRole('button', { name: 'Modifier Canette, 104 mg' }).click();
  await expect(field(page, 'Caféine')).toHaveValue('31,5');
  await expect(field(page, 'Volume bu')).toHaveValue('330');
});

test('bornes : le bouton reste inactif et ne crée rien', async ({ page }) => {
  await open(page);
  await openForm(page);
  const off = async (is: boolean) => expect(submit(page)).toHaveAttribute('aria-disabled', String(is));
  await field(page, 'Nom').fill('x');
  for (const [mg, invalid] of [['', true], ['0', false], ['500', false], ['501', true], ['-5', true], ['abc', true], ['100000', true]] as const) {
    await field(page, 'Caféine').fill(mg);
    await off(invalid);
  }
  await expect(dialog(page).getByRole('status')).toHaveText('Indique une dose de 0 à 500 mg.');
  await submit(page).click({ force: true }); // Playwright attend sinon la fin d'aria-disabled
  await field(page, 'Caféine').press('Enter');
  await expect(dialog(page).getByRole('heading', { name: 'Ma boisson' })).toBeVisible();

  await dialog(page).getByRole('radio', { name: 'Pour 100 ml' }).check();
  for (const [mg, ml, invalid] of [['25', '2000', false], ['25', '2001', true], ['26', '2000', true], ['25', '0', true], ['25', '1', false]] as const) {
    await field(page, 'Caféine').fill(mg);
    await field(page, 'Volume bu').fill(ml);
    await off(invalid);
  }
  await field(page, 'Nom').fill('   ');
  await off(true);
  await field(page, 'Nom').fill('é'.repeat(60));
  await expect(field(page, 'Nom')).toHaveValue('é'.repeat(40));
  await off(false);
});

test('se glisse sur la courbe', async ({ page }) => {
  await open(page);
  await create(page, 'Mon café', '95');
  await page.waitForTimeout(500); // transition CSS de la feuille
  const from = (await dialog(page).getByRole('button', { name: /^Mon café/ }).boundingBox())!;
  const chart = (await page.locator('.dither-chart svg').first().boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(chart.x + chart.width / 2, from.y - 40, { steps: 5 });
  await page.mouse.move(chart.x + chart.width / 2, chart.y + chart.height / 2, { steps: 5 });
  await expect(page.locator('.chart-card__hint')).toContainText('Mon café');
  await page.mouse.up();
  await expect(live(page)).toContainText(/Mon café ajouté à/);
  await expect(page.locator('.recent__row')).toHaveCount(1);
});

test('devient un raccourci ; la modifier ou la supprimer ne touche pas aux prises passées', async ({ page }) => {
  await open(page);
  await create(page, 'Mon café', '95');
  await page.keyboard.press('Escape');
  await openSettings(page);
  await dialog(page).getByRole('button', { name: /^Raccourci 1/ }).click();
  await dialog(page).getByRole('button', { name: 'Perso', exact: true }).click();
  await dialog(page).getByRole('button', { name: /^Mon café/ }).click();
  await page.keyboard.press('Escape');
  await expect(shortcuts(page).first()).toContainText('Mon café');
  await reloadOnceSaved(page, 'settings', (v) => !v.includes('"shortcuts":["esp"'));
  await shortcuts(page).first().click();
  await expect(live(page)).toContainText('Mon café ajouté');
  const before = (await exported(page)).intakes;
  expect(before).toEqual([{ id: expect.any(String), drinkId: expect.any(String), name: 'Mon café', mg: 95, takenAt: expect.any(Number) }]);

  // modifier : le raccourci suit, pas la prise
  await openSettings(page);
  await dialog(page).getByRole('button', { name: 'Modifier Mon café, 95 mg' }).click();
  await field(page, 'Nom').fill('Ma tasse');
  await field(page, 'Caféine').fill('120');
  await submit(page).click();
  await page.keyboard.press('Escape');
  await expect(shortcuts(page).first()).toContainText('Ma tasse');
  await expect(shortcuts(page).first()).toContainText('+120 mg');
  expect((await exported(page)).intakes).toEqual(before);

  // supprimer : l'emplacement reprend Espresso, Annuler remet tout
  await openSettings(page);
  await dialog(page).getByRole('button', { name: 'Modifier Ma tasse, 120 mg' }).click();
  await dialog(page).getByRole('button', { name: 'Supprimer la boisson' }).click();
  await expect(shortcuts(page).first()).toContainText('Espresso');
  await expect(page.locator('.recent__row')).toContainText('Mon café');
  await live(page).filter({ hasText: 'Ma tasse supprimé' }).getByRole('button', { name: 'Annuler' }).click();
  await expect(shortcuts(page).first()).toContainText('Ma tasse');

  await openSettings(page);
  await dialog(page).getByRole('button', { name: 'Modifier Ma tasse, 120 mg' }).click();
  await dialog(page).getByRole('button', { name: 'Supprimer la boisson' }).click();
  await expect(shortcuts(page).first()).toContainText('Espresso');
  await reloadOnceSaved(page, 'drinks', (v) => v === '[]');
  await expect(shortcuts(page)).toHaveText([/Espresso/, /Double/, /Thé noir/]);
  const after = await exported(page);
  expect(after.intakes).toEqual(before);
  expect(after.drinks).toEqual([]);
});

test('export puis import sur un autre appareil ; Annuler retire boissons et prises', async ({ page, browser }) => {
  await open(page);
  await create(page, 'Mon café', '95');
  await dialog(page).locator('.add__cta').click();
  const file = JSON.stringify(await exported(page));

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const other = await context.newPage();
  await other.addInitScript(() => sessionStorage.setItem('dose-launched', '1'));
  await other.goto('/');
  await other.getByRole('button', { name: 'Passer' }).click();
  await importFile(other, file);
  await expect(live(other)).toContainText('1 prise ajoutée · 1 boisson');
  await live(other).getByRole('button', { name: 'Annuler' }).click();
  expect(await exported(other)).toMatchObject({ intakes: [], drinks: [] });
  await importFile(other, file);
  await importFile(other, file); // la seconde fois, tout est déjà là
  await expect(live(other).filter({ hasText: '0 ajoutée · 1 déjà là' })).toBeVisible();
  expect(await exported(other)).toMatchObject(JSON.parse(file).drinks.length ? { drinks: JSON.parse(file).drinks, intakes: JSON.parse(file).intakes } : {});
  await context.close();
});

test('un fichier format 1 s’importe et garde les boissons de l’appareil ; un format 2 abîmé est refusé', async ({ page }) => {
  await open(page);
  await create(page, 'Mon café', '95');
  await page.keyboard.press('Escape');
  const intakes = [{ id: 'a', drinkId: 'esp', name: 'Espresso', mg: 60, takenAt: at(8) }];
  await importFile(page, JSON.stringify({ app: 'dose', format: 1, settings: {}, intakes }));
  await expect(live(page)).toContainText('1 prise ajoutée');
  await expect(live(page)).not.toContainText('boisson');
  await importFile(page, fileOf([{ id: 'm1', name: 'x' } as Drink]));
  await expect(live(page).filter({ hasText: 'Fichier non reconnu' })).toBeVisible();
  const { drinks, intakes: kept } = await exported(page);
  expect(drinks.map((d: Drink) => d.name)).toEqual(['Mon café']);
  expect(kept).toEqual(intakes);
});

const NAMES: [string, string][] = [
  ['vide', ''],
  ['un', 'x'],
  ['quarante', 'Cold brew très long du coin de la rue 40'],
  ['sans-espace', 'W'.repeat(40)],
  ['accents', 'Crème brûlée à l’Œuf'],
  ['emoji', '☕️👩‍🍳🇫🇷 Mug'],
  ['cjk', '抹茶ラテ 大きいサイズ'],
  ['icu', "{n} <b>l'eau</b> | \\ #"],
];

for (const [width, height, scheme] of [[320, 568, 'dark'], [390, 844, 'light'], [1280, 800, 'light']] as const) {
  test.describe(`noms limites ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, colorScheme: scheme });
    for (const [slug, name] of NAMES) {
      test(`nom « ${slug} »`, async ({ page }) => {
        const desktop = width >= 1024;
        const shot = async (view: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-${slug}-${view}.png` }); };
        await open(page);
        await importFile(page, fileOf([{ id: 'm1', name, mg: 95 }, { id: 'm2', name: 'Autre', mg: 500 }]));
        await expect(live(page)).toContainText('2 boissons');
        const shown = name || 'Boisson';
        await openSettings(page);
        await dialog(page).getByRole('button', { name: /^Raccourci 2/ }).click();
        await dialog(page).getByRole('button', { name: 'Perso', exact: true }).click();
        await shot('raccourci');
        await dialog(page).locator('.row').first().click();
        await page.keyboard.press('Escape');
        await expect(shortcuts(page).nth(1)).toContainText(shown);

        // les toasts cachés pendant les feuilles attendent : on ne garde que le dernier
        await shortcuts(page).nth(1).click();
        await expect(live(page).filter({ hasText: 'ajouté' }).last()).toContainText(shown);
        await expect(page.locator('.recent__name').first()).toHaveText(shown);
        await page.waitForTimeout(500);
        await shot('ecran');
        if (!desktop) await page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click();
        const picker = desktop ? page.locator('.add-panel') : dialog(page);
        await picker.getByRole('button', { name: 'Perso', exact: true }).click();
        await picker.locator('.add__drink').nth(1).click();
        await expect(picker.locator('.add__cta')).toContainText(shown);
        await page.waitForTimeout(500);
        await shot('ajouter');

        // rien ne déborde de l'écran, ni une tuile de sa place
        for (const sel of ['.dock__shortcut', '.add__drink', '.add__cat', '.recent__row', '.toast']) {
          for (const el of await page.locator(sel).all()) {
            const over = await el.evaluate((n) => n.scrollWidth - n.clientWidth);
            expect(over, sel).toBeLessThanOrEqual(1);
          }
        }
        expect(await page.locator('.screen').evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
      });
    }

    for (const n of [0, 1, 7, 8, 20]) {
      test(`${n} boissons : zéro scroll, « Créer » atteignable, catégories lisibles`, async ({ page }) => {
        const desktop = width >= 1024;
        await open(page);
        if (n) await importFile(page, fileOf(Array.from({ length: n }, (_, i) => ({ id: `m${i}`, name: `Boisson ${i + 1}`, mg: i }))));
        if (!desktop) await page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click();
        const picker = desktop ? page.locator('.add-panel') : dialog(page);
        await picker.getByRole('button', { name: 'Perso', exact: true }).click();
        await expect(picker.locator('.add__drink')).toHaveCount(n + 1);
        await page.waitForTimeout(500);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-n${n}.png` });
        // la pastille tombe sur l'option cochée, à chaque catégorie, et chaque libellé tient dans sa case
        for (const cat of await picker.locator('.add__cat').all()) {
          await cat.click();
          const [thumb, box] = [(await picker.locator('.add__thumb').boundingBox())!, (await cat.boundingBox())!];
          expect(Math.abs(thumb.x - box.x)).toBeLessThan(1);
          expect(Math.abs(thumb.width - box.width)).toBeLessThan(1);
          expect(await cat.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return el.getBoundingClientRect().width - r.getBoundingClientRect().width; })).toBeGreaterThanOrEqual(4);
        }
        if (n) {
          const last = picker.locator('.add__drink').last();
          await last.click();
          await expect(picker.locator('.add__cta')).toContainText(`Boisson ${n}`);
          if (n === 1) await expect(picker.locator('.add__detail')).toContainText('pic < 1 mg'); // 0 mg, sans « ≈ »
        }
        const cta = (await picker.locator('.add__cta').boundingBox())!;
        expect(cta.y + cta.height).toBeLessThanOrEqual(height);
        expect(await page.locator('.screen').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
        await picker.locator('.add__drink').first().click();
        await expect(dialog(page).getByRole('heading', { name: 'Ma boisson' })).toBeVisible();
        if (SHOTS && n === 1) await page.screenshot({ path: `${SHOTS}/${width}-form.png` });
      });
    }
  });
}

test('desktop : créer depuis le panneau permanent coche la boisson', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const panel = page.locator('.add-panel');
  await panel.getByRole('button', { name: 'Perso', exact: true }).click();
  await panel.getByRole('button', { name: 'Créer ma boisson' }).click();
  await field(page, 'Nom').fill('Mon café');
  await field(page, 'Caféine').fill('95');
  await submit(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Mon café/ })).toHaveAttribute('aria-pressed', 'true');
  await panel.locator('.add__cta').click();
  await expect(page.locator('.recent__row')).toContainText('Mon café');
});

for (const [width, height, scheme] of [[320, 568, 'light'], [390, 844, 'dark'], [1280, 800, 'dark']] as const) {
  for (const lang of ['fr', 'en'] as const) {
    test(`modifier une boisson au volume, ${width} × ${height}, ${lang} : tout est atteignable`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      await importFile(page, fileOf([{ id: 'm1', name: 'W'.repeat(40), mg: 500, mgPer100: 25, volumeMl: 2000 }, { id: 'm2', name: 'Thé', mg: 0 }]));
      await openSettings(page);
      if (lang === 'en') await dialog(page).getByRole('radio', { name: 'English' }).check();
      const row = dialog(page).locator('.row', { hasText: 'WWW' });
      await row.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-${lang}-reglages.png` });
      await row.click();
      await page.waitForTimeout(400);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-${lang}-modifier.png` });
      expect(await dialog(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (const input of await dialog(page).locator('.field input').all()) expect((await input.boundingBox())!.width).toBeGreaterThan(60);
      await dialog(page).locator('.field input').last().fill('2001');
      await submit(page).scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-${lang}-hors-bornes.png` });
      await expect(submit(page)).toBeInViewport({ ratio: 0.98 });
      await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
    });
  }
}

test.describe('tablette large, au doigt', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  test('20 boissons : la grille du panneau défile au doigt, sans ajouter de prise', async ({ page }) => {
    await open(page);
    await importFile(page, fileOf(Array.from({ length: 20 }, (_, i) => ({ id: `m${i}`, name: `Boisson ${i + 1}`, mg: i }))));
    const grid = page.locator('.add-panel .add__drinks');
    await page.locator('.add-panel').getByRole('button', { name: 'Perso', exact: true }).click();
    const box = (await grid.locator('.add__drink').nth(5).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 8 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => grid.evaluate((el) => el.scrollTop)).toBeGreaterThan(30);
    await expect(page.locator('.recent__row')).toHaveCount(0);
  });
});
