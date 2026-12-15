import { describe, expect, it } from 'vitest';
import type { Intake } from '@/engine/types';
import i18n from '@/i18n';
import { EFSA_DAY_MG, SHARE_COLS, SHARE_ROWS, shareContent, shareFileName, type ShareInput } from './shareImage';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const intake = (mg: number, takenAt: number): Intake => ({ id: String(takenAt), drinkId: 'esp', name: 'Espresso', mg, takenAt });
const day4 = new Date(2026, 11, 4);
const input = (intakes: Intake[], now = at(4, 14, 20), day = day4): ShareInput => ({ intakes, params: { halfLifeH: 5 }, day, bedtime: '23:00', now });
const fr = (i: ShareInput) => shareContent(i, i18n.getFixedT('fr'), 'fr');
const en = (i: ShareInput) => shareContent(i, i18n.getFixedT('en'), 'en');
// cellules d'un calque : chaque pixel s'écrit « Mx y… »
const cells = (d: string) => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
const typical = [intake(128, at(4, 8)), intake(64, at(4, 13, 30)), intake(75, at(4, 16, 45))];

describe('shareContent', () => {
  it('journée type, aujourd’hui : total, dernière prise, coucher, maintenant', () => {
    const c = fr(input(typical));
    expect(c.name).toBe('tadose');
    expect(c.label).toBe('Caféine bue aujourd’hui, ven. 4 déc.');
    expect(c.total).toBe('267');
    expect(c.unit).toBe('mg');
    expect(c.count).toBe('3 prises, dernière à 16h45');
    expect(c.bed).toMatch(/^≈ \d+ mg estimés au coucher, 23h00$/);
    expect(c.zone).toBe('sous le repère de 100 mg');
    expect(c.efsa).toBeNull();
    expect(c.now).toBe('14h20');
    expect(c.axis).toEqual(['6h', '10h', '14h', '18h', '22h', '2h']);
    expect(c.footer).toBe('valeurs estimées, pas une mesure');
    // passé jusqu'à la colonne de maintenant, projection ensuite, tête de lecture sur la dernière colonne passée
    const split = c.nowCol!;
    expect(split).toBe(Math.ceil(((8 + 20 / 60) / 20) * SHARE_COLS));
    expect(cells(c.paths.past).every(([x]) => x! < split)).toBe(true);
    expect(cells(c.paths.future).every(([x]) => x! >= split)).toBe(true);
    expect(cells(c.paths.future).length).toBeGreaterThan(0);
    expect(new Set(cells(c.paths.now).map(([x]) => x))).toEqual(new Set([split - 1]));
    expect(cells(c.paths.now)).toHaveLength(SHARE_ROWS);
    // aucun pixel hors de la grille
    for (const d of Object.values(c.paths))
      for (const [x, y] of cells(d)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(SHARE_COLS);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(SHARE_ROWS);
      }
    expect(c.scale.map((s) => s.label)).toEqual(['100 mg', '200 mg']);
    expect(c.paths.bed).not.toBe('');
  });

  it('jour vide : 0 mg, aucune prise, courbe vide, mais la grille et maintenant restent', () => {
    const c = fr(input([], at(4, 10, 15)));
    expect(c.total).toBe('0');
    expect(c.count).toBe('Aucune prise ce jour.');
    expect(c.bed).toBe('< 1 mg estimés au coucher, 23h00');
    expect(c.zone).toBe('sous le repère de 100 mg');
    expect(c.efsa).toBeNull();
    expect(c.paths.past + c.paths.future + c.paths.line + c.paths.rim).toBe('');
    expect(c.paths.grid).not.toBe('');
    expect(c.now).toBe('10h15');
  });

  it('une seule prise : « 1 prise, à 9h00 »', () => {
    expect(fr(input([intake(95, at(4, 9))], at(4, 11))).count).toBe('1 prise, à 9h00');
    expect(en(input([intake(95, at(4, 9))], at(4, 11))).count).toBe('1 intake, at 9:00 am');
  });

  it('au-delà du repère EFSA : la ligne apparaît après 400 mg, pas à 400 mg pile', () => {
    const over = [intake(140, at(4, 7, 30)), intake(128, at(4, 10)), intake(160, at(4, 14)), intake(64, at(4, 17, 30))];
    const c = fr(input(over, at(4, 18, 30)));
    expect(c.total).toBe('492');
    expect(c.efsa).toBe('Au-dessus du repère EFSA de 400 mg par jour.');
    expect(c.zone).toBe('au-dessus du repère de 100 mg');
    expect(fr(input([intake(EFSA_DAY_MG, at(4, 8))])).efsa).toBeNull();
  });

  it('jour passé : libellé daté, ni maintenant ni projection', () => {
    const c = fr(input([intake(95, at(1, 7, 45)), intake(64, at(1, 19))], at(4, 12), new Date(2026, 11, 1)));
    expect(c.label).toBe('Caféine bue le mar. 1 déc.');
    expect(c.now).toBeNull();
    expect(c.nowCol).toBeNull();
    expect(c.paths.future).toBe('');
    expect(c.paths.now).toBe('');
    expect(c.count).toBe('2 prises, dernière à 19h00');
  });

  it('ne compte que les prises du jour affiché', () => {
    const c = fr(input([intake(200, at(3, 22)), ...typical]));
    expect(c.total).toBe('267');
  });

  it('en anglais', () => {
    const c = en(input(typical));
    expect(c.label).toBe('Caffeine drunk today, Fri 4 Dec');
    expect(c.count).toBe('3 intakes, last at 4:45 pm');
    expect(c.bed).toMatch(/^≈ \d+ mg estimated at bedtime, 11:00 pm$/);
    expect(c.zone).toBe('below the 100 mg marker');
    expect(c.now).toBe('2:20 pm');
    expect(c.footer).toBe('estimated values, not a measurement');
    expect(en(input([])).count).toBe('No intake this day.');
  });

  it('un total à 4 chiffres garde le séparateur de la langue', () => {
    const big = Array.from({ length: 11 }, (_, i) => intake(100, at(4, 7 + i)));
    expect(fr(input(big, at(4, 20))).total).toBe('1\u202f100');
    expect(en(input(big, at(4, 20))).total).toBe('1,100');
  });
});

describe('shareFileName', () => {
  it('date le fichier du jour affiché', () => {
    expect(shareFileName(new Date(2026, 0, 5))).toBe('tadose-2026-01-05.png');
  });
});
