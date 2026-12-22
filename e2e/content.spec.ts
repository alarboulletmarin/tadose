import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test, type Page } from './test';
import { swSnippet } from '../scripts/changelog';

test.use({ viewport: { width: 390, height: 844 } });

const SHOTS = process.env.SHOTS_DIR;
const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m);

async function scenario(page: Page) {
  await page.clock.install({ time: at(8) });
  await page.goto('/');
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.setSystemTime(at(10, 30));
  await page.getByRole('button', { name: /^Ajouter Double \+130 mg/ }).click();
  await page.clock.setSystemTime(at(14, 20));
  await page.clock.runFor(31_000);
}

const dialog = (page: Page) => page.getByRole('dialog');
const title = (page: Page) => dialog(page).getByRole('heading', { level: 2 });
const row = (page: Page, name: RegExp | string) => dialog(page).getByRole('button', { name });
const openSettings = (page: Page) => page.getByRole('button', { name: 'Réglages' }).click();
const close = (page: Page) => dialog(page).getByRole('button', { name: /^(Fermer|Close)$/ }).click();
const bedRow = (page: Page) => page.locator('.bed-row__value');

test('Coucher : valeur estimée, jauge, encore un café, note EFSA', async ({ page }) => {
  await scenario(page);
  await page.locator('.bed-row').click();
  await expect(title(page)).toHaveText('Au coucher, 23h00');
  await expect(page.locator('.bed-sheet__value')).toHaveText('≈ 32 mg');
  await expect(page.locator('.bed-sheet__text')).toContainText('la moitié d’un espresso');
  await expect(page.locator('.bed-sheet__text')).toContainText('Tu es sous le repère de 100 mg.');
  await expect(dialog(page).getByRole('img', { name: /≈ 32 mg au coucher/ })).toBeVisible();
  await expect(page.locator('.gauge__cells [data-on]')).toHaveCount(7);
  await expect(page.locator('.bed-sheet__drink strong')).toHaveCount(2);
  await expect(dialog(page)).toContainText('c’est un repère, pas une limite');
  // le coucher change la valeur, ici et sur l'écran
  await row(page, '30 minutes plus tôt').click();
  await expect(page.locator('.stepper__value')).toHaveText('22h30');
  await expect(page.locator('.bed-sheet__value')).not.toHaveText('≈ 32 mg');
});

test('Comprendre : la première section suit l’état, puis les sources s’empilent', async ({ page }) => {
  await page.clock.install({ time: at(8) });
  await page.goto('/');
  const learn = () => page.locator('button.chart-card__trend');
  await learn().click();
  await expect(page.locator('.learn__now')).toContainText('Il ne reste presque plus de caféine');
  await close(page);
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.setSystemTime(at(8, 10));
  await page.clock.runFor(31_000);
  await learn().click();
  await expect(page.locator('.learn__now')).toContainText('Le niveau monte');
  await expect(page.locator('.learn__phases [aria-current]')).toContainText('Absorption · maintenant');
  await row(page, 'Méthode, études et sources').click();
  await expect(title(page)).toHaveText('Méthode et sources');
  await expect(page.locator('.sources__list li')).toHaveCount(8);
  await row(page, 'Retour : Comprendre').click();
  await expect(title(page)).toHaveText('Comprendre');
});

test('Réglages, Mentions, Sources : la pile et ses retours', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  await expect(dialog(page).getByRole('link', { name: /Ko-fi/ })).toHaveAttribute('rel', /noopener/);
  await row(page, /Méthode/).click();
  await row(page, 'Retour : Réglages').click();
  await row(page, /Mentions/).click();
  await expect(title(page)).toHaveText('Mentions légales et crédits');
  // SPEC §11 : plus aucun champ à compléter, hébergeur et date renseignés
  await expect(dialog(page)).not.toContainText('à compléter');
  await expect(dialog(page)).toContainText('Vercel Inc.');
  await expect(dialog(page)).toContainText('Covina, CA 91723');
  await expect(dialog(page)).toContainText('Dernière mise à jour : 10 décembre 2026');
  await row(page, /Méthode/).click();
  await expect(row(page, 'Retour : Mentions')).toBeVisible();
  await row(page, 'Retour : Mentions').click();
  await row(page, 'Retour : Réglages').click();
  await expect(title(page)).toHaveText('Réglages');
});

test('thème, langue, demi-vie et coucher : appliqués puis gardés au rechargement', async ({ page }) => {
  await scenario(page);
  await expect(bedRow(page)).toHaveText('≈ 32 mg');
  await openSettings(page);
  await dialog(page).getByRole('radio', { name: 'Lente' }).check();
  await expect(dialog(page)).toContainText('en 7 h environ');
  await dialog(page).getByRole('radio', { name: 'Sombre' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await dialog(page).getByRole('radio', { name: 'English' }).check();
  await expect(title(page)).toHaveText('Settings');
  await close(page);
  await expect(bedRow(page)).not.toHaveText('≈ 32 mg');
  const slow = await bedRow(page).textContent();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(bedRow(page)).toHaveText(slow!);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(dialog(page).getByRole('radio', { name: 'Slow' })).toBeChecked();
});

test('l’heure du coucher boucle de 23h30 à 0h00 et de 12h00 à 11h30', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  const plus = row(page, '30 minutes plus tard');
  await plus.click();
  await plus.click();
  await expect(page.locator('.stepper__value')).toHaveText('0h00');
  for (let i = 0; i < 24; i++) await plus.click();
  await expect(page.locator('.stepper__value')).toHaveText('12h00');
  await row(page, '30 minutes plus tôt').click();
  await expect(page.locator('.stepper__value')).toHaveText('11h30');
});

async function exportData(page: Page) {
  const download = page.waitForEvent('download');
  await row(page, /Exporter mes données/).click();
  const file = await download;
  return { name: file.suggestedFilename(), data: JSON.parse(readFileSync(await file.path(), 'utf-8')) };
}

const pick = (page: Page, content: string) =>
  page.getByLabel('Importer un fichier tadose (JSON)').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(content) });

test('export puis import à l’identique ; Annuler restaure ; un fichier invalide ne change rien', async ({ page }) => {
  await scenario(page);
  await openSettings(page);
  await expect(row(page, /Exporter/)).toContainText('2 prises · JSON');
  const first = await exportData(page);
  expect(first.name).toBe('tadose-2026-12-04.json');
  await expect(dialog(page)).toContainText('Fichier enregistré dans tes téléchargements.');

  // invalide : rien ne bouge
  await pick(page, '{"app":"autre"}');
  const bad = page.getByRole('status').filter({ hasText: 'Fichier non reconnu' });
  await expect(bad).toBeVisible();
  await bad.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(2);

  // le fichier d'un autre appareil : ses prises s'ajoutent, les réglages restent, Annuler restaure
  await openSettings(page);
  const other = { ...first.data.intakes[0], id: 'autre-appareil', takenAt: first.data.intakes[0].takenAt - 60_000 };
  await pick(page, JSON.stringify({ ...first.data, settings: { ...first.data.settings, bedtime: '22:00' }, intakes: [...first.data.intakes, other] }));
  const done = page.getByRole('status').filter({ hasText: '1 ajoutée · 2 déjà là' });
  await expect(done).toBeVisible();
  await expect(page.locator('.recent__row')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /Au coucher, 23h00/ })).toBeVisible();
  await done.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.recent__row')).toHaveCount(2);

  // son propre export : rien n'est ajouté
  await openSettings(page);
  await pick(page, JSON.stringify(first.data));
  await expect(page.getByRole('status').filter({ hasText: '0 ajoutée · 2 déjà là' })).toBeVisible();
  await expect(page.locator('.recent__row')).toHaveCount(2);
  await openSettings(page);
  const second = await exportData(page);
  expect(second.data.intakes).toEqual(first.data.intakes);
  expect(second.data.settings).toEqual(first.data.settings);
});

test('raccourci : une boisson déjà placée est échangée, et on revient aux Réglages', async ({ page }) => {
  await page.goto('/');
  await openSettings(page);
  await row(page, /^Raccourci 1/).click();
  await expect(title(page)).toHaveText('Raccourci 1');
  await expect(row(page, /^Double espresso/)).toContainText('Déjà en raccourci 2');
  await row(page, /^Double espresso/).click();
  await expect(title(page)).toHaveText('Réglages');
  await expect(row(page, /^Raccourci 1 : Double espresso/)).toBeVisible();
  await expect(row(page, /^Raccourci 2 : Espresso/)).toBeVisible();
});

test('Nouveautés liste les versions de changelog.json', async ({ page }) => {
  const releases = JSON.parse(readFileSync('src/data/changelog.json', 'utf-8')) as { sections: Record<string, string[]> }[];
  await page.goto('/');
  await openSettings(page);
  await row(page, /^Nouveautés/).click();
  await expect(page.locator('.news__release')).toHaveCount(releases.length);
  await expect(page.locator('.news__release li')).toHaveCount(releases.flatMap((r) => Object.values(r.sections).flat()).length);
});

const SIZES = [[390, 844], [320, 568]] as const;
for (const [width, height] of SIZES) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`aucune feuille ne déborde en ${width} × ${height}, ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await scenario(page);
      await page.clock.runFor(9000);
      const check = async (name: string) => {
        const m = await page.locator('.sheet__body').evaluate((el) => ({
          over: el.scrollWidth - el.clientWidth,
          top: el.closest('.sheet')!.getBoundingClientRect().top,
          small: [...el.querySelectorAll('button, a, input')]
            .map((n) => n.getBoundingClientRect())
            .filter((r) => r.height < 43.5 || r.width < 35).length,
        }));
        expect(m, name).toEqual({ over: 0, top: expect.any(Number), small: 0 });
        expect(m.top, name).toBeGreaterThanOrEqual(43.5);
        if (!SHOTS) return;
        const shot = (suffix: string) => page.screenshot({ path: `${SHOTS}/${name}-${width}-${colorScheme}${suffix}.png` });
        await shot('');
        const scrolls = await page.locator('.sheet__body').evaluate((el) => (el.scrollTop = el.scrollHeight) > 0);
        if (scrolls) await shot('-end');
      };
      await page.locator('.bed-row').click();
      await check('bed');
      await close(page);
      await page.locator('button.chart-card__trend').click();
      await check('learn');
      await close(page);
      await openSettings(page);
      await check('settings');
      for (const [name, button] of [['sources', /Méthode/], ['legal', /Mentions/], ['fav', /^Raccourci 3/], ['news', /^Nouveautés/]] as const) {
        await row(page, button).click();
        await check(name);
        await row(page, 'Retour : Réglages').click();
      }
    });
  }
}

test('valeurs limites au coucher : zéro, 1000 prises énormes, jour passé, en anglais sur 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: at(14) });
  await page.goto('/');
  await page.locator('.bed-row').click();
  await expect(page.locator('.bed-sheet__value')).toHaveText('< 1 mg');
  await expect(page.locator('.bed-sheet__text')).toContainText('presque plus de caféine');
  await expect(page.locator('.gauge__cells [data-on]')).toHaveCount(0);
  await close(page);

  await openSettings(page);
  await dialog(page).getByRole('radio', { name: 'English' }).check(); // l'import garde les réglages de l'appareil
  const intakes = Array.from({ length: 1000 }, (_, i) => ({ id: `x${i}`, drinkId: 'zzz', name: 'x'.repeat(80), mg: 5000, takenAt: at(13).getTime() }));
  await page.getByLabel('Import a tadose file (JSON)').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'dose', format: 1, settings: { lang: 'en' }, intakes })) });
  await expect(page.getByRole('status').filter({ hasText: '1,000 intakes added' })).toBeVisible();
  await page.locator('.bed-row').click();
  await expect(page.locator('.gauge__cells [data-on]')).toHaveCount(30);
  await expect(page.locator('.bed-sheet__drink strong')).toHaveText(['would go over the mark', 'would go over the mark']);
  const over = () => page.locator('.sheet__body').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await over()).toBe(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/edge-bed-en.png` });
  await close(page);

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(row(page, /Export my data/)).toContainText('1,000 intakes');
  expect(await over()).toBe(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/edge-settings-en.png` });
  await close(page);

  // jour passé : plus de « encore un café »
  await page.getByRole('button', { name: 'Previous day' }).click();
  await page.locator('.bed-row').click();
  await expect(page.locator('.bed-sheet__drink')).toHaveCount(0);
});

// Serveur jetable sur une copie de dist/ : on y « publie » une version sans toucher au build partagé.
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

async function serveCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'dose-update-'));
  cpSync('dist', dir, { recursive: true });
  const server = createServer((req, res) => {
    let file = join(dir, new URL(req.url!, 'http://x').pathname);
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) file = join(dir, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((ok) => server.listen(0, ok));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    publish: () => {
      const sw = join(dir, 'sw.js');
      const next = swSnippet('1.1.0', [{ version: '1.1.0', date: '2026-12-08', sections: { added: ['Une nouveauté de test.'] } }]);
      // placé devant l'écouteur du build, il répond le premier
      writeFileSync(sw, next + readFileSync(sw, 'utf-8'));
    },
    stop: () => {
      server.close();
      server.closeAllConnections();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

for (const [width, height] of SIZES) {
  test(`nouvelle version en ${width} × ${height} : toast, Nouveautés, Plus tard, Recharger`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const site = await serveCopy();
    try {
      await page.goto(site.url);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
      await page.reload();
      site.publish();
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()).then(() => {}));
      const toast = page.locator('.toast--update.toast--on');
      await expect(toast).toContainText('est prête');
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/update-toast-${width}.png` });
      await expect(toast.locator('b')).toHaveText('tadose 1.1');

      await toast.getByRole('button', { name: 'Nouveautés' }).click();
      await expect(page.locator('.news__ready')).toContainText('tadose 1.1 est prête');
      await expect(page.locator('.news__release')).toContainText(['Prête à installer']);
      await expect(page.locator('.toast--update.toast--on')).toHaveCount(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/update-news-${width}.png` });
      await close(page);
      await expect(toast).toBeVisible();

      await toast.getByRole('button', { name: 'Plus tard' }).click();
      await expect(page.locator('.toast--update.toast--on')).toHaveCount(0);
      await openSettings(page);
      await expect(row(page, /^Nouveautés/)).toContainText('1.1 prête');
      await expect(page.locator('.settings__dot')).toBeVisible();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/update-settings-${width}.png` });

      await row(page, /^Nouveautés/).click();
      const reloaded = page.waitForEvent('load');
      await row(page, 'Recharger').click();
      await reloaded;
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.waiting))).toBe(false);
      await expect(page.locator('.toast--update.toast--on')).toHaveCount(0);
    } finally {
      site.stop();
    }
  });
}

test('partage social : balises Open Graph et image de 1200 × 630', async ({ page, request }) => {
  await page.goto('/');
  const meta = (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
  await expect(page).toHaveTitle('tadose : la caféine estimée dans ton corps, heure par heure');
  expect(await meta('og:title')).toBe('tadose : vois ce que tu bois');
  const image = (await meta('og:image'))!;
  expect(image).toMatch(/^https:\/\/[^/]+\/og\.png$/);
  expect(await meta('og:url')).toBe(image.replace('og.png', ''));
  expect(await page.locator('meta[name="twitter:card"]').getAttribute('content')).toBe('summary_large_image');
  const png = await (await request.get('/og.png')).body();
  // en-tête IHDR : largeur puis hauteur sur 4 octets
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});
