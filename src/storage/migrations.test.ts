import { describe, expect, it } from 'vitest';
import { migrate, normalizeSettings } from './migrations';
import { DEFAULT_SETTINGS } from './types';

const empty = { settings: DEFAULT_SETTINGS, intakes: [], drinks: [] };

describe('migrate', () => {
  it('defaults the tour to unseen and preserves only boolean completion', () => {
    expect(normalizeSettings({}).tourDone).toBe(false);
    expect(normalizeSettings({ tourDone: true }).tourDone).toBe(true);
    expect(normalizeSettings({ tourDone: 'true' }).tourDone).toBe(false);
    expect(normalizeSettings({}, { ...DEFAULT_SETTINGS, tourDone: true }).tourDone).toBe(true);
  });

  it.each([null, undefined, {}, [], 'x', 3])('returns defaults for %j', (raw) => {
    expect(migrate(raw)).toEqual(empty);
  });

  it('ignores an old shape (prototype export)', () => {
    expect(migrate({ entries: [{ drink: 'esp', mg: 60, at: 8 }], hl: 7, favs: ['col'] })).toEqual(empty);
  });

  it('keeps readable intakes and drops the broken ones', () => {
    const good = { id: 'a', drinkId: 'esp', name: 'Espresso', mg: 60, takenAt: 0 };
    expect(migrate({ intakes: [good, null, { mg: NaN, takenAt: 0 }, { mg: 1 }] }).intakes).toEqual([good]);
  });

  it.each([
    [['esp', 'dbl']],
    [['esp', 'dbl', 'noi', 'col']],
    [['esp', 'esp', 'noi']],
    [['esp', 'dbl', 'americano']],
    [['esp', 'dbl', 3]],
    ['esp'],
  ])('rejects shortcuts %j', (shortcuts) => {
    expect(normalizeSettings({ shortcuts }).shortcuts).toEqual(DEFAULT_SETTINGS.shortcuts);
  });

  it.each(['00:00', '11:30', '12:00', '23:30'])('accepts bedtime %s', (bedtime) => {
    expect(normalizeSettings({ bedtime }).bedtime).toBe(bedtime);
  });

  it.each(['24:00', '9:00', '23:15', '', 23])('rejects bedtime %j', (bedtime) => {
    expect(normalizeSettings({ bedtime }).bedtime).toBe('23:00');
  });

  it('does not hand out the default shortcuts array itself', () => {
    expect(normalizeSettings(null).shortcuts).not.toBe(DEFAULT_SETTINGS.shortcuts);
  });
});

describe('custom drinks', () => {
  const mine = { id: 'm1', name: 'Mon café', mg: 80 };
  const canned = { id: 'm2', name: 'Canette', mg: 106, mgPer100: 32, volumeMl: 330 };

  it('keeps readable drinks and drops the broken ones, doubles and catalogue ids', () => {
    const raw = [mine, canned, null, { ...mine, id: '' }, { ...mine, id: 'x', mg: NaN }, { ...mine, mg: 5 }, { ...mine, id: 'esp' }, { ...mine, id: 'perso' }];
    expect(migrate({ drinks: raw }).drinks).toEqual([mine, canned]);
    expect(migrate({ drinks: 'x' }).drinks).toEqual([]);
  });

  it('clamps the dose, cleans the name and drops an unusable volume', () => {
    const [d] = migrate({ drinks: [{ id: 'a', name: ` ${'x'.repeat(50)}`, mg: 900.4, mgPer100: 32, volumeMl: 0, extra: 1 }] }).drinks;
    expect(d).toEqual({ id: 'a', name: 'x'.repeat(40), mg: 500 });
    expect(migrate({ drinks: [{ id: 'a', name: 3, mg: -4 }] }).drinks).toEqual([{ id: 'a', name: '', mg: 0 }]);
  });

  it('accepts a custom shortcut only while its drink exists', () => {
    const settings = { shortcuts: ['m1', 'dbl', 'noi'] };
    expect(migrate({ settings, drinks: [mine] }).settings.shortcuts).toEqual(['m1', 'dbl', 'noi']);
    expect(migrate({ settings, drinks: [] }).settings.shortcuts).toEqual(DEFAULT_SETTINGS.shortcuts);
  });
});
