// Import par fusion (SPEC §9.3) : cas limites joués dans l'app.
import { expect, test, type Page } from './test';

const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m).getTime();
test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', reducedMotion: 'reduce' });

type Raw = { id?: string; drinkId: string; name: string; mg: number; takenAt: number };
const esp = (id: string | undefined, h: number, m = 0, over: Partial<Raw> = {}): Raw => ({ id, drinkId: 'esp', name: 'Espresso', mg: 60, takenAt: at(h, m), ...over });
const fileOf = (intakes: Raw[]) => JSON.stringify({ app: 'tadose', format: 1, settings: { bedtime: '21:00', lang: 'en', theme: 'dark' }, intakes });

const live = (page: Page) => page.locator('.toast:not(.toast--leaving)');
const settingsButton = (page: Page) => page.getByRole('button', { name: 'Réglages', exact: true });

async function open(page: Page) {
  await page.clock.install({ time: at(14) });
  await page.goto('/');
}

async function pick(page: Page, content: string) {
  await settingsButton(page).click();
  await page.locator('input[type="file"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(content) });
}

/** Nombre total de prises, lu sur la ligne Exporter des Réglages. */
async function total(page: Page): Promise<string> {
  await settingsButton(page).click();
  const text = await page.getByRole('button', { name: /Exporter mes données/ }).innerText();
  await page.keyboard.press('Escape');
  return text.split(' prise')[0]!.replace(/\D/g, '');
}

test('un fichier sans prise : 0 ajoutée, rien ne change, réglages intacts', async ({ page }) => {
  await open(page);
  await pick(page, fileOf([esp('a', 8)]));
  await expect(live(page).filter({ hasText: '1 prise ajoutée' })).toBeVisible();
  await pick(page, fileOf([]));
  await expect(live(page).filter({ hasText: '0 prise ajoutée' })).toBeVisible();
  expect(await total(page)).toBe('1');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('button', { name: /Au coucher, 23h00/ })).toBeVisible();
});

test('le même fichier choisi deux fois de suite : la seconde fois, tout est déjà là', async ({ page }) => {
  await open(page);
  const file = fileOf([esp('a', 8), esp(undefined, 9), esp(undefined, 9)]);
  await pick(page, file);
  await pick(page, file);
  await expect(live(page).filter({ hasText: '0 ajoutée · 3 déjà là' })).toBeVisible();
  expect(await total(page)).toBe('3');
});

test('Annuler l’import garde une prise ajoutée entre-temps', async ({ page }) => {
  await open(page);
  await pick(page, fileOf([esp('a', 8), esp('b', 9)]));
  const imported = live(page).filter({ hasText: '2 prises ajoutées' });
  await expect(imported).toBeVisible();
  await page.getByRole('button', { name: /^Ajouter Thé/ }).click();
  await expect(page.locator('.recent__row')).toHaveCount(3);
  // déplier la pile, puis Annuler l'import, passé derrière l'ajout
  await page.locator('.toast:not(.toast--leaving)').last().hover();
  await imported.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await expect(page.locator('.recent__row')).toContainText('Thé');
});

test('deux imports de suite : Annuler le premier ne retire que ses prises', async ({ page }) => {
  await open(page);
  await pick(page, fileOf([esp('a', 8)]));
  await expect(live(page).filter({ hasText: '1 prise ajoutée' })).toBeVisible();
  await pick(page, fileOf([esp('a', 8), esp('b', 9), esp('c', 10)]));
  await expect(live(page).filter({ hasText: '2 ajoutées · 1 déjà là' })).toBeVisible();
  await live(page).last().hover();
  await live(page).filter({ hasText: '1 prise ajoutée' }).getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(2);
  // puis le second : plus rien
  await live(page).filter({ hasText: '2 ajoutées · 1 déjà là' }).getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(0);
});

test('Annuler l’import après avoir supprimé une prise importée ne la fait pas revenir', async ({ page }) => {
  await open(page);
  await pick(page, fileOf([esp('a', 8), esp('b', 9)]));
  const imported = live(page).filter({ hasText: '2 prises ajoutées' });
  await page.locator('.recent__row').first().click();
  await page.getByRole('button', { name: 'Supprimer' }).first().click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await live(page).last().hover();
  await imported.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(0);
  // Annuler la suppression ensuite la fait revenir : rien n'est perdu
  await live(page).filter({ hasText: /supprimé/ }).getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
});

test('contenus limites : émojis, CJK, guillemets, nom long, dose décimale proche', async ({ page }) => {
  await open(page);
  const names = ['Café ☕️ 🇫🇷', '抹茶ラテ', 'Le "vrai" \\ | expresso', 'x'.repeat(60), '  espaces  '];
  const file = fileOf([...names.map((name, i) => esp(undefined, 8, i, { name })), esp(undefined, 10), esp(undefined, 10, 0, { mg: 60.5 })]);
  await pick(page, file);
  await expect(live(page).filter({ hasText: '7 prises ajoutées' })).toBeVisible();
  await pick(page, file);
  await expect(live(page).filter({ hasText: '0 ajoutée · 7 déjà là' })).toBeVisible();
  expect(await total(page)).toBe('7');
});

test('une écriture qui échoue : la fusion reste en mémoire et le bandeau prévient', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 'dose:v1:settings') return put.call(this, value, key);
      throw new Error('quota');
    };
  });
  await open(page);
  await pick(page, fileOf([esp('a', 8), esp('b', 9)]));
  await expect(live(page).filter({ hasText: '2 prises ajoutées' })).toBeVisible();
  await expect(page.locator('.recent__row')).toHaveCount(2);
  await expect(page.locator('.screen__banner')).toHaveText('Les données ne seront pas conservées.');
});

test('volume : 5 000 prises sur l’appareil, un fichier de 10 000 dont 5 000 nouvelles', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const mine = Array.from({ length: 5000 }, (_, i) => esp(`m${i}`, 0, 0, { takenAt: at(13) - i * 60_000 }));
  const theirs = Array.from({ length: 5000 }, (_, i) => esp(`t${i}`, 0, 0, { takenAt: at(13) - i * 60_000 - 30_000 }));
  await pick(page, fileOf(mine));
  await expect(live(page).filter({ hasText: '5 000 prises ajoutées' })).toBeVisible();
  const start = Date.now();
  await pick(page, fileOf([...mine, ...theirs]));
  await expect(live(page).filter({ hasText: '5 000 ajoutées · 5 000 déjà là' })).toBeVisible();
  console.log(`import 10 000 sur 5 000 : ${Date.now() - start} ms`);
  expect(Date.now() - start).toBeLessThan(3000);
  expect(await total(page)).toBe('10000');
  await page.locator('.recent__all').click();
  await expect(page.locator('.journal__row').first()).toBeVisible();
});
