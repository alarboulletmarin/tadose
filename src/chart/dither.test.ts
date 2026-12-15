import { describe, expect, it } from 'vitest';
import { nz } from './noise';
import {
  cellIntensity, chartGrid, columnTimes, dustChance, ditherPath, gridLines, nowColumn, pixel, topLinePath, tween, yMax,
} from './dither';

const cells = (d: string) =>
  [...d.matchAll(/M([\d.]+) ([\d.]+)m/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
const base = { rows: 46, yMax: 200, density: 1 };
const full = Array<number>(8).fill(200);

describe('yMax', () => {
  it.each([[0, 200], [49, 200], [50, 200], [51, 300], [250, 400], [251, 500], [100_000, 100_200]])(
    'pic %d → %d', (peak, max) => expect(yMax(peak)).toBe(max),
  );
});

describe('ditherPath', () => {
  it('intensité de DESIGN §4.2', () => {
    expect(cellIntensity(0, 1, 1)).toBeCloseTo(0.06 + 0.94 * 0.5 ** 1.5);
    expect(cellIntensity(9, 10, 0.5)).toBeCloseTo((0.06 + 0.94 * 0.95 ** 1.5) * 0.5);
  });

  it('allume exactement les cellules au-dessus du seuil nz, ligne 0 en bas', () => {
    const lit = new Set(cells(ditherPath(full, base)).map(String));
    for (let i = 0; i < full.length; i++)
      for (let r = 0; r < 46; r++)
        expect(lit.has(String([i, 45 - r]))).toBe(cellIntensity(r, 46, 1) > nz(i, r));
  });

  it('colonne pleine à densité 1 : la cellule du haut est toujours allumée', () => {
    const top = cells(ditherPath(full, base)).filter(([, y]) => y === 0);
    expect(top).toHaveLength(full.length);
  });

  it('colonnes vides, négatives, sous une cellule, ou aucune colonne : rien', () => {
    expect(ditherPath([0, -5, 4], base)).toBe('');
    expect(ditherPath([], base)).toBe('');
  });

  it('densités 0,5 et 0,34 : de moins en moins de pixels', () => {
    const [a, b, c] = [1, 0.5, 0.34].map((density) => cells(ditherPath(full, { ...base, density })).length);
    expect(a).toBeGreaterThan(b!);
    expect(b).toBeGreaterThan(c!);
    expect(c).toBeGreaterThan(0);
  });

  it('borne les colonnes (toCol exclu) et coupe au haut du graphique', () => {
    const d = ditherPath(Array<number>(8).fill(250), { ...base, fromCol: 2, toCol: 5 });
    expect(new Set(cells(d).map(([x]) => x))).toEqual(new Set([2, 3, 4]));
    expect(cells(d).every(([, y]) => y >= 0 && y < 46)).toBe(true);
    expect(ditherPath(full, { ...base, fromCol: -3, toCol: 99 })).toBe(ditherPath(full, base));
  });

  it('base : ne remplit qu’au-dessus du trait existant', () => {
    const under = Array<number>(8).fill(100); // 23 cellules, trait en ligne 23
    expect(cells(ditherPath(full, { ...base, base: under })).every(([, y]) => 45 - y > 23)).toBe(true);
    expect(ditherPath(under, { ...base, base: under })).toBe('');
  });

  it('pas de damier : les seuils ne se répètent pas tous les 4 colonnes', () => {
    const col = (i: number) => cells(ditherPath(full, base)).filter(([x]) => x === i).map(([, y]) => y).join();
    expect(col(0)).not.toBe(col(4));
  });

  it('ne scintille pas : même état, mêmes cellules ; seule la hauteur déplace le haut', () => {
    const a = ditherPath([100, 100], { ...base, dust: true });
    expect(ditherPath([100, 100], { ...base, dust: true })).toBe(a);
    // le seuil d'une cellule ne dépend pas de la colonne voisine ni de la hauteur
    const tall = new Set(cells(ditherPath([100, 150], base)).map(String));
    const low = cells(ditherPath([100, 100], base)).filter(([x]) => x === 0).map(String);
    expect(low.every((c) => tall.has(c))).toBe(true);
    for (const [x, y] of cells(ditherPath([150], base)))
      expect(cellIntensity(45 - y, (150 / 200) * 46, 1)).toBeGreaterThan(nz(x, 45 - y));
  });

  it('est déterministe', () => {
    expect(ditherPath(full, base)).toBe(ditherPath([...full], base));
  });
});

describe('sommet plein', () => {
  it('les 2 cellules sous le trait sont toujours allumées, même à faible densité', () => {
    const d = cells(ditherPath(Array<number>(96).fill(100), { ...base, density: 0.1 }));
    const top = 45 - 23;
    for (let i = 0; i < 96; i++) for (const y of [top + 1, top + 2]) expect(d.some(([x, yy]) => x === i && yy === y)).toBe(true);
  });
  it('pas pour le grain à seuil fixe (aperçu, carrés)', () => {
    expect(ditherPath([100], { ...base, density: 0, flat: true })).toBe('');
  });
});

describe('poussière', () => {
  const v = Array<number>(96).fill(100);
  const withDust = cells(ditherPath(v, { ...base, dust: true }));
  const without = new Set(cells(ditherPath(v, base)).map(String));
  const extra = withDust.filter((c) => !without.has(String(c)));
  const top = 45 - Math.floor((100 / 200) * 46); // ligne SVG du trait

  it('probabilité 0,065·e^(−(k−1)/1,2), ×0,6 en projection', () => {
    expect(dustChance(1, 1)).toBeCloseTo(0.065);
    expect(dustChance(2, 1)).toBeCloseTo(0.065 * Math.exp(-1 / 1.2));
    expect(dustChance(1, 0.6)).toBeCloseTo(0.039);
  });
  it('au-dessus du sommet seulement, 3 cellules au plus, jamais sur le trait', () => {
    expect(extra.length).toBeGreaterThan(0);
    for (const [, y] of extra) {
      expect(y).toBeLessThan(top); // strictement au-dessus de la ligne `--line`
      expect(y).toBeGreaterThanOrEqual(top - 3);
    }
    expect(withDust.some(([, y]) => y === top)).toBe(false);
  });
  it('se raréfie en montant', () => {
    const n = (k: number) => extra.filter(([, y]) => y === top - k).length;
    expect(n(1)).toBeGreaterThan(n(3));
  });
  it('pas de poussière sur une colonne au repos ni contre le haut', () => {
    expect(ditherPath([0.2], { ...base, dust: true })).toBe('');
    const near = ditherPath([199], { ...base, dust: true });
    expect(cells(near).every(([, y]) => y >= 0)).toBe(true);
  });
});

describe('nowColumn', () => {
  it('une cellule de large, toutes les lignes, pixel de 0,8', () => {
    const c = cells(nowColumn(10.7, 96, 46));
    expect(c).toHaveLength(46);
    expect(new Set(c.map(([x]) => x))).toEqual(new Set([10]));
    expect(nowColumn(0, 96, 1)).toBe(pixel(0, 0));
  });
  it('reste dans la grille quand l’heure est au bord droit', () => {
    expect(new Set(cells(nowColumn(96, 96, 3)).map(([x]) => x))).toEqual(new Set([95]));
  });
});

describe('topLinePath', () => {
  it('trait continu, pointillé, bornes et repos', () => {
    const v = [100, 100, 100, 100, 0, 1];
    expect(cells(topLinePath(v, 46, 200)).map(([x]) => x)).toEqual([0, 1, 2, 3]);
    expect(cells(topLinePath(v, 46, 200, 1, 6, 2)).map(([x]) => x)).toEqual([2]);
    expect(topLinePath([100], 46, 200)).toBe(pixel(0, 22));
    expect(topLinePath([100], 46, 200, 0, 1, 1, 1)).toBe(pixel(0, 23)); // liseré
    expect(topLinePath([9999], 46, 200)).toBe(pixel(0, 0));
  });
});

describe('géométrie', () => {
  it('centres de colonne', () => expect(columnTimes(0, 100, 4)).toEqual([12.5, 37.5, 62.5, 87.5]));
  it('graduations tous les 100 mg, sans le plafond', () => {
    expect(gridLines(46, 200)).toEqual([{ mg: 100, y: 22 }]);
    expect(gridLines(46, 400).map((l) => l.mg)).toEqual([100, 200, 300]);
    // même 1000 mg ne laisse pas 8 lignes : on garde 1000 mg
    expect(gridLines(10, 5000).map((l) => l.mg)).toEqual([1000, 2000, 3000, 4000]);
  });
  it.each([[320, 96], [639, 96], [640, 160], [1023, 160], [1024, 200], [1440, 200]])(
    'largeur %d → %d colonnes', (w, cols) => expect(chartGrid(w).cols).toBe(cols),
  );
  it('tween : départ, arrivée exacte, bornes', () => {
    expect(tween([0], [10], 0)).toEqual([0]);
    expect(tween([0], [10], 0.5)).toEqual([8.75]);
    expect(tween([0.1], [0.3], 1)).toEqual([0.3]);
    expect(tween([0], [10], 7)).toEqual([10]);
    expect(tween([], [10], 0)).toEqual([10]);
  });
});

describe('flat : seuil fixe sans profil vertical', () => {
  const count = (d: string) => (d.match(/M/g) ?? []).length;
  it('densité 1 : toutes les cellules, en bas comme en haut', () => {
    expect(count(ditherPath(Array<number>(8).fill(8), { rows: 8, yMax: 8, density: 1, flat: true }))).toBe(64);
  });
  it('le bas est aussi dense que le haut', () => {
    const d = ditherPath(Array<number>(40).fill(40), { rows: 40, yMax: 40, density: 0.34, flat: true });
    const ys = [...d.matchAll(/M\d+ (\d+)/g)].map((m) => Number(m[1]));
    const low = ys.filter((y) => y >= 20).length;
    const high = ys.filter((y) => y < 20).length;
    expect(Math.abs(low - high) / (low + high)).toBeLessThan(0.15);
  });
  it('sans flat, le profil allège le bas', () => {
    expect(count(ditherPath(Array<number>(8).fill(8), { rows: 8, yMax: 8, density: 1 }))).toBeLessThan(64);
  });
});

describe('ditherPath : graine par cellule (frisson)', () => {
  const o = { rows: 20, yMax: 100, density: 1 };
  it('sans graine ou graine 0 : le grain d’origine ; autre graine : un autre grain', () => {
    const v = [60, 80, 40];
    expect(ditherPath(v, { ...o, seed: () => 0 })).toBe(ditherPath(v, o));
    expect(ditherPath(v, { ...o, seed: () => 41 })).not.toBe(ditherPath(v, o));
  });
});
