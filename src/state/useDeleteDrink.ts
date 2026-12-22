import { drinkName } from '@/data/beverages';
import { useTranslation } from '@/i18n';
import { toast } from '@/toast';
import { getDraft, setDraft } from './addDraft';
import { useDose } from './store';

/** Les prises passées gardent leur copie du nom et de la dose. */
export function useDeleteDrink() {
  const dose = useDose();
  const { t } = useTranslation();
  return (id: string) => {
    const name = drinkName(id, dose.drinks, t);
    if (getDraft().drinkId === id) setDraft({ drinkId: null });
    const undo = dose.removeDrinks([id]);
    navigator.vibrate?.(8);
    dose.closeSheets();
    toast({ text: t('toast.deleted', { drink: name }), drinkId: id, action: 'undo', ms: 6000, undo });
  };
}
