import type { ComponentType } from 'react';
import type { SheetId } from './sheetStack';
import { AddSheet } from './AddSheet';
import { EditSheet } from './EditSheet';
import { JournalSheet } from './JournalSheet';
import { StatsSheet } from './StatsSheet';
import { BedSheet } from './BedSheet';
import { LearnSheet } from './LearnSheet';
import { SettingsSheet } from './SettingsSheet';
import { FavSheet } from './FavSheet';
import { SourcesSheet } from './SourcesSheet';
import { LegalSheet } from './LegalSheet';
import { NewsSheet } from './NewsSheet';
import { DrinkSheet } from './DrinkSheet';

// Un fichier par feuille ; chaque composant lit l'état avec useDose() (sheetArg pour son paramètre).
export const SHEET_CONTENT: Record<SheetId, ComponentType> = {
  add: AddSheet,
  edit: EditSheet,
  journal: JournalSheet,
  stats: StatsSheet,
  bed: BedSheet,
  learn: LearnSheet,
  settings: SettingsSheet,
  fav: FavSheet,
  sources: SourcesSheet,
  legal: LegalSheet,
  news: NewsSheet,
  drink: DrinkSheet,
};
