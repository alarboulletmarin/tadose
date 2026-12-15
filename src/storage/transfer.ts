// Export et import (SPEC §9.2, §9.3). Pur : ni DOM ni stockage.
import { isRecord, normalizeIntakes, normalizeSettings } from './migrations';
import { DEFAULT_SETTINGS, type ExportFile, type Intake, type Settings } from './types';

export type ImportResult = { ok: true; settings: Settings; intakes: Intake[] } | { ok: false };

export function buildExport(settings: Settings, intakes: Intake[], now: Date): ExportFile {
  return { app: 'tadose', format: 1, exportedAt: now.toISOString(), settings, intakes };
}

/** Date locale, pas UTC. */
export function exportFileName(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `tadose-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

/** « dose » : fichiers exportés avant le renommage. Une seule prise illisible rejette tout le fichier : rien n'est modifié à moitié. */
export function parseImport(text: string, currentSettings: Settings = DEFAULT_SETTINGS): ImportResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (!isRecord(file) || !(file.app === 'tadose' || file.app === 'dose') || file.format !== 1 || !Array.isArray(file.intakes)) {
    return { ok: false };
  }
  const intakes = normalizeIntakes(file.intakes);
  if (intakes.length !== file.intakes.length) return { ok: false };
  return { ok: true, settings: normalizeSettings(file.settings, currentSettings), intakes };
}

export type MergeResult = { intakes: Intake[]; added: number; skipped: number };

/**
 * Ajoute les prises du fichier à celles de l'appareil (SPEC §9.3). Une prise est déjà là si son id existe
 * sur l'appareil (l'appareil gagne en cas de conflit), ou si une prise de l'appareil, non encore appariée,
 * a la même heure, la même boisson, le même nom et la même dose : une prise sans id reçoit un id neuf à
 * chaque lecture, son contenu est la seule façon de la reconnaître.
 */
export function mergeIntakes(current: Intake[], incoming: Intake[]): MergeResult {
  const key = (i: Intake) => JSON.stringify([i.takenAt, i.drinkId, i.name, i.mg]);
  const ids = new Set(current.map((i) => i.id));
  const matched = new Set(incoming.filter((i) => ids.has(i.id)).map((i) => i.id));
  // contenu des prises de l'appareil que leur id n'a pas déjà appariées, compté (deux espressos à 10:00 restent deux)
  const pool = new Map<string, number>();
  for (const i of current) if (!matched.has(i.id)) pool.set(key(i), (pool.get(key(i)) ?? 0) + 1);
  const added = incoming.filter((i) => {
    if (ids.has(i.id)) return false;
    const left = pool.get(key(i)) ?? 0;
    if (left === 0) return true;
    pool.set(key(i), left - 1);
    return false;
  });
  return { intakes: [...current, ...added], added: added.length, skipped: incoming.length - added.length };
}
