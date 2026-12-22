import { get, set } from 'idb-keyval';
import { migrate } from './migrations';
import type { CustomDrink, Intake, Settings } from './types';

export const INTAKES_KEY = 'dose:v1:intakes';
export const SETTINGS_KEY = 'dose:v1:settings';
export const DRINKS_KEY = 'dose:v1:drinks';

export type State = { settings: Settings; intakes: Intake[]; drinks: CustomDrink[]; persistent: boolean };

/** Ne jette jamais : sans IndexedDB, l'app tourne en mémoire (persistent: false). */
export async function loadState(): Promise<State> {
  try {
    const [settings, intakes, drinks] = await Promise.all([get(SETTINGS_KEY), get(INTAKES_KEY), get(DRINKS_KEY)]);
    return { ...migrate({ settings, intakes, drinks }), persistent: true };
  } catch {
    return { ...migrate(null), persistent: false };
  }
}

async function save(key: string, value: unknown): Promise<boolean> {
  try {
    await set(key, value);
    return true;
  } catch {
    return false;
  }
}

let asked = false;

/** Demande au navigateur de ne pas effacer les données. Une fois par session ; un refus ne change rien. */
async function keepStorage(): Promise<void> {
  if (asked) return;
  asked = true;
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // API absente (http, vieux navigateur)
  }
}

export async function saveIntakes(intakes: Intake[]): Promise<boolean> {
  const ok = await save(INTAKES_KEY, intakes);
  // après une première prise, pas au chargement : Firefox pose la question à l'écran
  if (ok && intakes.length) void keepStorage();
  return ok;
}
export const saveDrinks = (drinks: CustomDrink[]): Promise<boolean> => save(DRINKS_KEY, drinks);
export const saveSettings = (settings: Settings): Promise<boolean> => save(SETTINGS_KEY, settings);
