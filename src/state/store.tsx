import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { doseDayOf } from '@/engine/daily';
import { loadState, saveDrinks, saveIntakes, saveSettings } from '@/storage/repository';
import { DEFAULT_SETTINGS, type CustomDrink, type Intake, type Settings } from '@/storage/types';
import { setLanguage } from '@/i18n';
import { applyTheme } from '@/lib/theme';
import type { SheetId } from '@/sheets/sheetStack';
import { freeShortcut, restoreShortcuts } from '@/sheets/ui/logic';
import { stepDay } from './dayModel';

/** Paramètre de la feuille au sommet : id de prise (edit), emplacement de raccourci (fav), id de boisson (drink)… */
export type SheetArg = string | number | null;

type Ctx = {
  selectedIntakeId: string | null;
  selectIntake: (id: string | null) => void;
  restoreIntakes: (intakes: Intake[]) => void;
  tourStep: number | null;
  startTour: () => void;
  setTourStep: (step: number) => void;
  finishTour: () => void;
  ready: boolean;
  persistent: boolean;
  settings: Settings;
  intakes: Intake[];
  /** Boissons créées par la personne. */
  drinks: CustomDrink[];
  now: number;
  day: Date;
  sheets: SheetId[];
  sheetArg: SheetArg;
  sheetOrigin: React.MutableRefObject<HTMLElement | null>;
  setDay: (day: Date) => void;
  stepDay: (delta: number) => void;
  goToday: () => void;
  addIntake: (intake: Omit<Intake, 'id'>) => Intake;
  updateIntake: (id: string, patch: Partial<Omit<Intake, 'id'>>) => void;
  removeIntakes: (ids: string[]) => Intake[];
  setIntakes: (intakes: Intake[]) => void;
  /** Ajoute la boisson, ou remplace celle du même id. */
  saveDrink: (drink: CustomDrink) => void;
  addDrinks: (drinks: CustomDrink[]) => void;
  /** Les raccourcis touchés sont remplacés. Rend de quoi annuler. */
  removeDrinks: (ids: string[]) => () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  openSheet: (id: SheetId, arg?: SheetArg) => void;
  pushSheet: (id: SheetId, arg?: SheetArg) => void;
  backSheet: () => void;
  closeSheets: () => void;
};

const DoseContext = createContext<Ctx | null>(null);

export function useDose(): Ctx {
  const ctx = useContext(DoseContext);
  if (!ctx) throw new Error('useDose hors de DoseProvider');
  return ctx;
}

// ponytail: une horloge à la minute suffit (l'affichage est à la minute) ; plus fin si une animation en dépend
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

export function DoseProvider({ children }: { children: ReactNode }) {
  const now = useNow();
  const [selectedIntakeId, selectIntake] = useState<string | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [intakes, setIntakesState] = useState<Intake[]>([]);
  const [drinks, setDrinks] = useState<CustomDrink[]>([]);
  const [day, setDay] = useState(() => doseDayOf(Date.now()));
  const [sheets, setSheets] = useState<SheetId[]>([]);
  const [sheetArg, setSheetArg] = useState<SheetArg>(null);
  const sheetOrigin = useRef<HTMLElement | null>(null);
  const intakesRef = useRef(intakes);
  const drinksRef = useRef(drinks);
  const settingsRef = useRef(settings);

  useEffect(() => {
    let alive = true;
    void loadState().then((s) => {
      if (!alive) return;
      settingsRef.current = s.settings;
      intakesRef.current = s.intakes;
      drinksRef.current = s.drinks;
      setSettings(s.settings);
      setTourStep(s.settings.tourDone ? null : 0);
      setIntakesState(s.intakes);
      setDrinks(s.drinks);
      setPersistent(s.persistent);
      applyTheme(s.settings.theme);
      void setLanguage(s.settings.lang);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // le jour suit l'horloge tant qu'on regarde aujourd'hui (passage de 6h00)
  const today = doseDayOf(now).getTime();
  const lastToday = useRef(today);
  useEffect(() => {
    if (lastToday.current !== today) {
      setDay((d) => (d.getTime() === lastToday.current ? new Date(today) : d));
      lastToday.current = today;
    }
  }, [today]);

  // une écriture qui échoue = les données ne seront pas conservées (bandeau)
  const keepFlag = useCallback((ok: boolean) => { if (!ok) setPersistent(false); }, []);

  const commitIntakes = useCallback((next: Intake[]) => {
    intakesRef.current = next;
    setIntakesState(next);
    void saveIntakes(next).then(keepFlag);
  }, [keepFlag]);

  const commitDrinks = useCallback((next: CustomDrink[]) => {
    drinksRef.current = next;
    setDrinks(next);
    void saveDrinks(next).then(keepFlag);
  }, [keepFlag]);

  const commitSettings = useCallback((next: Settings) => {
    settingsRef.current = next;
    setSettings(next);
    void saveSettings(next).then(keepFlag);
  }, [keepFlag]);

  const value = useMemo<Ctx>(
    () => ({
      selectedIntakeId,
      selectIntake,
      restoreIntakes: (restored) => commitIntakes([...intakesRef.current.filter((i) => !restored.some((r) => r.id === i.id)), ...restored]),
      tourStep,
      setTourStep,
      startTour: () => {
        setSheets([]);
        selectIntake(null);
        setTourStep(0);
      },
      finishTour: () => {
        setTourStep(null);
        commitSettings({ ...settingsRef.current, tourDone: true });
      },
      ready,
      persistent,
      settings,
      intakes,
      drinks,
      now,
      day,
      sheets,
      sheetArg,
      sheetOrigin,
      setDay: (next) => { selectIntake(null); setDay(next); },
      stepDay: (delta) => { selectIntake(null); setDay((d) => stepDay(d, delta, Date.now())); },
      goToday: () => { selectIntake(null); setDay(doseDayOf(Date.now())); },
      addIntake: (intake) => {
        const created = { ...intake, id: crypto.randomUUID() };
        commitIntakes([...intakesRef.current, created]);
        return created;
      },
      updateIntake: (id, patch) => commitIntakes(intakesRef.current.map((i) => (i.id === id ? { ...i, ...patch } : i))),
      removeIntakes: (ids) => {
        selectIntake(null);
        const gone = intakesRef.current.filter((i) => ids.includes(i.id));
        commitIntakes(intakesRef.current.filter((i) => !ids.includes(i.id)));
        return gone;
      },
      setIntakes: commitIntakes,
      saveDrink: (drink) => {
        const known = drinksRef.current.some((d) => d.id === drink.id);
        commitDrinks(known ? drinksRef.current.map((d) => (d.id === drink.id ? drink : d)) : [...drinksRef.current, drink]);
      },
      addDrinks: (added) => commitDrinks([...drinksRef.current, ...added]),
      removeDrinks: (ids) => {
        const gone = drinksRef.current.flatMap((drink, index) => (ids.includes(drink.id) ? [{ drink, index }] : []));
        const before = settingsRef.current.shortcuts;
        const after = ids.reduce(freeShortcut, before);
        // les raccourcis d'abord : au rechargement, un raccourci sans sa boisson remettrait les trois par défaut
        if (after.some((id, i) => id !== before[i])) commitSettings({ ...settingsRef.current, shortcuts: after });
        commitDrinks(drinksRef.current.filter((d) => !ids.includes(d.id)));
        return () => {
          const next = [...drinksRef.current];
          for (const { drink, index } of gone) next.splice(index, 0, drink);
          commitDrinks(next);
          commitSettings({ ...settingsRef.current, shortcuts: restoreShortcuts(settingsRef.current.shortcuts, before, after) });
        };
      },
      updateSettings: (patch) => {
        const next = { ...settingsRef.current, ...patch };
        commitSettings(next);
        if (patch.theme) applyTheme(patch.theme);
        if (patch.lang) void setLanguage(patch.lang);
      },
      openSheet: (id, arg = null) => {
        selectIntake(null);
        if (document.activeElement instanceof HTMLElement) sheetOrigin.current = document.activeElement;
        setSheetArg(arg);
        setSheets([id]);
      },
      pushSheet: (id, arg = null) => {
        setSheetArg(arg);
        setSheets((s) => [...s, id]);
      },
      backSheet: () => setSheets((s) => s.slice(0, -1)),
      closeSheets: () => setSheets([]),
    }),
    [selectedIntakeId, tourStep, ready, persistent, settings, intakes, drinks, now, day, sheets, sheetArg, commitIntakes, commitDrinks, commitSettings],
  );

  return <DoseContext.Provider value={value}>{children}</DoseContext.Provider>;
}
