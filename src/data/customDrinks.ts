// Boissons créées par la personne (SCIENCE §7). Pur : ni DOM ni React.

export type CustomDrink = {
  id: string; // uuid
  name: string;
  /** Dose d'une portion, en mg entiers. */
  mg: number;
  /** Saisie au volume seulement, pour la retrouver dans la feuille. */
  mgPer100?: number;
  volumeMl?: number;
};

export type DrinkForm = { mode: 'portion' | 'per100'; mg: string; mgPer100: string; volumeMl: string };

export const MAX_NAME = 40;
export const MAX_DRINK_MG = 500;
const MAX_VOLUME_ML = 2000;

/** 40 caractères au plus, comptés par points de code pour ne pas couper un emoji en deux. */
export const clipName = (name: string): string => Array.from(name).slice(0, MAX_NAME).join('');

export const cleanName = (name: string): string => clipName(name.trim()).trim();

/** Nombre positif saisi au clavier, avec une virgule ou un point ; null sinon. */
export function parseAmount(text: string): number | null {
  const s = text.replace(/\s/g, '').replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

export const isVolume = (ml: number | null): ml is number => ml !== null && ml >= 1 && ml <= MAX_VOLUME_ML;

/** Dose d'une portion en mg entiers ; null si la saisie manque ou sort des bornes de SCIENCE §7. */
export function portionMg(form: DrinkForm): number | null {
  let mg = parseAmount(form.mg);
  if (form.mode === 'per100') {
    const per100 = parseAmount(form.mgPer100);
    const ml = parseAmount(form.volumeMl);
    mg = per100 !== null && isVolume(ml) ? (per100 * ml) / 100 : null;
  }
  return mg !== null && mg <= MAX_DRINK_MG ? Math.round(mg) : null;
}
