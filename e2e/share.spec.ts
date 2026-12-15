import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './test';

// Partager ma journée (SPEC §6) : image 1080 × 1080 faite sur l'appareil, partage système sinon téléchargement.
const SHOTS = process.env.SHARE_SHOTS;
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', hasTouch: true, colorScheme: 'dark' });

const ESPRESSO = /^(Ajouter|Add) Espresso/;
const DOUBLE = /^(Ajouter|Add) Double/;

/** Ajoute chaque boisson à son heure, puis se place au moment `now`. */
async function seed(page: Page, adds: [Date, RegExp][], now: Date) {
  await page.clock.install({ time: adds[0]?.[0] ?? now });
  await page.goto('/');
  for (const [time, drink] of adds) {
    await page.clock.setSystemTime(time);
    await page.getByRole('button', { name: drink }).click();
  }
  await page.clock.setSystemTime(now);
  await page.clock.runFor(31_000);
}

async function openJournal(page: Page) {
  await page.locator('.recent__all').click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

/** Clique sur Partager et rend le PNG téléchargé (dimensions lues dans l'en-tête IHDR). */
async function downloadImage(page: Page, name: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Partager ma journée|Share my day/ }).click()]);
  const path = await download.path();
  const png = readFileSync(path);
  if (SHOTS) await download.saveAs(`${SHOTS}/${name}.png`);
  return { name: download.suggestedFilename(), width: png.readUInt32BE(16), height: png.readUInt32BE(20), signature: png.subarray(1, 4).toString() };
}

const typical = (): [Date, RegExp][] => [[at(4, 8), DOUBLE], [at(4, 13, 30), ESPRESSO], [at(4, 16, 45), ESPRESSO]];

test('sans partage système : l’image se télécharge, 1080 × 1080, sans aucune requête réseau', async ({ page }) => {
  await seed(page, typical(), at(4, 14, 20));
  await openJournal(page);
  const requests: string[] = [];
  page.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  const img = await downloadImage(page, 'fr-dark-typical');
  expect(img).toEqual({ name: 'tadose-2026-12-04.png', width: 1080, height: 1080, signature: 'PNG' });
  expect(requests).toEqual([]);
});

test.describe('avec la feuille de partage du système', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { shared?: string[]; abortShare?: boolean };
      Object.defineProperty(navigator, 'canShare', { value: (d: ShareData) => !!d.files?.length });
      Object.defineProperty(navigator, 'share', {
        value: async ({ files = [] }: ShareData) => {
          w.shared = files.map((f) => `${f.name} ${f.type}`);
          if (w.abortShare) throw new DOMException('Share canceled', 'AbortError');
        },
      });
    });
  });

  test('la feuille s’ouvre avec le PNG du jour, rien n’est téléchargé', async ({ page }) => {
    await seed(page, typical(), at(4, 14, 20));
    await openJournal(page);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await page.getByRole('button', { name: 'Partager ma journée' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared?: string[] }).shared)).toEqual(['tadose-2026-12-04.png image/png']);
    expect(downloaded).toBe(false);
  });

  test('annuler la feuille : ni erreur, ni toast, ni téléchargement', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await seed(page, typical(), at(4, 14, 20));
    await page.evaluate(() => { (window as unknown as { abortShare: boolean }).abortShare = true; });
    await openJournal(page);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await page.getByRole('button', { name: 'Partager ma journée' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared?: string[] }).shared)).toHaveLength(1);
    await page.clock.runFor(1000);
    expect(downloaded).toBe(false);
    expect(errors).toEqual([]);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.toast')).toHaveCount(0);
  });
});

// Les cas de la Definition of Done : chaque PNG est regardé (SHARE_SHOTS=dossier pour les garder)
test('jour vide', async ({ page }) => {
  await seed(page, [], at(4, 10, 15));
  await openJournal(page);
  expect((await downloadImage(page, 'fr-dark-empty')).width).toBe(1080);
});

test('une seule prise', async ({ page }) => {
  await seed(page, [[at(4, 9), ESPRESSO]], at(4, 11));
  await openJournal(page);
  expect((await downloadImage(page, 'fr-dark-single')).width).toBe(1080);
});

test('au-delà du repère EFSA', async ({ page }) => {
  await seed(page, [[at(4, 7, 30), DOUBLE], [at(4, 10), DOUBLE], [at(4, 14), DOUBLE], [at(4, 17, 30), DOUBLE]], at(4, 18, 30));
  await openJournal(page);
  expect((await downloadImage(page, 'fr-dark-efsa')).width).toBe(1080);
});

test('jour passé : le fichier porte la date du jour affiché', async ({ page }) => {
  await seed(page, [[at(3, 7, 45), ESPRESSO], [at(3, 11), DOUBLE], [at(3, 19), ESPRESSO]], at(4, 12));
  // l'app garde le jour affiché passé minuit : on repart d'aujourd'hui
  await page.reload();
  await page.getByRole('button', { name: 'Jour précédent' }).click();
  await openJournal(page);
  expect((await downloadImage(page, 'fr-dark-past')).name).toBe('tadose-2026-12-03.png');
});

test.describe('en clair et en anglais', () => {
  test.use({ locale: 'en-GB', colorScheme: 'light' });
  test('journée type', async ({ page }) => {
    await seed(page, typical(), at(4, 14, 20));
    await openJournal(page);
    expect((await downloadImage(page, 'en-light-typical')).width).toBe(1080);
  });
});
