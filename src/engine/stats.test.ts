import { describe, expect, it } from 'vitest';
import { amountAt } from './model';
import { dayStat, periodDays, summarize } from './stats';
import type { DayStat } from './stats';
import { bedtimeOn } from './daily';

const P = { halfLifeH: 5 } as const;
const d = (m: number, day: number) => new Date(2026, m - 1, day);
const at = (m: number, day: number, h: number, min = 0) => new Date(2026, m - 1, day, h, min).getTime();

describe('dayStat', () => {
  const intakes = [
    { mg: 80, takenAt: at(12, 3, 22) }, // la veille, au soir
    { mg: 60, takenAt: at(12, 4, 8) },
    { mg: 100, takenAt: at(12, 4, 16, 45) },
    { mg: 50, takenAt: at(12, 5, 3) }, // 03:00 : encore la journée du 4
    { mg: 70, takenAt: at(12, 5, 6) }, // 06:00 : journée du 5
  ];
  it('somme, dernière prise et nombre sur 06:00 → 06:00', () => {
    const s = dayStat(intakes, d(12, 4), '23:00', P);
    expect(s.mg).toBe(210);
    expect(s.count).toBe(3);
    expect(s.lastAt).toBe(at(12, 5, 3));
  });
  it('caféine au coucher : prises de la veille comprises, celles d’après exclues', () => {
    const s = dayStat(intakes, d(12, 4), '23:00', P);
    const own = intakes.filter((i) => i.takenAt < at(12, 4, 23));
    expect(s.bedMg).toBeCloseTo(amountAt(own, bedtimeOn(d(12, 4), '23:00'), P), 9);
    const withoutEve = amountAt(own.slice(1), at(12, 4, 23), P);
    expect(s.bedMg).toBeGreaterThan(withoutEve);
  });
  it('un jour sans prise : 0 mg, pas d’heure, mais le reste de la veille', () => {
    const s = dayStat([{ mg: 200, takenAt: at(12, 4, 23) }], d(12, 5), '23:00', P);
    expect(s).toMatchObject({ mg: 0, count: 0, lastAt: null });
    expect(s.bedMg).toBeGreaterThan(0);
    expect(dayStat([], d(12, 5), '23:00', P).bedMg).toBe(0);
  });
});

describe('summarize', () => {
  const stat = (day: Date, mg: number, bedMg: number, lastAt: number | null): DayStat => ({ day, mg, bedMg, lastAt, count: lastAt ? 1 : 0 });
  const now = at(12, 4, 14); // vendredi 4
  const week = [
    stat(d(12, 1), 200, 120, at(12, 1, 18)),
    stat(d(12, 2), 0, 10, null),
    stat(d(12, 3), 400, 99.6, at(12, 3, 16)),
    stat(d(12, 4), 100, 30, at(12, 4, 8)),
    stat(d(12, 5), 999, 999, at(12, 5, 20)), // à venir : ignoré
  ];
  const first = at(11, 1, 8);
  const s = summarize(week, now, 100, first);
  it('ne compte que les jours passés', () => expect(s.days).toBe(4));
  it('moyennes arrondies', () => {
    expect(s.avgMg).toBe(175);
    expect(s.avgBedMg).toBe(65); // (120 + 10 + 99,6 + 30) / 4 = 64,9
  });
  it('heure moyenne des seuls jours avec boisson, au quart d’heure', () => {
    // 12 h, 10 h, 2 h après 06:00 → 8 h → 480 min
    expect(s.avgLastMin).toBe(480);
    const odd = [stat(d(12, 3), 0, 0, at(12, 3, 6, 20)), stat(d(12, 4), 0, 0, at(12, 4, 6, 0))];
    expect(summarize(odd, now, 100, first).avgLastMin).toBe(15); // 10 min → 15
  });
  it('heure moyenne en heure d’horloge, aussi les jours de changement d’heure', () => {
    for (const [m, day] of [[3, 28], [10, 24]] as const) {
      const one = [stat(d(m, day), 0, 0, at(m, day + 1, 4, 0))];
      expect(summarize(one, at(m, day + 2, 12), 100, at(1, 1, 8)).avgLastMin).toBe(22 * 60); // 04:00 = 22 h après 06:00
    }
  });
  it('nuits à 100 mg ou plus, sur la valeur arrondie', () => expect(s.nightsAbove).toBe(2));
  it('sans aucun jour ni boisson', () => {
    expect(summarize([], now, 100, null)).toEqual({ days: 0, avgMg: 0, avgBedMg: 0, avgLastMin: null, nightsAbove: 0 });
    expect(summarize([stat(d(12, 4), 0, 0, null)], now, 100, first).avgLastMin).toBeNull();
  });
  it('compte à partir du jour de la première prise', () => {
    expect(summarize(week, now, 100, at(12, 3, 16))).toMatchObject({ days: 2, avgMg: 250, avgBedMg: 65, nightsAbove: 1 });
    expect(summarize(week, now, 100, at(12, 4, 3)).days).toBe(2); // 03:00 : encore la journée du 3
    expect(summarize(week, now, 100, at(12, 4, 8))).toMatchObject({ days: 1, avgMg: 100 });
  });
  it('aucun jour compté avant la première prise, ou sans prise', () => {
    expect(summarize(week, now, 100, at(12, 5, 8))).toMatchObject({ days: 0, avgMg: 0, avgLastMin: null });
    expect(summarize(week, now, 100, null).days).toBe(0);
  });
  it('avant 06:00, la veille est encore « aujourd’hui »', () => {
    expect(summarize(week, at(12, 4, 3), 100, first).days).toBe(3);
  });
});

describe('periodDays', () => {
  it('semaine du lundi au dimanche', () => {
    const w = periodDays('week', d(12, 4), 0);
    expect(w[0]).toEqual(d(11, 30));
    expect(w[6]).toEqual(d(12, 6));
    expect(periodDays('week', d(12, 6), 0)[0]).toEqual(d(11, 30)); // dimanche
    expect(periodDays('week', d(12, 7), 0)[0]).toEqual(d(12, 7)); // lundi
  });
  it('semaine précédente et plus loin, à cheval sur l’année', () => {
    expect(periodDays('week', d(12, 4), -1)[0]).toEqual(d(11, 23));
    expect(periodDays('week', new Date(2026, 0, 2), -1)[0]).toEqual(new Date(2025, 11, 22));
  });
  it('mois civil, bissextile, et retour d’année', () => {
    expect(periodDays('month', d(12, 4), 0)).toHaveLength(31);
    expect(periodDays('month', d(12, 4), -1)).toHaveLength(30);
    expect(periodDays('month', new Date(2028, 2, 10), -1)).toHaveLength(29);
    expect(periodDays('month', new Date(2026, 0, 15), -1)[0]).toEqual(new Date(2025, 11, 1));
  });
});
