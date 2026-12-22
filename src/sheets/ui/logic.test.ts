import { describe, expect, it } from 'vitest';
import { amountAt } from '../../engine/model';
import { efsaNoticeKeys, equivalent, freeShortcut, latestFor, phaseOf, restoreShortcuts, shiftBedtime, swapShortcut } from './logic';

const at = (h: number, m = 0) => new Date(2026, 11, 4, h, m).getTime();
const params = { halfLifeH: 5 } as const;

describe('shiftBedtime', () => {
  it('loops around the clock', () => {
    expect(shiftBedtime('23:30', 30)).toBe('00:00');
    expect(shiftBedtime('00:00', -30)).toBe('23:30');
    expect(shiftBedtime('11:30', 30)).toBe('12:00');
    expect(shiftBedtime('12:00', -30)).toBe('11:30');
  });
});

describe('equivalent', () => {
  it.each([
    [0, 'none'], [4.9, 'none'], [5, 'quarter'], [20.9, 'quarter'], [21, 'half'], [39, 'threeQuarters'],
    [51, 'one'], [74.9, 'one'], [75, 'many'], [1000, 'many'],
  ])('%s mg', (mg, key) => expect(equivalent(mg).key).toBe(`bed.equiv.${key}`));

  it('rounds to half espressos', () => {
    expect([75, 90, 100, 1000].map((mg) => equivalent(mg).n)).toEqual([1.5, 1.5, 1.5, 16.5]);
  });
});

describe('latestFor', () => {
  const bed = at(23);

  it('gives the last quarter hour that stays under 100 mg all night', () => {
    const r = latestFor([], 120, at(9), bed, params);
    expect(r.kind).toBe('before');
    if (r.kind !== 'before') return;
    expect(new Date(r.at).getMinutes() % 15).toBe(0);
    const night = (takenAt: number) => Math.max(...[0, 1, 2, 3].map((h) => amountAt([{ mg: 120, takenAt }], bed + h * 3_600_000, params)));
    expect(night(r.at)).toBeLessThanOrEqual(100);
    expect(night(r.at + 3_600_000)).toBeGreaterThan(100);
  });

  it('says anytime for a small drink and too late when already over', () => {
    expect(latestFor([], 60, at(9), bed, params).kind).toBe('anytime');
    expect(latestFor([{ mg: 600, takenAt: at(18) }], 60, at(19), bed, params).kind).toBe('tooLate');
  });
});

describe('phaseOf', () => {
  it('calls a flat slope a peak only near an intake', () => {
    expect(phaseOf('stable', [{ mg: 60, takenAt: at(9) }], at(9, 50))).toBe('peak');
    expect(phaseOf('stable', [{ mg: 60, takenAt: at(9) }], at(20))).toBe('falling');
    expect(phaseOf('rest', [], at(9))).toBe('rest');
  });
});

describe('freeShortcut', () => {
  it('gives the slot to the first default drink not already placed', () => {
    expect(freeShortcut(['m1', 'dbl', 'noi'], 'm1')).toEqual(['esp', 'dbl', 'noi']);
    expect(freeShortcut(['esp', 'm1', 'dbl'], 'm1')).toEqual(['esp', 'noi', 'dbl']);
    expect(freeShortcut(['col', 'mat', 'm1'], 'm1')).toEqual(['col', 'mat', 'esp']);
    expect(freeShortcut(['esp', 'dbl', 'noi'], 'm1')).toEqual(['esp', 'dbl', 'noi']);
  });

  it('empties three custom slots one after the other without a double', () => {
    expect(['m1', 'm2', 'm3'].reduce(freeShortcut, ['m1', 'm2', 'm3'])).toEqual(['esp', 'dbl', 'noi']);
  });

  it('undoes only the slots left untouched since', () => {
    expect(restoreShortcuts(['esp', 'dbl', 'noi'], ['m1', 'dbl', 'noi'], ['esp', 'dbl', 'noi'])).toEqual(['m1', 'dbl', 'noi']);
    expect(restoreShortcuts(['col', 'dbl', 'noi'], ['m1', 'dbl', 'noi'], ['esp', 'dbl', 'noi'])).toEqual(['col', 'dbl', 'noi']);
  });
});

describe('swapShortcut', () => {
  it('swaps a drink already placed, replaces otherwise, and is a no-op on itself', () => {
    expect(swapShortcut(['esp', 'dbl', 'noi'], 0, 'noi')).toEqual(['noi', 'dbl', 'esp']);
    expect(swapShortcut(['esp', 'dbl', 'noi'], 1, 'col')).toEqual(['esp', 'col', 'noi']);
    expect(swapShortcut(['esp', 'dbl', 'noi'], 2, 'noi')).toEqual(['esp', 'dbl', 'noi']);
  });
});

describe('efsaNoticeKeys', () => {
  it.each([
    [0, 0, []],
    [200, 400, []],
    [201, 400, ['efsa.beyondIntake']],
    [60, 401, ['efsa.beyondDay']],
    [500, 1000, ['efsa.beyondIntake', 'efsa.beyondDay']],
  ] as const)('%i mg, %i mg du jour', (intake, day, keys) => expect(efsaNoticeKeys(intake, day)).toEqual(keys));
});
