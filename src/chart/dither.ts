// Trame du graphique (DESIGN.md §4), portée du prototype v4 (claude.ai/artifact/L2iZzcWx9Xcy4H7j4Bdiqn). Pur.
// Coordonnées en cellules, y vers le bas ; la ligne 0 des données est en bas.
import { nz } from './noise.ts';

export type DitherOpts = {
  rows: number;
  yMax: number;
  density: number;
  fromCol?: number;
  toCol?: number; // exclu
  /** mg déjà dessinés par colonne : seules les cellules au-dessus de ce trait sont remplies (aperçu). */
  base?: readonly number[];
  /** Poussière au-dessus du sommet (DESIGN §4.2) : calques du graphique seulement. */
  dust?: boolean;
  /** Seuil fixe `densité > nz`, sans profil vertical : aperçu (§4.2) et carrés du mois (§5.4). */
  flat?: boolean;
  /** Graine du grain par cellule (colonne, ligne de données) : frisson de l'arrivée (§4.2). 0 par défaut. */
  seed?: (col: number, row: number) => number;
};

const TOP_CELLS = 2;
const DUST_SEED = 3;
const DUST_ROWS = 3;

/** Probabilité d'un grain à la distance k (≥ 1) du sommet. */
export const dustChance = (k: number, density: number): number =>
  0.065 * Math.exp(-(k - 1) / 1.2) * (density < 1 ? 0.6 : 1);

export function yMax(peakMg: number): number {
  return Math.max(200, Math.ceil((peakMg + 150) / 100) * 100);
}

export function cellIntensity(r: number, h: number, density: number): number {
  return (0.06 + 0.94 * ((r + 0.5) / h) ** 1.5) * density;
}

export function columnTimes(from: number, to: number, cols: number): number[] {
  return Array.from({ length: cols }, (_, i) => from + ((i + 0.5) * (to - from)) / cols);
}

export const pixel = (x: number, y: number) => `M${x} ${y}m.1 .1h.8v.8h-.8z`;

export function ditherPath(values: readonly number[], opts: DitherOpts): string {
  const { rows, density, base, dust, flat, seed, fromCol = 0, toCol = values.length } = opts;
  let d = '';
  for (let i = Math.max(0, fromCol); i < Math.min(values.length, toCol); i++) {
    const h = (values[i]! / opts.yMax) * rows;
    const first = base ? Math.max(0, Math.floor((base[i]! / opts.yMax) * rows) + 1) : 0;
    const top = Math.floor(h);
    for (let r = first; r < Math.min(top, rows); r++)
      // sommet plein : les 2 cellules sous le trait sont toujours allumées (hors aperçu et carrés)
      if ((!flat && r >= top - TOP_CELLS) || (flat ? density : cellIntensity(r, h, density)) > nz(i, r, seed?.(i, r))) d += pixel(i, rows - 1 - r);
    // les grains restent au-dessus de la ligne du sommet : le trait `--line` n'est jamais touché
    if (dust && h > 0.3)
      for (let k = 1; k <= DUST_ROWS && top + k < rows; k++)
        if (nz(i, top + k, DUST_SEED) < dustChance(k, density)) d += pixel(i, rows - 1 - (top + k));
  }
  return d;
}

/** Tête de lecture (DESIGN §4.4) : une colonne de pixels, toutes les lignes, dans la cellule de l'heure. */
export function nowColumn(nowCol: number, cols: number, rows: number): string {
  const x = Math.min(cols - 1, Math.floor(nowCol));
  let d = '';
  for (let y = 0; y < rows; y++) d += pixel(x, y);
  return d;
}

/** Trait du haut. `step` 2 : pointillé (colonnes paires). `below` 1 : la cellule du dessous (liseré). */
export function topLinePath(
  values: readonly number[],
  rows: number,
  max: number,
  fromCol = 0,
  toCol = values.length,
  step = 1,
  below = 0,
): string {
  let d = '';
  for (let i = Math.max(0, fromCol); i < Math.min(values.length, toCol); i++) {
    const h = (values[i]! / max) * rows;
    // sous 0,3 cellule la courbe est au repos : pas de trait
    if (h > 0.3 && i % step === 0) d += pixel(i, rows - 1 - Math.min(Math.floor(h), rows - 1) + below);
  }
  return d;
}

/** Graduations tous les 100 mg (DESIGN §4.3) ; au-delà, 200, 500 ou 1000 mg pour garder au moins 8 lignes entre deux. */
export function gridLines(rows: number, max: number): { mg: number; y: number }[] {
  const step = [100, 200, 500, 1000].find((s) => (s / max) * rows >= 8) ?? 1000;
  const lines = [];
  for (let mg = step; mg < max; mg += step) lines.push({ mg, y: rows - 1 - Math.round((mg / max) * rows) });
  return lines;
}

export function chartGrid(width: number): { cols: number; rows: number } {
  if (width >= 1024) return { cols: 200, rows: 70 };
  if (width >= 640) return { cols: 160, rows: 64 };
  return { cols: 96, rows: 46 };
}

/** Interpolation de l'affichage courant vers la cible, t dans [0 ; 1], sortie amortie. */
export function tween(from: readonly number[], to: readonly number[], t: number): number[] {
  const e = 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
  return to.map((v, i) => (e === 1 ? v : (from[i] ?? v) + (v - (from[i] ?? v)) * e));
}
