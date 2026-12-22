import releases from '../src/data/changelog.json' with { type: 'json' };
import releasesEn from '../src/data/changelog.en.json' with { type: 'json' };
import { expect, test, type Page } from './test';

const SHOTS = process.env.SHOTS_DIR;
const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m);
const dialog = (page: Page) => page.getByRole('dialog');
test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', hasTouch: true });

async function start(page: Page) {
  await page.clock.install({ time: at(8) });
  await page.goto('/');
  await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
  await page.clock.setSystemTime(at(14, 20));
  await page.clock.runFor(31_000);
}
async function shot(page: Page, name: string) {
  await page.clock.runFor(1000);
  await page.waitForTimeout(450);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}
const openEdit = async (page: Page) => {
  await page.getByRole('button', { name: /^Espresso à 8h00/ }).click();
  await page.getByRole('button', { name: 'Modifier Espresso de 8h00' }).click();
};

test('Modifier : 540 px, la boisson de la prise est cochée, en choisir une remplace boisson, nom et dose', async ({ page }) => {
  await start(page);
  await openEdit(page);
  const sheet = page.locator('.sheet');
  expect((await sheet.boundingBox())!.height).toBeCloseTo(540, 0);
  await expect(dialog(page).locator('.add__drink[aria-pressed="true"]')).toHaveText(/Espresso/);
  // catégories : on change de rangée, la boisson cochée reste celle de la prise
  await dialog(page).getByRole('button', { name: 'Thé', exact: true }).click();
  await expect(dialog(page).locator('.add__drink[aria-pressed="true"]')).toHaveCount(0);
  await dialog(page).getByRole('button', { name: /^Thé noir/ }).click();
  await expect(dialog(page).getByRole('heading', { level: 2 })).toContainText('Thé noir');
  await expect(dialog(page).locator('.edit__amount > span')).toHaveText('50 mg');
  // retoucher la boisson cochée la garde
  await dialog(page).getByRole('button', { name: /^Thé noir/ }).click();
  await expect(dialog(page).locator('.add__drink[aria-pressed="true"]')).toHaveText(/Thé noir/);
  // − / + 10 mg toujours là
  await dialog(page).getByRole('button', { name: '10 mg de plus' }).click();
  await expect(dialog(page).locator('.edit__amount > span')).toHaveText('60 mg');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Thé noir à 8h00/ })).toBeVisible();
});

test('mentions neutres EFSA : 200 mg par prise puis 400 mg par jour, sans alerte', async ({ page }) => {
  await start(page);
  await openEdit(page);
  const notes = dialog(page).locator('.group-note');
  const intake = dialog(page).getByText(/200 mg par prise/);
  const day = dialog(page).getByText(/400 mg par jour/);
  await expect(intake).toHaveCount(0);
  // l'espresso (65 mg) ne tombe pas sur 200 par pas de 10 : on part du thé noir (50 mg)
  await dialog(page).getByRole('button', { name: 'Thé', exact: true }).click();
  await dialog(page).getByRole('button', { name: /^Thé noir/ }).click();
  for (let i = 0; i < 15; i++) await dialog(page).getByRole('button', { name: '10 mg de plus' }).click();
  await expect(dialog(page).locator('.edit__amount > span')).toHaveText('200 mg');
  await expect(intake).toHaveCount(0); // 200 pile : pas au-delà
  await dialog(page).getByRole('button', { name: '10 mg de plus' }).click();
  await expect(dialog(page).locator('.edit__amount > span')).toHaveText('210 mg');
  await expect(intake).toBeVisible();
  await expect(day).toHaveCount(0);
  for (let i = 0; i < 19; i++) await dialog(page).getByRole('button', { name: '10 mg de plus' }).click();
  await expect(dialog(page).locator('.edit__amount > span')).toHaveText('400 mg');
  await expect(day).toHaveCount(0); // 400 pile
  await dialog(page).getByRole('button', { name: '10 mg de plus' }).click();
  await expect(day).toBeVisible();
  await expect(notes).toHaveCount(3);
  await shot(page, 'efsa-edit');
  // jamais de rouge
  for (const el of await notes.all()) expect(await el.evaluate((n) => getComputedStyle(n).color)).not.toMatch(/^rgb\((2\d\d|1[5-9]\d), \d{1,2}, \d{1,2}\)/);
});

test('Ajouter : la mention EFSA suit le total du jour avec la boisson essayée', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: /^Ajouter Espresso/ }).click(); // 7 × 65 = 455
  await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
  await expect(dialog(page).getByText(/400 mg par jour/)).toHaveCount(0);
  await dialog(page).getByRole('button', { name: /^Espresso/ }).click();
  await expect(dialog(page).getByText(/400 mg par jour/)).toBeVisible();
  await shot(page, 'efsa-add');
});

test('Comprendre : une boisson essayée puis abandonnée ne reste pas en aperçu', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
  await dialog(page).getByRole('button', { name: /^Espresso/ }).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await page.locator('button.chart-card__trend').click();
  await expect(dialog(page).locator('.learn__kicker')).toHaveText('En ce moment');
});

test('une écriture qui échoue affiche le bandeau « données non conservées »', async ({ page }) => {
  await page.addInitScript(() => {
    // les réglages s'écrivent (visite déjà vue), les prises échouent
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 'dose:v1:settings') return put.call(this, value, key);
      throw new Error('quota');
    };
  });
  await start(page);
  await expect(page.locator('.screen__banner')).toBeVisible();
  await expect(page.locator('.screen__banner')).toHaveText('Les données ne seront pas conservées.');
});

test('sans échec d’écriture, pas de bandeau', async ({ page }) => {
  await start(page);
  await expect(page.locator('.screen__banner')).toHaveCount(0);
});

test.describe('anglais', () => {
  test.use({ locale: 'en-US' });
  test('What’s new affiche les notes anglaises', async ({ page }) => {
    // aucune version publiée tant que release.sh n'a pas daté [Unreleased] : il rejoue ce test à la publication
    test.skip(releases.length === 0, 'aucune version publiée');
    await page.goto('/');
    await page.getByRole('button', { name: 'Settings' }).click();
    await dialog(page).getByRole('button', { name: /^What’s new/ }).click();
    const list = page.locator('.news__release ul').first();
    await expect(list).toHaveAttribute('lang', 'en');
    await expect(page.locator('.news__release li').first()).not.toContainText(/Les |La |Dans /);
    await expect(page.locator('.news__release').first()).toContainText(Object.values(releasesEn[0]!.sections)[0]![0]!);
  });
});

test.describe('bureau', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('Comprendre : première section = aperçu de la boisson essayée', async ({ page }) => {
    await start(page);
    await page.locator('.add-panel').getByRole('button', { name: /^Double/ }).click();
    await page.getByRole('button', { name: 'Comprendre' }).click();
    await expect(dialog(page).locator('.learn__kicker')).toContainText('Double espresso');
    await expect(dialog(page).locator('.learn__now strong')).toHaveText('Absorption');
    await shot(page, 'learn-preview');
  });
  test('EFSA : le total compté est celui du jour où la prise tombe, pas du jour affiché', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 3, 9) });
    await page.goto('/');
    for (let i = 0; i < 7; i++) await page.getByRole('button', { name: /^Ajouter Espresso/ }).first().click(); // 420 mg le 3
    await page.clock.setSystemTime(at(9));
    await page.clock.runFor(31_000);
    // on revient sur le 3, jour de 455 mg ; maintenant est le 4
    await expect(page.locator('header')).toContainText('Aujourd’hui');
    await page.getByRole('button', { name: 'Jour précédent' }).click();
    await expect(page.locator('header')).toContainText('Hier');
    await page.locator('.add-panel').getByRole('button', { name: /^Espresso/ }).click();
    // la prise irait aujourd'hui (65 mg) : pas de mention
    await expect(page.locator('.add-panel').getByText(/400 mg par jour/)).toHaveCount(0);
  });
});
