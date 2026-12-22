import { bedtimeOn, dailyIntake, dayBounds, doseDayOf } from './daily';
import { residualAt } from './series';
import type { Dose, Params } from './types';

export type DayStat = {
  day: Date;
  mg: number; // bus ce jour
  bedMg: number; // estimés au coucher, prises de la veille comprises
  lastAt: number | null; // dernière prise du jour
  count: number;
};

export type StatsSummary = {
  days: number;
  avgMg: number;
  avgBedMg: number;
  /** Minutes depuis 06:00, arrondies au quart d'heure ; null si aucune boisson. */
  avgLastMin: number | null;
  nightsAbove: number;
};

export function dayStat(intakes: readonly Dose[], day: Date, bedtime: string, params: Params): DayStat {
  const { from, to } = dayBounds(day);
  const of = intakes.filter((i) => i.takenAt >= from && i.takenAt < to);
  return {
    day,
    mg: dailyIntake(intakes, day),
    // amountAt ignore ce qui est bu après le coucher visé : tout `intakes` convient
    bedMg: residualAt(intakes, bedtimeOn(day, bedtime), params),
    lastAt: of.length ? Math.max(...of.map((i) => i.takenAt)) : null,
    count: of.length,
  };
}

/** Minutes d'horloge locale depuis 06:00 (insensible au changement d'heure). */
const clockMinSince6 = (t: number) => {
  const d = new Date(t);
  return (d.getHours() * 60 + d.getMinutes() - 360 + 1440) % 1440;
};

/** Moyennes sur les jours passés (aujourd'hui compris), à partir du jour de la première prise `firstAt` (null : aucune). */
export function summarize(stats: readonly DayStat[], now: number, thresholdMg: number, firstAt: number | null): StatsSummary {
  const today = doseDayOf(now).getTime();
  const first = firstAt === null ? Infinity : doseDayOf(firstAt).getTime();
  const past = stats.filter((s) => s.day.getTime() >= first && s.day.getTime() <= today);
  const n = past.length || 1;
  const drank = past.filter((s) => s.lastAt !== null);
  const lastMin = drank.reduce((sum, s) => sum + clockMinSince6(s.lastAt!), 0) / (drank.length || 1);
  return {
    days: past.length,
    avgMg: Math.round(past.reduce((sum, s) => sum + s.mg, 0) / n),
    avgBedMg: Math.round(past.reduce((sum, s) => sum + s.bedMg, 0) / n),
    avgLastMin: drank.length ? Math.round(lastMin / 15) * 15 : null,
    nightsAbove: past.filter((s) => Math.round(s.bedMg) >= thresholdMg).length,
  };
}

/** Jours de la période `offset` (0 = en cours, −1 = précédente…) autour de `today` : semaine du lundi, ou mois civil. */
export function periodDays(kind: 'week' | 'month', today: Date, offset: number): Date[] {
  const y = today.getFullYear();
  if (kind === 'week') {
    const monday = today.getDate() - ((today.getDay() + 6) % 7) + 7 * offset;
    return Array.from({ length: 7 }, (_, i) => new Date(y, today.getMonth(), monday + i));
  }
  const m = today.getMonth() + offset;
  const count = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => new Date(y, m, i + 1));
}
