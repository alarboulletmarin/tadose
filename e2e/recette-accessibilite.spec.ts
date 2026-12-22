import { expect, test, type Page } from './test';

// V4-5 lot B : toutes les cibles interactives font au moins 44 × 44 px, zone touchable comprise (::after).
// La mesure est un hit-test réel : on balaie deux lignes autour du centre et on garde les points qui tombent sur l'élément.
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

type Small = { label: string; w: number; h: number };

async function smallTargets(page: Page, scope = 'body'): Promise<Small[]> {
  return page.evaluate((scopeSel) => {
    const SEL = 'button, a[href], input, select, textarea, summary, [role=button], [role=slider], [role=switch], [role=tab], [tabindex]:not([tabindex="-1"])';
    const out: { label: string; w: number; h: number }[] = [];
    const reach = (el: Element, x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      return !!hit && el.contains(hit);
    };
    const marks = [...document.querySelectorAll('.marks__target')];
    for (const el of document.querySelectorAll(`${scopeSel} :is(${SEL}), ${scopeSel}:is(${SEL})`)) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // une rangée à moitié coupée par le défilement n'est pas une cible trop petite
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      const cx = Math.round(r.left + r.width / 2);
      const cy = Math.round(r.top + r.height / 2);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let d = -60; d <= 60; d++) {
        if (reach(el, cx + d, cy)) { minX = Math.min(minX, cx + d); maxX = Math.max(maxX, cx + d + 1); }
        if (reach(el, cx, cy + d)) { minY = Math.min(minY, cy + d); maxY = Math.max(maxY, cy + d + 1); }
      }
      // rien ne reçoit le toucher (feuille ouverte au-dessus, élément hors écran) : pas une cible
      if (minX === Infinity || minY === Infinity) continue;
      const w = maxX - minX;
      const h = maxY - minY;
      // 0,5 px : arrondi de la mesure au pixel
      // deux repères de prise à moins de 44 px l'un de l'autre se partagent forcément leur zone : on exige alors la boîte de 44 px, pas le hit-test
      const mark = el.classList.contains('marks__target');
      const crowded = mark && marks.some((o) => {
        if (o === el) return false;
        const q = o.getBoundingClientRect();
        return Math.abs(q.left - r.left) < 43.5 && Math.abs(q.top - r.top) < 43.5;
      });
      // sept colonnes par ligne : sous 375 px la colonne ne peut pas faire 44 px de large (limite physique) ;
      // on exige alors le plancher WCAG 2.2 AA (2.5.8, 24 px) et toujours 44 px de haut. Au-delà, 44 × 44 comme partout.
      const column = el.classList.contains('stats__day') || el.classList.contains('stats__cell');
      const minW = column && innerWidth < 375 ? 24 : 43.5;
      if (column) { if (h < 43.5 || w < minW) out.push({ label: String(el.className), w, h }); continue; }
      if (crowded ? r.width < 43.5 || r.height < 43.5 : w < 43.5 || h < 43.5) {
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
        out.push({ label: `${el.tagName.toLowerCase()}.${(el as HTMLElement).className || ''} « ${name} »`, w, h });
      }
    }
    return out;
  }, scope);
}

const expectBig = async (page: Page, scope?: string) => expect(await smallTargets(page, scope)).toEqual([]);

const VIEWPORTS = [
  { name: 'mobile 320', width: 320, height: 568, touch: true },
  { name: 'mobile 390', width: 390, height: 844, touch: true },
  { name: 'tablette 820', width: 820, height: 1180, touch: true },
  { name: 'desktop 1440', width: 1440, height: 900, touch: false },
] as const;

async function settle(page: Page) {
  await page.waitForTimeout(450); // fin de l'ouverture de la feuille
}

const open = {
  add: async (page: Page) => page.getByRole('button', { name: 'Ajouter une autre dose ou voir son effet' }).click(),
  edit: async (page: Page) => page.locator('.recent__row').first().click(),
  journal: async (page: Page) => page.getByRole('button', { name: /^Tout voir/ }).click(),
  stats: async (page: Page) => page.getByRole('button', { name: 'Suivi de la semaine et du mois' }).click(),
  bed: async (page: Page) => page.getByRole('button', { name: /^Au coucher/ }).click(),
  learn: async (page: Page) => page.locator('.chart-card__trend').click(),
  settings: async (page: Page) => page.getByRole('button', { name: 'Réglages', exact: true }).click(),
  fav: async (page: Page) => { await open.settings(page); await settle(page); await page.getByRole('button', { name: /^Raccourci 1/ }).click(); },
  sources: async (page: Page) => { await open.settings(page); await settle(page); await page.getByRole('button', { name: 'Méthode, études et sources' }).click(); },
  legal: async (page: Page) => { await open.settings(page); await settle(page); await page.getByRole('button', { name: 'Mentions légales et crédits' }).click(); },
  drink: async (page: Page) => { await open.settings(page); await settle(page); await page.getByRole('button', { name: 'Créer ma boisson' }).click(); },
  news: async (page: Page) => { await open.settings(page); await settle(page); await page.getByRole('button', { name: /^Nouveautés/ }).click(); },
} as const;

for (const vp of VIEWPORTS) {
  test.describe(`cibles ≥ 44 px, ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.touch });

    test('écran principal', async ({ page }) => {
      await scenario(page);
      await page.clock.runFor(6000);
      await expectBig(page);
    });

    test('écran principal avec un toast', async ({ page }) => {
      await scenario(page);
      await page.getByRole('button', { name: /^Ajouter Espresso/ }).click();
      await expect(page.locator('.toast--on')).toBeVisible();
      // le toast recouvre le dock et les rangées : on ne mesure que ses propres boutons
      await expectBig(page, '.toast');
    });

    test('écran principal avec une prise sélectionnée', async ({ page }) => {
      await scenario(page);
      await page.clock.runFor(6000);
      await page.locator('.marks button').first().click();
      await expect(page.locator('.chart-card__actions')).toBeVisible();
      await expectBig(page);
    });

    test('jour vide', async ({ page }) => {
      await page.clock.install({ time: at(9) });
      await page.goto('/');
      await expectBig(page);
    });

    for (const id of Object.keys(open) as (keyof typeof open)[]) {
      // desktop : le panneau d'ajout est permanent, la feuille Ajouter n'existe pas
      test(`feuille ${id}`, async ({ page }) => {
        test.skip(vp.width >= 1024 && id === 'add', 'panneau permanent en desktop');
        await scenario(page);
        await page.clock.runFor(6000);
        await open[id](page);
        await settle(page);
        await expectBig(page);
      });
    }
  });
}

test.describe('visite guidée', () => {
  test.use({ skipTour: false, viewport: { width: 390, height: 844 }, hasTouch: true });
  test('chaque étape', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.tour__card');
    await expect(card).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(450);
      await expectBig(page);
      const next = card.getByRole('button', { name: /^(Suivant|Terminer|Compris)/ });
      if (!(await next.count())) break;
      await next.first().click();
    }
  });
});
