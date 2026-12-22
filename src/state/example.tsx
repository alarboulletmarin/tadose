import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from '@/i18n';
import { drinkName, getBeverage } from '@/data/beverages';
import { doseDayStart } from '@/engine/daily';
import { DEFAULT_SETTINGS, type Intake } from '@/storage/types';
import { DoseContext, useDose, type Ctx } from './store';

/** Le dernier espresso, celui que l'exemple propose de retirer. */
export const LAST_ID = 'example-3';

export const exampleIntakes = (day: Date, t: TFunction): Intake[] =>
  ([['example-1', 'esp', 8, 0], ['example-2', 'dbl', 10, 30], [LAST_ID, 'esp', 22, 0]] as const).map(([id, drinkId, h, m]) => ({
    id,
    drinkId,
    name: drinkName(drinkId, [], t),
    mg: getBeverage(drinkId)!.mg,
    takenAt: new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime(),
  }));

const noop = () => {};

/**
 * Journée d'exemple (SPEC §5.1) : le même contexte, mais en mémoire. Chaque champ est écrit
 * à la main, sans reprendre ceux du vrai store : rien d'ici ne peut donc atteindre le stockage.
 */
export function ExampleProvider({ children }: { children: ReactNode }) {
  const real = useDose();
  const { t } = useTranslation();
  const { closeExample, persistent, sheetOrigin, settings: own } = real;
  const [day] = useState(real.day);
  const [intakes, setIntakes] = useState(() => exampleIntakes(day, t));
  const [selectedIntakeId, selectIntake] = useState<string | null>(null);

  const value = useMemo<Ctx>(
    () => ({
      example: true,
      canExample: false,
      openExample: noop,
      closeExample,
      selectedIntakeId,
      selectIntake,
      restoreIntakes: (back) => setIntakes((list) => [...list.filter((i) => !back.some((b) => b.id === i.id)), ...back]),
      intakes,
      setIntakes,
      addIntake: (intake) => ({ ...intake, id: '' }),
      updateIntake: (id, patch) => setIntakes((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i))),
      removeIntakes: (ids) => {
        selectIntake(null);
        setIntakes((list) => list.filter((i) => !ids.includes(i.id)));
        return intakes.filter((i) => ids.includes(i.id));
      },
      drinks: [],
      saveDrink: noop,
      addDrinks: noop,
      removeDrinks: () => noop,
      // réglages fixes : avec un coucher à 21h, l'espresso de 22h ne compterait pas
      settings: { ...own, halfLifeH: DEFAULT_SETTINGS.halfLifeH, bedtime: DEFAULT_SETTINGS.bedtime },
      updateSettings: noop,
      day,
      // le lendemain à 6h : la journée est finie, on la lit au coucher, sans « Maintenant »
      now: doseDayStart(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 12).getTime()),
      setDay: noop,
      stepDay: noop,
      goToday: noop,
      ready: true,
      persistent,
      tourStep: null,
      startTour: noop,
      setTourStep: noop,
      finishTour: noop,
      sheets: [],
      sheetArg: null,
      sheetOrigin,
      openSheet: noop,
      pushSheet: noop,
      backSheet: noop,
      closeSheets: noop,
    }),
    [closeExample, day, intakes, own, persistent, selectedIntakeId, sheetOrigin],
  );

  // Échap désélectionne, puis quitte
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      e.preventDefault();
      if (selectedIntakeId) selectIntake(null);
      else closeExample();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedIntakeId, closeExample]);

  // en sortant, le focus revient au bouton d'entrée, sauf si la visite l'a déjà pris
  useEffect(() => () => {
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('.recent__example')?.focus({ preventScroll: true });
  }, []);

  return <DoseContext.Provider value={value}>{children}</DoseContext.Provider>;
}
