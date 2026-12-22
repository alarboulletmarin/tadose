// Catalogue de SCIENCE §7, avec les ids courts des pictogrammes. Aucune marque.
// americano est retiré de la v1 : il n'a pas de pictogramme.

import type { CustomDrink } from './customDrinks';

export type Category = 'coffee' | 'tea' | 'energy';
export type Status = 'sourced' | 'rounded';

export type DrinkId =
  | 'esp' | 'dbl' | 'fil' | 'cap' | 'lun' | 'ris' | 'lat' | 'dec'
  | 'noi' | 'ver' | 'mat' | 'mte'
  | 'ene' | 'enl' | 'col';

export type Beverage = {
  id: DrinkId;
  category: Category;
  volumeMl: number;
  mg: number;
  status: Status;
  /** Au moins une ; la principale en premier. */
  sources: string[];
};

const drink = (
  id: DrinkId,
  category: Category,
  volumeMl: number,
  mg: number,
  status: Status,
  sources: string[],
): Beverage => ({ id, category, volumeMl, mg, status, sources });

/** Dans l'ordre d'affichage du prototype. Valeur médiane d'une portion type européenne (SCIENCE §7). */
export const BEVERAGES: readonly Beverage[] = [
  drink('esp', 'coffee', 30, 65, 'rounded', ['usda-fdc', 'desbrow-2019', 'gloess-2013', 'crozier-2012', 'ludwig-2014', 'desbrow-2007']),
  drink('dbl', 'coffee', 60, 130, 'rounded', ['usda-fdc', 'desbrow-2019', 'efsa-topic']),
  drink('fil', 'coffee', 200, 90, 'sourced', ['efsa-topic', 'usda-fdc', 'mext-2023']),
  drink('cap', 'coffee', 150, 65, 'rounded', ['crozier-2012', 'usda-fdc', 'desbrow-2019']),
  drink('lun', 'coffee', 110, 65, 'rounded', ['desbrow-2019', 'gloess-2013']),
  drink('ris', 'coffee', 25, 50, 'rounded', ['desbrow-2019', 'usda-fdc']),
  drink('lat', 'coffee', 250, 65, 'rounded', ['crozier-2012', 'usda-fdc']),
  drink('dec', 'coffee', 200, 2, 'rounded', ['usda-fdc', 'mccusker-2006-decaf']),
  drink('noi', 'tea', 220, 50, 'sourced', ['efsa-topic', 'usda-fdc', 'chin-2008']),
  drink('ver', 'tea', 220, 30, 'rounded', ['usda-fdc', 'mext-2023', 'chin-2008']),
  drink('mat', 'tea', 200, 60, 'rounded', ['mext-2023', 'kochman-2020', 'jakubczyk-2024']),
  drink('mte', 'tea', 200, 35, 'rounded', ['fragale-2026']),
  drink('ene', 'energy', 250, 80, 'sourced', ['efsa-topic', 'keaver-2017', 'dtu-2026']),
  drink('enl', 'energy', 500, 160, 'rounded', ['keaver-2017', 'dtu-2026']),
  drink('col', 'energy', 330, 35, 'rounded', ['usda-fdc', 'chou-bell-2007', 'mccusker-2006-soda', 'efsa-topic']),
];

export function getBeverage(id: string): Beverage | undefined {
  return BEVERAGES.find((b) => b.id === id);
}

/** Une boisson du catalogue ou une boisson perso. */
export function findDrink(id: string, custom: readonly CustomDrink[]): Beverage | CustomDrink | undefined {
  return getBeverage(id) ?? custom.find((d) => d.id === id);
}

/** Les boissons d'une catégorie ; « custom » : celles de la personne. */
export function drinksOf(category: Category | 'custom', custom: readonly CustomDrink[]): readonly (Beverage | CustomDrink)[] {
  return category === 'custom' ? custom : BEVERAGES.filter((b) => b.category === category);
}

type Translate = { (key: string): string; (key: string, options: { defaultValue: string }): string };

/** Un id inconnu (fichier importé) ou une boisson perso sans nom s'affiche comme « Boisson ». */
export function drinkName(id: string, custom: readonly CustomDrink[], t: (key: string) => string): string {
  const known = getBeverage(id);
  return (!known && custom.find((d) => d.id === id)?.name) || t(`drink.${known?.id ?? 'perso'}`);
}

/** Nom court du catalogue s'il existe. Un nom saisi ne passe jamais par t() : ICU lirait ses accolades. */
export function drinkShortName(id: string, custom: readonly CustomDrink[], t: Translate): string {
  const name = drinkName(id, custom, t);
  return getBeverage(id) ? t(`drink.${id}Short`, { defaultValue: name }) : name;
}
