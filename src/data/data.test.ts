import { describe, expect, it } from 'vitest';
import pictograms from '../brand/pictograms.json';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { BEVERAGES, drinkName, drinksOf, drinkShortName, findDrink, getBeverage } from './beverages';
import { REFERENCES, getReference } from './references';

describe('beverages', () => {
  it('has 15 unique drinks, each with a pictogram and a name in both languages', () => {
    const ids = BEVERAGES.map((b) => b.id);
    expect(new Set(ids).size).toBe(15);
    for (const id of ids) {
      expect(pictograms.drinks).toHaveProperty(id);
      expect(fr).toHaveProperty([`drink.${id}`]);
      expect(en).toHaveProperty([`drink.${id}`]);
    }
  });

  it('groups them like the prototype', () => {
    const of = (c: string) => BEVERAGES.filter((b) => b.category === c).map((b) => b.id).join(' ');
    expect(of('coffee')).toBe('esp dbl fil cap lun ris lat dec');
    expect(of('tea')).toBe('noi ver mat mte');
    expect(of('energy')).toBe('ene enl col');
  });

  it('matches SCIENCE §7 amounts', () => {
    expect(BEVERAGES.map((b) => b.mg)).toEqual([65, 130, 90, 65, 65, 50, 65, 2, 50, 30, 60, 35, 80, 160, 35]);
  });

  it('has at least one existing source per drink, none left to verify', () => {
    for (const b of BEVERAGES) {
      expect(b.sources.length).toBeGreaterThanOrEqual(1);
      for (const id of b.sources) expect(getReference(id), `${b.id} → ${id}`).toBeDefined();
      expect(b.status).not.toBe('toVerify');
    }
  });

  it('names unknown ids as a generic drink', () => {
    const t = (key: string) => key;
    expect(getBeverage('americano')).toBeUndefined();
    expect(drinkName('esp', [], t)).toBe('drink.esp');
    expect(drinkName('americano', [], t)).toBe('drink.perso');
  });

  it('finds custom drinks beside the catalogue, and never translates their name', () => {
    const t = (key: string, o?: { defaultValue: string }) => o?.defaultValue ?? key;
    const custom = [{ id: 'm1', name: "l'{été}", mg: 80 }, { id: 'm2', name: '', mg: 0 }];
    expect(findDrink('m1', custom)?.mg).toBe(80);
    expect(findDrink('esp', custom)?.mg).toBe(65);
    expect(findDrink('gone', custom)).toBeUndefined();
    expect(drinkName('m1', custom, t)).toBe("l'{été}");
    expect(drinkShortName('m1', custom, t)).toBe("l'{été}");
    expect(drinkName('m2', custom, t)).toBe('drink.perso');
    expect(drinksOf('custom', custom)).toBe(custom);
    expect(drinksOf('tea', custom)).toHaveLength(4);
  });
});

describe('references', () => {
  it('lists the sources of SCIENCE §9 with https links', () => {
    expect(REFERENCES).toHaveLength(29);
    expect(new Set(REFERENCES.map((r) => r.id)).size).toBe(29);
    for (const r of REFERENCES) expect(r.url).toMatch(/^https:\/\//);
  });
});
