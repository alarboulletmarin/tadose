import { describe, expect, it } from 'vitest';
import { cleanName, parseAmount, portionMg, type DrinkForm } from './customDrinks';

const portion = (mg: string): DrinkForm => ({ mode: 'portion', mg, mgPer100: '', volumeMl: '' });
const per100 = (mgPer100: string, volumeMl: string): DrinkForm => ({ mode: 'per100', mg: '', mgPer100, volumeMl });

describe('parseAmount', () => {
  it.each([
    ['0', 0], ['80', 80], ['31,5', 31.5], ['31.5', 31.5], [' 80 ', 80], ['1 000', 1000], ['12,', 12], [',5', 0.5], ['007', 7],
  ])('reads %j', (text, n) => expect(parseAmount(text)).toBe(n));

  it.each(['', ' ', ',', '.', '-5', '+5', '1e3', '0x10', '1,2,3', 'abc', '80 mg', 'Infinity', 'NaN', '٣'])('refuses %j', (text) =>
    expect(parseAmount(text)).toBeNull());
});

describe('portionMg', () => {
  it.each([
    ['0', 0], ['1', 1], ['499', 499], ['500', 500], ['80,4', 80], ['80,5', 81],
  ])('per portion: %s mg', (mg, out) => expect(portionMg(portion(mg))).toBe(out));

  it.each(['', '-1', '500,1', '501', '100000'])('per portion out of bounds: %j', (mg) => expect(portionMg(portion(mg))).toBeNull());

  it.each([
    ['32', '250', 80], ['32', '330', 106], ['32', '500', 160], ['31,5', '250', 79],
    ['0', '2000', 0], ['25', '2000', 500], ['500', '1', 5], ['50000', '1', 500],
  ])('%s mg/100 ml × %s ml = %i mg', (mg, ml, out) => expect(portionMg(per100(mg, ml))).toBe(out));

  it.each([
    ['32', ''], ['', '250'], ['32', '0'], ['32', '0,9'], ['0', '2001'], ['32', '-250'],
    ['25,1', '2000'], // 502 mg
  ])('refuses %j mg/100 ml × %j ml', (mg, ml) => expect(portionMg(per100(mg, ml))).toBeNull());
});

describe('cleanName', () => {
  it('trims, and keeps 40 characters without splitting an emoji', () => {
    expect(cleanName('  Mon café  ')).toBe('Mon café');
    expect(cleanName(' \n ')).toBe('');
    expect(cleanName('é'.repeat(39) + '\u{1F375}x')).toBe('é'.repeat(39) + '\u{1F375}');
  });
});
