export type SheetId = 'add' | 'edit' | 'journal' | 'stats' | 'bed' | 'learn' | 'settings' | 'fav' | 'sources' | 'legal' | 'news' | 'drink';

export type SheetStack = readonly SheetId[];

export type SheetAction = { type: 'open' | 'push'; id: SheetId } | { type: 'back' | 'closeAll' };

/** Hauteurs fixes en px (DESIGN §5.3). */
export const HEIGHTS: Record<SheetId, number> = {
  add: 396,
  edit: 540,
  journal: 640,
  stats: 800,
  bed: 560,
  fav: 560,
  learn: 660,
  settings: 800,
  sources: 800,
  legal: 800,
  news: 640,
  drink: 500,
};

// 'open' et 'push' empilent tous deux : sur une pile vide, empiler revient à la remplacer.
export function sheetReducer(stack: SheetStack, action: SheetAction): SheetStack {
  switch (action.type) {
    case 'open':
    case 'push':
      return stack.at(-1) === action.id ? stack : [...stack, action.id];
    case 'back':
      return stack.length ? stack.slice(0, -1) : stack;
    case 'closeAll':
      return stack.length ? [] : stack;
  }
}

export function scrimFor(id: SheetId): 'light' | 'full' {
  return id === 'add' || id === 'edit' ? 'light' : 'full';
}

export function backLabelKey(prev: SheetId) {
  return `sheet.backShort.${prev}` as const;
}

/** null pour Modifier : son titre est le nom de la boisson. */
export function titleKey(id: SheetId): string | null {
  return id === 'edit' ? null : `sheet.title.${id}`;
}
