// Modèle de données de SPEC §4.
import type { CustomDrink } from '../data/customDrinks';
import type { Intake } from '../engine/types';

export type { CustomDrink, Intake };

export type Settings = {
  tourDone: boolean;
  halfLifeH: 3 | 5 | 7;
  bedtime: string; // 'HH:MM', par pas de 30 min
  theme: 'auto' | 'light' | 'dark';
  lang: 'auto' | 'fr' | 'en';
  shortcuts: [string, string, string]; // id du catalogue ou d'une boisson perso, sans doublon
};

export type ExportFile = {
  app: 'tadose';
  format: 2; // 1 : sans boissons perso
  exportedAt: string; // ISO 8601
  settings: Settings;
  intakes: Intake[];
  drinks: CustomDrink[];
};

export const DEFAULT_SETTINGS: Settings = {
  tourDone: false,
  halfLifeH: 5,
  bedtime: '23:00',
  theme: 'auto',
  lang: 'auto',
  shortcuts: ['esp', 'dbl', 'noi'],
};
