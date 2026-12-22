import { get, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRINKS_KEY, INTAKES_KEY, SETTINGS_KEY, loadState, saveDrinks, saveIntakes, saveSettings } from './repository';
import { DEFAULT_SETTINGS } from './types';

vi.mock('idb-keyval', () => ({ get: vi.fn(), set: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

describe('repository', () => {
  it('starts persistent and empty on first launch', async () => {
    expect(await loadState()).toEqual({ settings: DEFAULT_SETTINGS, intakes: [], drinks: [], persistent: true });
  });

  it('reads the versioned keys', async () => {
    const intakes = [{ id: 'a', drinkId: 'esp', name: 'Espresso', mg: 60, takenAt: 1 }];
    const drinks = [{ id: 'm1', name: 'Mon café', mg: 80 }];
    const stored: Record<string, unknown> = { [INTAKES_KEY]: intakes, [DRINKS_KEY]: drinks, [SETTINGS_KEY]: { halfLifeH: 3, shortcuts: ['esp', 'm1', 'noi'] } };
    vi.mocked(get).mockImplementation(async (key) => stored[key as string]);
    expect(await loadState()).toEqual({
      settings: { ...DEFAULT_SETTINGS, halfLifeH: 3, shortcuts: ['esp', 'm1', 'noi'] },
      intakes,
      drinks,
      persistent: true,
    });
  });

  it.each([
    ['rejects', () => Promise.reject(new Error('denied'))],
    ['throws', () => { throw new ReferenceError('indexedDB is not defined'); }],
  ])('falls back to memory when IndexedDB %s', async (_, impl) => {
    vi.mocked(get).mockImplementation(impl);
    expect(await loadState()).toEqual({ settings: DEFAULT_SETTINGS, intakes: [], drinks: [], persistent: false });
  });

  it('saves under the versioned keys', async () => {
    expect(await saveIntakes([])).toBe(true);
    expect(await saveSettings(DEFAULT_SETTINGS)).toBe(true);
    expect(await saveDrinks([])).toBe(true);
    expect(set).toHaveBeenCalledWith(INTAKES_KEY, []);
    expect(set).toHaveBeenCalledWith(DRINKS_KEY, []);
    expect(set).toHaveBeenCalledWith(SETTINGS_KEY, DEFAULT_SETTINGS);
  });

  it('returns false instead of throwing when a write fails', async () => {
    vi.mocked(set).mockRejectedValue(new Error('quota'));
    expect(await saveIntakes([])).toBe(false);
    expect(await saveSettings(DEFAULT_SETTINGS)).toBe(false);
  });
});

describe('persistent storage', () => {
  const intakes = [{ id: 'a', drinkId: 'esp', name: 'Espresso', mg: 65, takenAt: 1 }];
  const setup = async (persisted: boolean, persist = vi.fn(async () => true)) => {
    vi.resetModules();
    vi.stubGlobal('navigator', { storage: { persisted: async () => persisted, persist } });
    return { persist, repo: await import('./repository') };
  };
  const settle = () => new Promise((r) => setTimeout(r));
  afterEach(() => vi.unstubAllGlobals());

  it('asks once, after the first saved intake', async () => {
    const { persist, repo } = await setup(false);
    await repo.saveIntakes([]);
    await settle();
    expect(persist).not.toHaveBeenCalled();
    await repo.saveIntakes(intakes);
    await repo.saveIntakes(intakes);
    await settle();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('does not ask when already granted', async () => {
    const { persist, repo } = await setup(true);
    await repo.saveIntakes(intakes);
    await settle();
    expect(persist).not.toHaveBeenCalled();
  });

  it('saves all the same when the request fails or the API is missing', async () => {
    const { repo } = await setup(false, vi.fn(() => Promise.reject(new Error('no'))));
    expect(await repo.saveIntakes(intakes)).toBe(true);
    vi.resetModules();
    vi.stubGlobal('navigator', {});
    expect(await (await import('./repository')).saveIntakes(intakes)).toBe(true);
    await settle();
  });
});
