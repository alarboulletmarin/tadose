import { expect, test, type CDPSession, type Page } from './test';
import { amountAt } from '../src/engine/model';

const SHOTS = process.env.SHOTS_DIR;
const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m);

test.use({ viewport: { width: 390, height: 844 } });

async function open(page: Page, now = at(19)) {
  await page.clock.install({ time: now });
  await page.goto('/');
}

const slider = (page: Page) => page.getByRole('slider', { name: 'Choisir une heure sur la courbe' });
const rows = (page: Page) => page.locator('.recent__row');
const toast = (page: Page) => page.locator('.toast--on .toast__text').last(); // le toast de devant
const shortcut = (page: Page) => page.getByRole('button', { name: /^Ajouter Espresso/ });
const ghost = (page: Page) => page.locator('.dither-chart__ghost');

/** Point du graphique à l'heure donnée (fenêtre 6h → 26h). */
async function chartPoint(page: Page, hour: number) {
  const r = (await page.locator('[data-drop-chart]').boundingBox())!;
  return { x: r.x + ((hour - 6) / 20) * r.width, y: r.y + r.height / 2 };
}

async function drag(page: Page, from: ReturnType<Page['locator']>, to: { x: number; y: number }, release = true) {
  const b = (await from.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  if (release) await page.mouse.up();
}

async function explore(page: Page, hour: number) {
  const p = await chartPoint(page, hour);
  await page.mouse.click(p.x, p.y);
}

test('explorer au clavier, puis revenir à maintenant', async ({ page }) => {
  await open(page);
  await slider(page).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '18h45, < 1 mg estimés');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Estimation à 18h30', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajouter à 18h30' })).toBeVisible();
  await expect(page.locator('.dock__band')).toContainText('Ajout à 18h30');
  await expect(page.locator('.explore__line')).toHaveCount(1);
  // le clavier explore aussi le futur
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^19h45/);
  await page.locator('.chart-card__caption .text-action').click();
  await expect(page.locator('.dock__band')).toHaveCount(0);
  await expect(page.getByText('Estimation à 19h00, maintenant')).toBeVisible();
});

test('toucher et glisser sur la courbe, futur compris', async ({ page }) => {
  await open(page, at(14, 20));
  await explore(page, 10);
  await expect(page.locator('.explore__bubble')).toHaveText('10h00');
  const p = await chartPoint(page, 22);
  const q = await chartPoint(page, 8);
  await page.mouse.move(q.x, q.y);
  await page.mouse.down();
  await page.mouse.move(p.x, p.y, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.explore__bubble')).toHaveText('22h00');
});

test('ajout à 17h30 par le + : l’heure reste visible pendant l’ajout', async ({ page }) => {
  await open(page);
  await explore(page, 17.5);
  await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(page.locator('.explore__bubble--accent')).toHaveText('17h30');
  await expect(page.locator('.explore__add-line')).toHaveCount(1);
  await expect(dialog.locator('.add__hour')).toHaveText('17h30');
  await expect(dialog.locator('.add__relative')).toHaveText('il y a 90 min');
  await expect(ghost(page)).toHaveCount(0);

  await dialog.getByRole('button', { name: /Double/ }).click();
  await expect(ghost(page).first()).toBeAttached();
  await expect(page.getByText('Pointillés : effet estimé de la dose choisie')).toBeVisible();
  const delta = Math.round(amountAt([{ mg: 130, takenAt: at(17, 30).getTime() }], at(23).getTime(), { halfLifeH: 5 }));
  await expect(dialog.locator('.add__detail')).toContainText(`+${delta} mg estimés au coucher`);
  await expect(dialog.locator('.add__bed strong')).toHaveText(`≈ ${delta} mg`);
  await expect(dialog.locator('.add__detail')).toContainText(/pic ≈ \d+ mg vers 18h/);

  await dialog.getByRole('button', { name: '15 minutes plus tard' }).click();
  await expect(page.locator('.explore__bubble--accent')).toHaveText('17h45');
  await dialog.getByRole('button', { name: '15 minutes plus tôt' }).click();
  if (SHOTS) {
    await page.clock.runFor(1000);
    await page.screenshot({ path: `${SHOTS}/add-sheet-390.png` });
  }
  await dialog.getByRole('button', { name: 'Ajouter · 17h30' }).click();
  await expect(dialog).toBeHidden();
  await expect(toast(page)).toHaveText('Double espresso ajouté à 17h30');
  await expect(rows(page).first()).toContainText('17h30');
  await expect(page.locator('.explore__fresh')).toHaveCount(1);
  await expect(ghost(page)).toHaveCount(0);
  await expect(page.locator('.dock__band')).toHaveCount(0);
});

test('Ajouter maintenant, puis prévoir : une heure à venir ne survit pas à la feuille', async ({ page }) => {
  await open(page, at(14, 20));
  await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.add__relative')).toHaveText('maintenant');
  await expect(dialog.getByRole('button', { name: 'Choisis ta dose' })).toHaveAttribute('aria-disabled', 'true');
  await dialog.getByRole('button', { name: /Espresso/ }).first().click();
  await expect(dialog.locator('.add__cta')).toHaveText('Ajouter Espresso');
  await dialog.getByRole('button', { name: '15 minutes plus tard' }).click();
  await expect(dialog.locator('.add__relative')).toHaveText('dans 15 min');
  await expect(dialog.locator('.add__cta')).toHaveText('Prévoir · 14h35');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.dock__band')).toHaveCount(0);
  await expect(ghost(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(0);
});

test('raccourci à l’heure choisie : toast daté, heure gardée, Annuler', async ({ page }) => {
  await open(page);
  await explore(page, 9);
  await shortcut(page).click();
  await expect(toast(page)).toHaveText('Espresso ajouté à 9h00');
  await expect(page.locator('.dock__band')).toContainText('9h00');
  // le toast passe au-dessus du bandeau
  await page.clock.runFor(1000);
  await page.waitForTimeout(500); // la transition d'entrée (.4 s) tourne en temps réel
  const t = (await page.locator('.toast--on').last().boundingBox())!;
  const band = (await page.locator('.dock__band').boundingBox())!;
  expect(t.y + t.height).toBeLessThanOrEqual(band.y);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/scrub-toast-390.png` });
  await page.locator('.toast__action').click();
  await expect(rows(page)).toHaveCount(0);
});

test('glisser un raccourci jusqu’à une heure', async ({ page }) => {
  await open(page);
  await drag(page, shortcut(page), await chartPoint(page, 10), false);
  await expect(page.locator('.explore__zone')).toBeVisible();
  await expect(page.locator('.explore__follower')).toBeAttached();
  const delta = Math.round(amountAt([{ mg: 65, takenAt: at(10).getTime() }], at(23).getTime(), { halfLifeH: 5 }));
  await expect(page.locator('.explore__bubble--accent')).toHaveText(`10h00 · +${delta} mg estimés au coucher`);
  await expect(page.locator('.chart-card__hint')).toHaveText('Lâche pour ajouter Espresso à 10h00');
  if (SHOTS) {
    await page.clock.runFor(1000);
    await page.screenshot({ path: `${SHOTS}/drag-390.png` });
  }
  await page.mouse.up();
  await expect(toast(page)).toHaveText('Espresso ajouté à 10h00');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('10h00');
  await expect(page.locator('.explore__zone')).toHaveCount(0);
});

test('lâcher hors du graphique, Échap, et dans le futur', async ({ page }) => {
  await open(page, at(14, 20));
  await drag(page, shortcut(page), { x: 200, y: 600 });
  await expect(page.locator('.explore__zone')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(0);

  await drag(page, shortcut(page), await chartPoint(page, 10), false);
  await page.keyboard.press('Escape');
  await expect(page.locator('.explore__zone')).toHaveCount(0);
  await page.mouse.up();
  await expect(rows(page)).toHaveCount(0);

  // dans le futur aussi : un lâcher à 22h prévoit la boisson à 22h (décision d'Andréa, 2026-12-10)
  await drag(page, shortcut(page), await chartPoint(page, 22));
  await expect(rows(page).first()).toContainText('22h00');
  await expect(rows(page)).toHaveCount(1);
});

test('glisser une boisson de la feuille Ajouter', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
  const dialog = page.getByRole('dialog');
  await page.clock.runFor(1000);
  await page.waitForTimeout(500); // transition CSS de la feuille
  await drag(page, dialog.getByRole('button', { name: /Double/ }), await chartPoint(page, 12));
  await expect(dialog).toBeHidden();
  await expect(toast(page)).toHaveText('Double espresso ajouté à 12h00');
});

test('appui long : change le raccourci, sans ajout ni glissement', async ({ page }) => {
  await open(page);
  const b = (await shortcut(page).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.clock.runFor(600);
  await expect(page.getByRole('dialog')).toBeVisible();
  const p = await chartPoint(page, 10);
  await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.explore__zone')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(rows(page)).toHaveCount(0);
});

test('jour passé : toute la journée, l’ajout reste sur ce jour', async ({ page }) => {
  await open(page, at(9));
  await page.getByRole('button', { name: 'Jour précédent' }).click();
  await explore(page, 22);
  await expect(page.locator('.explore__bubble')).toHaveText('22h00');
  await shortcut(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hier');
  await expect(rows(page).first()).toContainText('22h00');
  await drag(page, shortcut(page), await chartPoint(page, 25.9));
  await expect(rows(page).first()).toContainText('1h45');
  // changer de jour oublie l'heure ; sans heure, le raccourci ajoute maintenant
  await page.getByRole('button', { name: 'Jour suivant' }).click();
  await expect(page.locator('.dock__band')).toHaveCount(0);
  await shortcut(page).click();
  await expect(toast(page)).toHaveText('Espresso ajouté');
});

for (const [width, height] of [[390, 844], [320, 568]] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`zéro scroll, exploration et feuille en ${width} × ${height}, ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, at(19));
      await shortcut(page).click();
      await page.clock.runFor(6000);
      await explore(page, 6);
      await page.clock.runFor(1000);
      const fits = () =>
        page.evaluate(() => {
          const s = document.querySelector('.screen')!;
          const bubble = document.querySelector('.explore__bubble')!.getBoundingClientRect();
          return s.scrollHeight <= s.clientHeight && document.documentElement.scrollWidth <= innerWidth && bubble.left >= 0 && bubble.right <= innerWidth;
        });
      expect(await fits()).toBe(true);
      await explore(page, 17.5);
      await page.clock.runFor(1000);
      expect(await fits()).toBe(true);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/scrub-${width}-${scheme}.png` });
      await page.locator('.chart-card__trend--add').click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: /Double/ }).click();
      await page.clock.runFor(1000);
      await page.waitForTimeout(500);
      const cta = (await dialog.locator('.add__cta').boundingBox())!;
      if (height > 600) expect(cta.y + cta.height).toBeLessThanOrEqual(height);
      expect(await dialog.locator('.sheet__body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/add-${width}-${scheme}.png` });
    });
  }
}

for (const width of [320, 360, 375] as const) test.describe(`anglais, ${width} px, grandes valeurs`, () => {
  test.use({ locale: 'en-US', viewport: { width, height: 568 } });

  test('rien ne déborde avec quatre chiffres', async ({ page }) => {
    await open(page, at(14, 20));
    const esp = page.locator('.dock__shortcut').nth(1);
    for (let i = 0; i < 12; i++) await esp.click();
    await page.clock.runFor(2 * 3_600_000);
    // la pastille de tendance tient aussi à côté de quatre chiffres
    const trend = (await page.locator('.chart-card__trend').boundingBox())!;
    const box = (await page.locator('.chart-card').boundingBox())!;
    expect(trend.x + trend.width).toBeLessThanOrEqual(box.x + box.width);
    await explore(page, 15.5);
    await page.clock.runFor(1000);
    const card = (await page.locator('.chart-card').boundingBox())!;
    const pill = (await page.locator('.chart-card__trend--add').boundingBox())!;
    expect(pill.x + pill.width).toBeLessThanOrEqual(card.x + card.width);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/en-scrub-${width}.png` });
    await page.locator('.chart-card__trend--add').click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('.add__drink').nth(1).click();
    await page.clock.runFor(1000);
    await page.waitForTimeout(500);
    for (const sel of ['.add__bed', '.add__detail', '.add__cats']) {
      expect(await dialog.locator(sel).evaluate((el) => el.scrollWidth <= el.clientWidth), sel).toBe(true);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/en-add-${width}.png` });
  });
});

test.describe('au doigt', () => {
  test.use({ hasTouch: true, isMobile: true });

  type Point = { x: number; y: number };

  /** Geste tactile par CDP : le navigateur applique touch-action et peut reprendre le geste (pointercancel). */
  async function touchDrag(page: Page, from: ReturnType<Page['locator']>, path: Point[], release = true) {
    const cdp = await page.context().newCDPSession(page);
    const b = (await from.boundingBox())!;
    let p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
    for (const q of path) {
      for (let i = 1; i <= 8; i++) {
        const touch = { x: p.x + ((q.x - p.x) * i) / 8, y: p.y + ((q.y - p.y) * i) / 8 };
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch] });
      }
      p = q;
    }
    if (!release) return cdp;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }

  /**
   * Lâche sur la courbe à l'heure pile. La cible est mesurée doigt posé, puis la bulle de l'app doit la confirmer avant
   * le lâcher : une mesure prise avant le geste pouvait viser un graphique qui avait bougé depuis (CI, 14h15 au lieu de 14h00).
   */
  async function dropAt(page: Page, cdp: CDPSession, hour: number) {
    await expect(async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [await chartPoint(page, hour)] });
      await expect(page.locator('.explore__bubble--accent')).toHaveText(new RegExp(`^${hour}h00 `), { timeout: 500 });
    }).toPass({ timeout: 5000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }

  /** Détours avant d'aller sur la courbe, depuis le centre de la source. */
  const detours: Record<string, (s: Point) => Point[]> = {
    'vers le haut': () => [],
    'en diagonale': (s) => [{ x: s.x + 60, y: s.y - 60 }],
    'sur le côté': (s) => [{ x: s.x - 100, y: s.y }],
    'vers le bas': (s) => [{ x: s.x, y: s.y + 24 }],
  };

  async function openSheet(page: Page) {
    await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
    await page.clock.runFor(1000);
    await page.waitForTimeout(500); // transition CSS de la feuille
    return page.getByRole('dialog');
  }

  async function center(l: ReturnType<Page['locator']>) {
    const b = (await l.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }

  test('depuis la feuille Ajouter, dans les quatre directions', async ({ page }) => {
    await open(page);
    let hour = 8;
    for (const [name, detour] of Object.entries(detours)) {
      const dialog = await openSheet(page);
      const drink = dialog.getByRole('button', { name: /^Double/ });
      hour += 2;
      await dropAt(page, (await touchDrag(page, drink, [...detour(await center(drink)), await chartPoint(page, hour)], false))!, hour);
      await expect(dialog, name).toBeHidden();
      await expect(toast(page), name).toHaveText(`Double espresso ajouté à ${hour}h00`);
    }
  });

  test('depuis le dock, dans les quatre directions', async ({ page }) => {
    await open(page);
    let hour = 8;
    for (const [name, detour] of Object.entries(detours)) {
      hour += 2;
      await dropAt(page, (await touchDrag(page, shortcut(page), [...detour(await center(shortcut(page))), await chartPoint(page, hour)], false))!, hour);
      await expect(toast(page), name).toHaveText(`Espresso ajouté à ${hour}h00`);
    }
  });

  test('feuille : pendant le geste elle descend et découvre la courbe, elle revient si on lâche ailleurs', async ({ page }) => {
    await open(page);
    const dialog = await openSheet(page);
    const drink = dialog.getByRole('button', { name: /^Double/ });
    const s = await center(drink);
    const top = (await dialog.boundingBox())!.y;
    const cdp = (await touchDrag(page, drink, [await chartPoint(page, 12)], false))!;
    await page.waitForTimeout(500); // transition CSS de la feuille
    const viewport = page.viewportSize()!;
    expect((await dialog.boundingBox())!.y).toBeGreaterThanOrEqual(viewport.height);
    await expect(page.locator('.chart-card__hint')).toHaveText('Lâche pour ajouter Double espresso à 12h00');
    // lâcher sous l'écran principal, hors de la courbe : rien n'est ajouté, la feuille revient
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: s.x, y: viewport.height - 20 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
    expect((await dialog.boundingBox())!.y).toBeCloseTo(top, 0);
    await expect(rows(page)).toHaveCount(0);
  });

  test('feuille : lâcher sur la feuille n’ajoute rien, un toucher coche', async ({ page }) => {
    await open(page);
    const dialog = await openSheet(page);
    const drink = dialog.getByRole('button', { name: /^Double/ });
    const s = await center(drink);
    await touchDrag(page, drink, [{ x: s.x, y: s.y + 60 }]);
    await expect(dialog).toBeVisible();
    await expect(drink).toHaveAttribute('aria-pressed', 'false'); // le clic qui suit le glisser ne coche pas
    await page.waitForTimeout(400); // sinon Chromium prend le toucher pour un double-toucher et n'envoie pas de clic
    await page.touchscreen.tap(s.x, s.y);
    await expect(drink).toHaveAttribute('aria-pressed', 'true');
    await expect(rows(page)).toHaveCount(0);
  });
});

test.describe('au doigt, 320 px', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

  test('la rangée de boissons défile sur le côté sans rien emporter ni cocher', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /^Ajouter une autre dose/ }).click();
    await page.clock.runFor(1000);
    await page.waitForTimeout(500);
    const row = page.locator('.add__drinks');
    const drink = page.getByRole('dialog').getByRole('button', { name: /^Double/ });
    const b = (await drink.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const y = b.y + b.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 250, y }] });
    for (let x = 240; x >= 50; x -= 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(await row.evaluate((r) => r.scrollLeft)).toBeGreaterThan(150);
    await expect(page.locator('.explore__follower')).toHaveCount(0);
    await expect(page.getByRole('dialog').locator('.add__drink[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

for (const [width, height] of [[390, 844], [320, 568], [1280, 800], [1440, 900]] as const) {
  for (const language of ['fr', 'en'] as const) {
    test.describe(`noms des boissons · ${language} · ${width}×${height}`, () => {
      test.use({ viewport: { width, height } });

      test('toutes les catégories tiennent sans tronquer les noms', async ({ page }) => {
        await page.addInitScript((lang) => {
          localStorage.setItem('dose-language', lang);
          const request = indexedDB.open('keyval-store');
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('keyval', 'readwrite');
            const store = tx.objectStore('keyval');
            const settings = store.get('dose:v1:settings');
            settings.onsuccess = () => store.put({ ...settings.result, lang }, 'dose:v1:settings');
            tx.oncomplete = () => db.close();
          };
        }, language);
        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        if (width < 1000) await page.locator('.dock__more').click();
        const picker = page.locator(width < 1000 ? '[role="dialog"]' : '.add-panel');
        await expect(picker.locator('.add__name').first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);

        const categories = picker.locator('.add__cat');
        await expect(categories).toHaveCount(4);
        for (let category = 0; category < await categories.count(); category++) {
          await categories.nth(category).click();
          const names = picker.locator('.add__name');
          await expect(names.first()).toBeVisible();
          expect(await names.evaluateAll((nodes) => nodes
            .filter((node) => node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight)
            .map((node) => ({ name: node.textContent, available: node.clientWidth, needed: node.scrollWidth }))),
          `Catégorie ${category}, ${language}, ${width}×${height}`).toEqual([]);
          // cochée, la boisson porte une coche : son nom doit tenir aussi
          const drinks = picker.locator('.add__drink:not(.add__drink--create)'); // « Créer » ouvre une feuille
          for (let i = 0; i < await drinks.count(); i++) {
            await drinks.nth(i).click();
            const pressed = picker.locator('.add__drink[aria-pressed="true"] .add__name');
            await expect(pressed).toHaveCount(1);
            expect(await pressed.evaluate((node) => node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight),
              `${await pressed.textContent()} cochée, ${language}, ${width}×${height}`).toBe(false);
          }
          expect(await picker.locator('.add__drink').evaluateAll((nodes) => nodes.every((node) => {
            const { width, height } = node.getBoundingClientRect();
            return width >= 44 && height >= 44;
          }))).toBe(true);
          expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight
            && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        }
      });
    });
  }
}
