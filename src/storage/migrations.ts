// Tout ce qui vient de l'extérieur (IndexedDB, fichier importé) passe par ici.
import { findDrink, getBeverage } from '../data/beverages';
import { cleanName, clipName, isVolume, MAX_DRINK_MG } from '../data/customDrinks';
import { DEFAULT_SETTINGS, type CustomDrink, type Intake, type Settings } from './types';

const MAX_MG = 1000;
const MAX_EPOCH_MS = 8.64e15; // au-delà, Date est invalide

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function isShortcuts(v: unknown, drinks: readonly CustomDrink[]): v is Settings['shortcuts'] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    new Set(v).size === 3 &&
    v.every((id) => typeof id === 'string' && findDrink(id, drinks) !== undefined)
  );
}

/** Champ par champ : ce qui est absent ou invalide prend la valeur de `fallback`. */
export function normalizeSettings(raw: unknown, fallback: Settings = DEFAULT_SETTINGS, drinks: readonly CustomDrink[] = []): Settings {
  const r = isRecord(raw) ? raw : {};
  const bedtime = r.bedtime;
  return {
    tourDone: typeof r.tourDone === 'boolean' ? r.tourDone : fallback.tourDone,
    halfLifeH: oneOf(r.halfLifeH, [3, 5, 7] as const, fallback.halfLifeH),
    bedtime:
      typeof bedtime === 'string' && /^([01]\d|2[0-3]):(00|30)$/.test(bedtime) ? bedtime : fallback.bedtime,
    theme: oneOf(r.theme, ['auto', 'light', 'dark'] as const, fallback.theme),
    lang: oneOf(r.lang, ['auto', 'fr', 'en'] as const, fallback.lang),
    shortcuts: [...(isShortcuts(r.shortcuts, drinks) ? r.shortcuts : fallback.shortcuts)],
  };
}

/** null si mg ou takenAt n'est pas un nombre exploitable. */
export function normalizeIntake(raw: unknown): Intake | null {
  if (!isRecord(raw)) return null;
  const { id, drinkId, name, mg, takenAt } = raw;
  if (typeof mg !== 'number' || !Number.isFinite(mg)) return null;
  if (typeof takenAt !== 'number' || !(Math.abs(takenAt) <= MAX_EPOCH_MS)) return null;
  return {
    id: typeof id === 'string' && id ? id : crypto.randomUUID(),
    drinkId: typeof drinkId === 'string' && drinkId ? drinkId : 'perso',
    name: typeof name === 'string' ? clipName(name) : '',
    mg: Math.min(MAX_MG, Math.max(0, mg)),
    takenAt,
  };
}

/** Écarte les prises illisibles et redonne un id aux doublons. */
export function normalizeIntakes(raw: unknown): Intake[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((item) => {
    const intake = normalizeIntake(item);
    if (!intake) return [];
    if (seen.has(intake.id)) intake.id = crypto.randomUUID();
    seen.add(intake.id);
    return [intake];
  });
}

/** null sans id ni dose exploitables, ou si l'id est celui d'un pictogramme du catalogue. */
export function normalizeDrink(raw: unknown): CustomDrink | null {
  if (!isRecord(raw)) return null;
  const { id, name, mg, mgPer100, volumeMl } = raw;
  if (typeof id !== 'string' || !id || id === 'perso' || getBeverage(id)) return null;
  if (typeof mg !== 'number' || !Number.isFinite(mg)) return null;
  const drink: CustomDrink = {
    id,
    name: typeof name === 'string' ? cleanName(name) : '',
    mg: Math.round(Math.min(MAX_DRINK_MG, Math.max(0, mg))),
  };
  const byVolume = typeof mgPer100 === 'number' && Number.isFinite(mgPer100) && mgPer100 >= 0 && typeof volumeMl === 'number' && isVolume(volumeMl);
  return byVolume ? { ...drink, mgPer100, volumeMl } : drink;
}

/** Écarte les boissons illisibles et les id en double. */
export function normalizeDrinks(raw: unknown): CustomDrink[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, CustomDrink>();
  for (const item of raw) {
    const drink = normalizeDrink(item);
    if (drink && !byId.has(drink.id)) byId.set(drink.id, drink);
  }
  return [...byId.values()];
}

/** Normalise un état de version inconnue ou partiel. Les boissons d'abord : un raccourci perso n'est valide que si la sienne existe. */
export function migrate(raw: unknown): { settings: Settings; intakes: Intake[]; drinks: CustomDrink[] } {
  const r = isRecord(raw) ? raw : {};
  const drinks = normalizeDrinks(r.drinks);
  return { settings: normalizeSettings(r.settings, DEFAULT_SETTINGS, drinks), intakes: normalizeIntakes(r.intakes), drinks };
}
