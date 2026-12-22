import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { backLabelKey, HEIGHTS, scrimFor, sheetReducer, titleKey, type SheetId } from './sheetStack';

const ids = Object.keys(HEIGHTS) as SheetId[];

describe('sheetReducer', () => {
  it('ouvre, empile, dépile, ferme', () => {
    const a = sheetReducer([], { type: 'open', id: 'settings' });
    expect(a).toEqual(['settings']);
    const b = sheetReducer(a, { type: 'open', id: 'legal' });
    const c = sheetReducer(b, { type: 'push', id: 'sources' });
    expect(c).toEqual(['settings', 'legal', 'sources']);
    expect(sheetReducer(c, { type: 'back' })).toEqual(['settings', 'legal']);
    expect(sheetReducer(c, { type: 'closeAll' })).toEqual([]);
    expect(sheetReducer(a, { type: 'back' })).toEqual([]);
  });

  it('garde la même pile quand rien ne change', () => {
    const empty: SheetId[] = [];
    expect(sheetReducer(empty, { type: 'back' })).toBe(empty);
    expect(sheetReducer(empty, { type: 'closeAll' })).toBe(empty);
    const one: SheetId[] = ['add'];
    expect(sheetReducer(one, { type: 'open', id: 'add' })).toBe(one);
  });
});

describe('tables', () => {
  it('hauteurs de DESIGN §5.3', () => {
    expect(HEIGHTS).toEqual({
      add: 396, edit: 540, journal: 640, stats: 800, bed: 560, fav: 560,
      learn: 660, settings: 800, sources: 800, legal: 800,
      news: 640, // SPEC §9.5
      drink: 500,
    });
  });

  it('voile léger pour Ajouter et Modifier seulement', () => {
    expect(ids.filter((id) => scrimFor(id) === 'light')).toEqual(['add', 'edit']);
  });

  it('les clés utilisées existent en fr et en', () => {
    // les seules feuilles depuis lesquelles on empile (SPEC §8.1)
    const parents: SheetId[] = ['settings', 'journal', 'stats', 'learn', 'legal', 'add'];
    const keys = [...parents.map(backLabelKey), ...ids.map(titleKey).filter((k) => k !== null), 'sheet.close', 'sheet.back'];
    for (const key of keys) {
      expect(fr).toHaveProperty([key]);
      expect(en).toHaveProperty([key]);
    }
    expect(titleKey('edit')).toBeNull();
  });
});
