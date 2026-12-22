import { expect, test, type Page } from './test';

const at = new Date(2026, 11, 4, 14, 20);

async function open(page: Page) {
  await page.clock.install({ time: at });
  await page.goto('/');
  await page.clock.runFor(2600);
  await expect(page.locator('.launch')).toHaveCount(0);
  await expect(page.locator('.screen')).toBeVisible();
}

for (const [width, height] of [[768, 1024], [1024, 768], [1280, 800], [1440, 900]] as const) {
  test(`format ${width} × ${height} : zéro scroll et cartes sans chevauchement`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await page.locator('.screen').evaluate((el) => ({
      vertical: el.scrollHeight <= el.clientHeight,
      horizontal: el.scrollWidth <= el.clientWidth,
      document: document.documentElement.scrollHeight <= innerHeight,
    }))).toEqual({ vertical: true, horizontal: true, document: true });
    if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/formats-${width}.png` });
    const selectors = ['.header', '.chart-card', '.bed-row', '.recent', width >= 1024 ? '.add-panel' : '.dock'];
    const boxes = await Promise.all(selectors.map((s) => page.locator(s).boundingBox()));
    for (const box of boxes) {
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1
          && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;
        expect(overlap).toBe(false);
      }
    }
  });
}

test('le panneau permanent ajoute une boisson et les dialogues restent centrés', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await page.locator('.add-panel .add__drink[data-drink="esp"]').click();
  await page.locator('.add-panel .add__cta').click();
  await expect(page.locator('.recent__row')).toHaveCount(1);
  await expect(page.locator('.add-panel')).toBeVisible();
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.width).toBe(640);
  expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(1);
  await expect(dialog).toHaveCSS('transform', 'none');
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', skipLaunch: false });

  test('le lancement disparaît après le chargement, une seule fois par session', async ({ page }) => {
    await page.clock.install({ time: at });
    await page.goto('/');
    await expect(page.locator('.launch')).toBeVisible();
    await page.clock.runFor(2600);
    await expect(page.locator('.launch')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.screen')).toBeVisible();
    await expect(page.locator('.launch')).toHaveCount(0);
  });

  test('mouvement réduit : lancement, ajout, badge et feuille sans animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: at });
    await page.goto('/');
    await expect(page.locator('.launch')).toBeVisible();
    await page.clock.runFor(1500);
    await expect(page.locator('.launch')).toHaveCount(0);
    await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
    await page.getByRole('button', { name: 'Réglages', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // sauf les toasts : en mouvement réduit le fondu reste (DESIGN §5.4)
    expect(await page.evaluate(() => Array.from(document.querySelectorAll('*')).filter((el) => !el.closest('.toast')).every((el) => {
      const css = getComputedStyle(el);
      // on garde les fondus d'opacité (décision V4-1) : plus aucun déplacement animé
      return css.animationName === 'none' && css.transitionProperty.split(',').every((s) => ['opacity', 'visibility'].includes(s.trim()));
    }))).toBe(true);
  });
});

test.describe('English', () => {
  test.use({ locale: 'en-US', viewport: { width: 1280, height: 800 } });
  test('translated screens and twelve-hour clock', async ({ page }) => {
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.add__hour')).toHaveText(/2:20 pm/i);
    const noKeys = async () => {
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\b(?:app|header|read|bed|intakes|dock|add|sheet|settings|learn|sources|legal|footer|news|toast)\.[a-zA-Z][\w.]*/);
    };
    await noKeys();
    await page.locator('.add-panel .add__drink[data-drink="esp"]').click();
    await noKeys();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await noKeys();
    for (const name of ['Learn', 'Legal notice and credits']) {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name, exact: true }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await noKeys();
    }
  });
});

for (const [width, height] of [[390, 844], [320, 568]] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`capture ${width} × ${height} ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme });
      await open(page);
      if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/formats-${width}-${colorScheme}.png` });
    });
  }
}

// téléphone couché (SPEC §13) : la courbe à gauche, le résumé à droite
for (const [width, height] of [[568, 320], [667, 331], [740, 360], [844, 390], [932, 430], [844, 500], [520, 500]] as const) {
  for (const locale of ['fr-FR', 'en-US']) {
    test.describe(`paysage ${width} × ${height} ${locale}`, () => {
      test.use({ viewport: { width, height }, locale });
      test('la courbe garde sa forme, rien ne déborde', async ({ page }) => {
        await page.clock.install({ time: new Date(2026, 11, 4, 14, 20) });
        await page.goto('/');
        for (const name of [/^(Ajouter|Add) Espresso/, /^(Ajouter|Add) Double/, /^(Ajouter|Add) Espresso/]) await page.getByRole('button', { name }).click();
        await page.clock.runFor(8000);
        const m = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
          const card = box('.chart-card');
          const e = document.querySelector('.screen')!;
          return {
            chart: box('.dither-chart svg').width / box('.chart-card__plot').width,
            width: box('.dither-chart svg').width,
            inCard: ['.chart-card__frame', '.chart-card__value', '.chart-card__trend', '.chart-card__caption'].every((s) => inside(box(s), card)),
            read: box('.chart-card__value').right <= box('.chart-card__trend').left,
            bed: inside(box('.bed-row__text'), box('.bed-row')) && box('.bed-row__text').right <= box('.bed-row__value').left,
            whole: ['.bed-row__title', '.bed-row__zone'].every((s) => { const t = document.querySelector(s)!; return t.scrollWidth <= t.clientWidth; }),
            order: box('.bed-row').bottom <= box('.recent').top,
            apart: card.right <= box('.bed-row').left,
            list: box('.recent__list').bottom <= box('.dock').top,
            scroll: e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth,
          };
        });
        if (process.env.EXAMPLE_SHOTS) await page.screenshot({ path: `${process.env.EXAMPLE_SHOTS}/land-${width}x${height}-${locale}.png` });
        expect(m).toMatchObject({ inCard: true, read: true, bed: true, whole: true, order: true, apart: true, list: true, scroll: true });
        expect(m.width).toBeGreaterThan(200);
        expect(m.chart).toBeGreaterThan(0.75);
        // heure explorée : « Ajouter à 22h15 » tient aussi à côté de la valeur
        const range = (await page.locator('.explore__range').boundingBox())!;
        await page.mouse.click(range.x + range.width * 0.8, range.y + 8);
        const add = (await page.locator('.chart-card__trend--add').boundingBox())!;
        const card = (await page.locator('.chart-card').boundingBox())!;
        const value = (await page.locator('.chart-card__value').boundingBox())!;
        expect(add.x + add.width).toBeLessThanOrEqual(card.x + card.width);
        expect(value.x + value.width).toBeLessThanOrEqual(add.x);
        if (width >= 667) expect((await page.locator('.dock__band').boundingBox())!.x).toBeGreaterThanOrEqual(card.x + card.width);
        if (process.env.EXAMPLE_SHOTS) await page.screenshot({ path: `${process.env.EXAMPLE_SHOTS}/landpick-${width}x${height}-${locale}.png` });
      });
    });
  }
}
