// Calculs des feuilles de contenu. Purs : ni DOM ni React.
import { amountAt } from '../../engine/model';
import type { Dose, Params, Trend } from '../../engine/types';
import { DEFAULT_SETTINGS, type Settings } from '../../storage/types';

const MINUTE = 60_000;
const QUARTER = 15 * MINUTE;
export const BED_THRESHOLD_MG = 100;
export const GAUGE_MAX_MG = 150;
const ESPRESSO_MG = 60;

/** Pas de ±30 min, en boucle sur 24 h. */
export function shiftBedtime(bedtime: string, minutes: number): string {
  const [h, m] = bedtime.split(':').map(Number) as [number, number];
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(total / 60))}:${two(total % 60)}`;
}

/** Équivalent parlant du résiduel au coucher. */
export function equivalent(mg: number): { key: string; n?: number } {
  if (mg < 5) return { key: 'bed.equiv.none' };
  const eq = mg / ESPRESSO_MG;
  if (eq < 0.35) return { key: 'bed.equiv.quarter' };
  if (eq < 0.65) return { key: 'bed.equiv.half' };
  if (eq < 0.85) return { key: 'bed.equiv.threeQuarters' };
  if (eq < 1.25) return { key: 'bed.equiv.one' };
  return { key: 'bed.equiv.many', n: Math.round(eq * 2) / 2 };
}

export type Latest = { kind: 'before'; at: number } | { kind: 'anytime' } | { kind: 'tooLate' };

/** Dernière heure pour boire `mg` en restant sous 100 mg pendant les 3 premières heures de la nuit. */
export function latestFor(intakes: readonly Dose[], mg: number, now: number, bedAt: number, params: Params): Latest {
  const fits = (takenAt: number) => {
    const all = [...intakes, { mg, takenAt }];
    for (let k = 0; k <= 12; k++) if (amountAt(all, bedAt + k * QUARTER, params) > BED_THRESHOLD_MG) return false;
    return true;
  };
  if (!fits(now)) return { kind: 'tooLate' };
  if (fits(bedAt)) return { kind: 'anytime' };
  let lo = now;
  let hi = bedAt;
  while (hi - lo > MINUTE) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  const at = Math.floor(lo / QUARTER) * QUARTER;
  // arrondi au quart d'heure passé : il est déjà trop tard pour le promettre
  return at > now ? { kind: 'before', at } : { kind: 'tooLate' };
}

export type Phase = 'rising' | 'peak' | 'falling' | 'rest';

export function phaseOf(trend: Trend, intakes: readonly Dose[], now: number): Phase {
  if (trend !== 'stable') return trend;
  // la pente est aussi quasi nulle en fin de courbe : ce n'est un pic que près d'une prise
  return intakes.some((i) => i.takenAt <= now && now - i.takenAt < 120 * MINUTE) ? 'peak' : 'falling';
}

/** Une boisson déjà placée échange sa place avec l'emplacement choisi. */
export function swapShortcut(shortcuts: Settings['shortcuts'], slot: number, id: string): Settings['shortcuts'] {
  const next: Settings['shortcuts'] = [...shortcuts];
  const other = next.indexOf(id);
  if (other >= 0) next[other] = next[slot]!;
  next[slot] = id;
  return next;
}

/** Sa boisson disparaît : l'emplacement reprend la première boisson par défaut encore libre. */
export function freeShortcut(shortcuts: Settings['shortcuts'], id: string): Settings['shortcuts'] {
  const free = DEFAULT_SETTINGS.shortcuts.find((d) => !shortcuts.includes(d))!;
  return shortcuts.map((s) => (s === id ? free : s)) as Settings['shortcuts'];
}

/** Annuler : `before` revient dans les emplacements restés tels que la suppression les a laissés (`after`). */
export function restoreShortcuts(now: Settings['shortcuts'], before: Settings['shortcuts'], after: Settings['shortcuts']): Settings['shortcuts'] {
  return now.map((s, i) => (s === after[i] && !now.includes(before[i]!) ? before[i]! : s)) as Settings['shortcuts'];
}

export const EFSA_INTAKE_MG = 200;
export const EFSA_DAY_MG = 400;

/** Mentions neutres au-delà d'un repère EFSA (SPEC §9) : des seuils, jamais une alerte. */
export function efsaNoticeKeys(intakeMg: number, dayMg: number): ('efsa.beyondIntake' | 'efsa.beyondDay')[] {
  return [...(intakeMg > EFSA_INTAKE_MG ? (['efsa.beyondIntake'] as const) : []), ...(dayMg > EFSA_DAY_MG ? (['efsa.beyondDay'] as const) : [])];
}
