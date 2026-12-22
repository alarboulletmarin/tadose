import { useTranslation, currentLang } from '@/i18n';
import { formatTime } from '@/i18n/format';
import { drinkName, findDrink } from '@/data/beverages';
import { useDose } from './store';
import { setDraft } from './addDraft';
import { toast } from '@/toast';
import { arrive, cancelArrival } from '@/fx/arrival';
import { dailyIntake, doseDayOf } from '@/engine/daily';
import { efsaNoticeKeys } from '@/sheets/ui/logic';

/** Durée du tick accent sur la nouvelle prise. */
const FRESH_MS = 1600;
let key = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Le seul chemin d'ajout : raccourci, feuille Ajouter et glisser-déposer. `at` null = maintenant. */
export function useAddDrink() {
  const { t } = useTranslation();
  const dose = useDose();
  return (drinkId: string, at: number | null) => {
    const drink = findDrink(drinkId, dose.drinks);
    if (!drink) return;
    const name = drinkName(drinkId, dose.drinks, t);
    const takenAt = at ?? Date.now();
    const created = dose.addIntake({ drinkId, name, mg: drink.mg, takenAt });
    if (at === null) dose.goToday();
    navigator.vibrate?.(8);
    const arrival = arrive();
    setDraft({ fresh: { drinkId, at: takenAt, key: ++key } });
    clearTimeout(timer);
    timer = setTimeout(() => setDraft({ fresh: null }), FRESH_MS);
    const text = at === null ? t('toast.added', { drink: name }) : t('toast.addedAt', { drink: name, time: formatTime(at, currentLang()) });
    toast({
      text,
      // la même prise de suite : un seul toast « ×n »
      group: `${drinkId}|${text}`,
      notes: efsaNoticeKeys(drink.mg, dailyIntake(dose.intakes, doseDayOf(takenAt)) + drink.mg).map((k) => t(k)),
      drinkId,
      action: 'undo',
      ms: 5000,
      undo: () => {
        dose.removeIntakes([created.id]);
        cancelArrival(arrival);
        setDraft({ fresh: null });
      },
    });
  };
}
