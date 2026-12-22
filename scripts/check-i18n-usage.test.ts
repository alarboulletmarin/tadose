import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import fr from '../src/i18n/fr.json';
import { BEVERAGES } from '../src/data/beverages';
import { backLabelKey, HEIGHTS, titleKey, type SheetId } from '../src/sheets/sheetStack';

const catalogs = [fr, en];
const prefixes = new Set(Object.keys(fr).map((key) => key.split('.')[0]));
function sourceKeys(source: string): string[] {
  const keys = new Set<string>();
  const file = ts.createSourceFile('usage.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node)) {
      const directCall = ts.isCallExpression(node.parent) && node.parent.arguments[0] === node &&
        ((ts.isIdentifier(node.parent.expression) && node.parent.expression.text === 't') ||
          (ts.isPropertyAccessExpression(node.parent.expression) && node.parent.expression.name.text === 't'));
      if (directCall || (/^[a-z]+\.[\w.]+$/.test(node.text) && prefixes.has(node.text.split('.')[0]))) keys.add(node.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...keys];
}
function missing(keys: string[], catalog: Record<string, string>) {
  return keys.filter((key) => !catalog[key]?.trim());
}
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? sources(path) : /\.tsx?$/.test(path) && !path.endsWith('.test.ts') ? [path] : [];
  });
}

const dynamicKeys = [
  ...BEVERAGES.map(({ id }) => `drink.${id}`), 'drink.perso',
  ...[1, 2, 3, 4, 5].flatMap((step) => [`tour.${step}.title`, `tour.${step}.text`]),
  ...[3, 5, 7].map((h) => `settings.hl${h}`),
  ...['auto', 'light', 'dark'].map((theme) => `settings.theme.${theme}`),
  ...['auto', 'fr', 'en'].map((lang) => `settings.lang.${lang}`),
  ...['coffee', 'tea', 'energy', 'custom'].map((category) => `add.cat.${category}`),
  ...['portion', 'per100'].flatMap((mode) => ['mode', 'bounds', 'outOfBounds'].map((k) => `drinkForm.${k}.${mode}`)),
  ...['added', 'changed', 'fixed', 'first'].map((id) => `news.${id}`),
  ...(['settings', 'journal', 'stats', 'learn', 'legal', 'add'] as SheetId[]).map(backLabelKey),
  ...(Object.keys(HEIGHTS) as SheetId[]).flatMap((id) => [titleKey(id)].filter((key): key is string => key !== null)),
];

describe('interface catalog usage', () => {
  it('finds a key missing from both catalogs, including keys held in tables', () => {
    expect(sourceKeys("t('new.message'); const rows = ['read.missing']; <Trans i18nKey=\"toast.absent\" />"))
      .toEqual(['new.message', 'read.missing', 'toast.absent']);
    for (const catalog of catalogs) expect(missing(['read.missing'], catalog)).toEqual(['read.missing']);
  });

  it('covers literal calls, message tables and Trans keys in both languages', () => {
    for (const path of sources('src')) {
      const keys = sourceKeys(readFileSync(path, 'utf8'));
      for (const catalog of catalogs) expect(missing(keys, catalog), path).toEqual([]);
    }
  });

  it('uses complete ICU messages in the affected consumers', () => {
    for (const [path, key] of [
      ['src/sheets/LearnSheet.tsx', 'learn.preview'],
      ['src/screen/Dock.tsx', 'dock.quantity'],
      ['src/i18n/format.ts', 'bed.lessThanOne'],
      ['src/sheets/LegalSheet.tsx', 'legal.fontCredit'],
    ]) expect(sourceKeys(readFileSync(path!, 'utf8')), path).toContain(key);
  });

  it('covers dynamic drinks, tour, sheets, settings and news keys', () => {
    for (const catalog of catalogs) expect(missing(dynamicKeys, catalog)).toEqual([]);
    // Les noms courts sont facultatifs : leur appel utilise le nom complet comme repli.
    for (const { id } of BEVERAGES) {
      const key = `drink.${id}Short`;
      expect(key in fr).toBe(key in en);
    }
    expect(missing(dynamicKeys, { ...fr, 'tour.3.text': '', 'drink.esp': '' }))
      .toEqual(['drink.esp', 'tour.3.text']);
  });
});

// « oral dose. » est un terme scientifique, pas le nom de l’app.
function brandErrors(text: string): string[] {
  return text.match(/\bTa[Dd]ose\b|\btadose\.(?=\s|$|<)/g) ?? [];
}

describe('editorial brand spelling', () => {
  it('rejects a capital or final full stop, while allowing file names and identifiers', () => {
    expect(brandErrors('Tadose is ready. Support tadose. TaDose.')).toEqual(['Tadose', 'tadose.', 'TaDose']);
    expect(brandErrors('tadose.json tadose 1.0 tadose an oral dose. Dose and dose.')).toEqual([]);
  });

  it('keeps catalog copy and displayed changelogs lowercase without a final full stop', () => {
    for (const catalog of catalogs) {
      for (const [key, message] of Object.entries(catalog)) expect(brandErrors(message), key).toEqual([]);
      expect(catalog['app.name']).toBe('tadose');
    }
    for (const path of ['src/data/changelog.json', 'src/data/changelog.en.json']) {
      const releases = JSON.parse(readFileSync(path, 'utf8')) as unknown;
      const visit = (value: unknown) => {
        if (typeof value === 'string') expect(brandErrors(value), path).toEqual([]);
        else if (value && typeof value === 'object') Object.values(value).forEach(visit);
      };
      visit(releases);
    }
    const launch = readFileSync('src/screen/Launch.tsx', 'utf8');
    expect(launch).toContain("t('app.name')");
    expect(brandErrors(launch)).toEqual([]);
  });
});
