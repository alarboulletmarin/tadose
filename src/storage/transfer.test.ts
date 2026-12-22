import { describe, expect, it } from 'vitest';
import { buildExport, exportFileName, mergeDrinks, mergeIntakes, parseImport } from './transfer';
import type { CustomDrink, Intake, Settings } from './types';

const intake = (i: number): Intake => ({
  id: `id-${i}`,
  drinkId: 'esp',
  name: 'Espresso',
  mg: 60,
  takenAt: 1_790_000_000_000 + i * 60_000,
});
const current: Settings = { tourDone: true, halfLifeH: 7, bedtime: '00:30', theme: 'dark', lang: 'en', shortcuts: ['col', 'mat', 'fil'] };
const file = (over: object = {}) =>
  JSON.stringify({ app: 'dose', format: 1, settings: current, intakes: [intake(1)], ...over });
const one = (over: object) => parseImport(file({ intakes: [{ ...intake(1), ...over }] }));
const first = (over: object) => {
  const r = one(over);
  if (!r.ok) throw new Error('rejected');
  return r.intakes[0]!;
};

describe('export', () => {
  it.each([0, 1, 1000])('round-trips %i intakes', (n) => {
    const intakes = Array.from({ length: n }, (_, i) => intake(i));
    const out = buildExport(current, intakes, [], new Date('2026-12-08T10:00:00Z'));
    expect(out.exportedAt).toBe('2026-12-08T10:00:00.000Z');
    expect(parseImport(JSON.stringify(out))).toEqual({ ok: true, settings: current, intakes, drinks: [] });
  });

  it('marks the file tadose and still reads files exported as dose', () => {
    expect(buildExport(current, [], [], new Date()).app).toBe('tadose');
    expect(parseImport(file({ app: 'tadose' })).ok).toBe(true);
    expect(parseImport(file({ app: 'dose' })).ok).toBe(true);
    expect(parseImport(file({ app: 'autre' })).ok).toBe(false);
  });

  it('names the file after the local date', () => {
    expect(exportFileName(new Date(2026, 0, 5, 0, 0))).toBe('tadose-2026-01-05.json');
    expect(exportFileName(new Date(2026, 11, 31, 23, 59))).toBe('tadose-2026-12-31.json');
  });
});

describe('import', () => {
  it.each([
    ['empty file', ''],
    ['invalid JSON', '{'],
    ['null', 'null'],
    ['array', '[]'],
    ['wrong app', file({ app: 'other' })],
    ['unknown format', file({ format: 3 })],
    ['format 2 without drinks', file({ format: 2 })],
    ['format 2 with a broken drink', file({ format: 2, drinks: [{ id: 'm1', name: 'x' }] })],
    ['format as string', file({ format: '1' })],
    ['missing intakes', file({ intakes: undefined })],
    ['intakes not an array', file({ intakes: {} })],
    ['null intake', file({ intakes: [intake(1), null] })],
    // JSON n'a ni NaN ni Infinity : voici les formes qu'ils prennent dans un fichier
    ['NaN literal', file().replace('"mg":60', '"mg":NaN')],
    ['NaN written as null', file({ intakes: [{ ...intake(1), mg: NaN }] })],
    ['infinite mg', file().replace('"mg":60', '"mg":1e999')],
    ['missing mg', file({ intakes: [{ ...intake(1), mg: undefined }] })],
    ['takenAt as string', file({ intakes: [{ ...intake(1), takenAt: '2026-12-08' }] })],
    ['takenAt out of Date range', file({ intakes: [{ ...intake(1), takenAt: 1e300 }] })],
  ])('rejects %s', (_, text) => {
    expect(parseImport(text)).toEqual({ ok: false });
  });

  it('clamps mg to 0..1000', () => {
    expect(first({ mg: -5 }).mg).toBe(0);
    expect(first({ mg: 0 }).mg).toBe(0);
    expect(first({ mg: 1000 }).mg).toBe(1000);
    expect(first({ mg: 5000 }).mg).toBe(1000);
  });

  it('truncates names to 40 characters without splitting an emoji', () => {
    const name = 'é'.repeat(39) + '\u{1F375}x'; // 41 caractères
    expect(first({ name }).name).toBe('é'.repeat(39) + '\u{1F375}');
    expect(first({ name: 12 }).name).toBe('');
  });

  it('keeps unknown drinks, and fills a missing id or drinkId', () => {
    expect(first({ drinkId: 'americano' }).drinkId).toBe('americano');
    expect(first({ drinkId: undefined }).drinkId).toBe('perso');
    expect(first({ id: undefined }).id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('gives duplicated ids a new one', () => {
    const r = parseImport(file({ intakes: [intake(1), intake(1)] }));
    expect(r.ok && new Set(r.intakes.map((i) => i.id)).size).toBe(2);
  });

  it('keeps the current value of each invalid or missing setting', () => {
    const settings = { halfLifeH: 4, bedtime: '22:15', theme: 'light', shortcuts: ['esp', 'esp', 'noi'], extra: 1 };
    const r = parseImport(file({ settings }), current);
    expect(r.ok && r.settings).toEqual({ ...current, theme: 'light' });
    const none = parseImport(file({ settings: undefined }), current);
    expect(none.ok && none.settings).toEqual(current);
  });
});

describe('merge', () => {
  const base = Array.from({ length: 3 }, (_, i) => intake(i));
  const read = (intakes: object[]) => {
    const r = parseImport(file({ intakes }));
    if (!r.ok) throw new Error('rejected');
    return r.intakes;
  };

  it('adds everything to an empty device', () => {
    expect(mergeIntakes([], base)).toEqual({ intakes: base, added: base, skipped: 0 });
  });

  it('adds nothing when the device imports its own export', () => {
    const own = read(JSON.parse(JSON.stringify(buildExport(current, base, [], new Date()))).intakes);
    expect(mergeIntakes(base, own)).toEqual({ intakes: base, added: [], skipped: 3 });
  });

  it('adds the intakes of another device without duplicates', () => {
    const other = [intake(2), intake(7), intake(8)];
    const r = mergeIntakes(base, other);
    expect(r.intakes.map((i) => i.id)).toEqual(['id-0', 'id-1', 'id-2', 'id-7', 'id-8']);
    expect([r.added.length, r.skipped]).toEqual([2, 1]);
  });

  it('keeps the device intake when the same id holds another content', () => {
    const r = mergeIntakes(base, [{ ...intake(1), mg: 200, name: 'Autre' }]);
    expect(r).toEqual({ intakes: base, added: [], skipped: 1 });
  });

  it('does not double intakes without id imported twice, even identical ones', () => {
    const noId = [intake(1), intake(1), intake(2)].map((i) => ({ ...i, id: undefined }));
    const once = mergeIntakes(base.slice(0, 1), read(noId));
    expect([once.added.length, once.skipped]).toEqual([3, 0]);
    const twice = mergeIntakes(once.intakes, read(noId));
    expect(twice).toEqual({ intakes: once.intakes, added: [], skipped: 3 });
    // le fichier en a deux, l'appareil une seule : la seconde est ajoutée
    const partial = mergeIntakes([intake(1)], read(noId.slice(0, 2)));
    expect([partial.added.length, partial.skipped]).toEqual([1, 1]);
  });

  it('counts a device intake once, by id before content', () => {
    // même contenu que id-1, mais sans id : l'appareil n'en a qu'une, déjà appariée par son id
    const copy = { ...intake(1), id: undefined };
    const r = mergeIntakes([intake(1)], read([intake(1), copy]));
    expect([r.added.length, r.skipped]).toEqual([1, 1]);
  });

  it('merges 10 000 intakes into 10 000 quickly', () => {
    const mine = Array.from({ length: 10_000 }, (_, i) => intake(i));
    const theirs = Array.from({ length: 10_000 }, (_, i) => intake(i + 5_000));
    const start = performance.now();
    const r = mergeIntakes(mine, theirs);
    expect(performance.now() - start).toBeLessThan(500);
    expect([r.intakes.length, r.added.length, r.skipped]).toEqual([15_000, 5_000, 5_000]);
  });
});

describe('custom drinks', () => {
  const mine: CustomDrink = { id: 'm1', name: 'Mon café', mg: 80 };
  const canned: CustomDrink = { id: 'm2', name: 'Canette', mg: 106, mgPer100: 32, volumeMl: 330 };

  it('round-trips drinks, and a shortcut on one of them', () => {
    const settings: Settings = { ...current, shortcuts: ['m1', 'mat', 'fil'] };
    const out = buildExport(settings, [], [mine, canned], new Date());
    expect(out.format).toBe(2);
    expect(parseImport(JSON.stringify(out))).toEqual({ ok: true, settings, intakes: [], drinks: [mine, canned] });
  });

  it('reads a format 1 file, which holds no drinks', () => {
    const r = parseImport(file());
    expect(r.ok && [r.intakes.length, r.drinks]).toEqual([1, []]);
  });

  it('merges by id, the device wins', () => {
    expect(mergeDrinks([mine], [{ ...mine, mg: 5 }, canned])).toEqual([canned]);
    expect(mergeDrinks([], [mine])).toEqual([mine]);
    expect(mergeDrinks([mine], [])).toEqual([]);
  });
});
