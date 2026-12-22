import { useState } from 'react';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { Pictogram } from '@/brand/Pictogram';
import { drinkShortName, drinksOf, getBeverage } from '@/data/beverages';
import type { useDrinkDrag } from '@/chart/useDrinkDrag';
import { useDose } from '@/state/store';
import { DrinkCategories, type PickCategory } from './DrinkCategories';
import '../AddSheet.css';
import { Check, Plus } from '@/ui/icons';

type Props = {
  /** Boisson cochée. */
  value: string | null;
  onPick: (id: string | null) => void;
  /** Modifier : retoucher la boisson cochée ne la décoche pas. */
  keepOnRepeat?: boolean;
  /** Glisser-déposer (Ajouter seulement). */
  drag?: Pick<ReturnType<typeof useDrinkDrag>, 'handlers' | 'swallowsClick'>;
  /** Créer une boisson (Ajouter seulement). */
  onCreate?: () => void;
};

/** Segmenté des catégories et rangée de boissons, communs à Ajouter et Modifier. */
export function DrinkPicker({ value, onPick, keepOnRepeat, drag, onCreate }: Props) {
  const { t } = useTranslation();
  const { drinks } = useDose();
  const isCustom = drinks.some((d) => d.id === value);
  const [category, setCategory] = useState<PickCategory>(() => (isCustom ? 'custom' : (value && getBeverage(value)?.category) || 'coffee'));
  // une boisson créée depuis le panneau permanent est cochée : montrer sa catégorie
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    if (isCustom) setCategory('custom');
  }
  return (
    <>
      <DrinkCategories value={category} onChange={setCategory} custom={drinks.length > 0 || onCreate !== undefined} />
      <div key={category} className="add__drinks" role="group" aria-label={t('add.drinks')}>
        {category === 'custom' && onCreate && (
          <button type="button" className="add__drink add__drink--create" aria-label={t('drinkForm.create')} onClick={onCreate}>
            <Plus size={20} />
            <span className="add__name">{t(drinks.length ? 'add.create' : 'drinkForm.create')}</span>
          </button>
        )}
        {drinksOf(category, drinks).map((b) => {
          const on = b.id === value;
          return (
            <button
              key={b.id}
              type="button"
              className="add__drink"
              aria-pressed={on}
              data-drink={drag ? b.id : undefined}
              {...drag?.handlers}
              onClick={(e) => {
                if (!drag?.swallowsClick(e)) onPick(on && !keepOnRepeat ? null : b.id);
              }}
              onContextMenu={(e) => drag && e.preventDefault()}
            >
              {on && <span className="add__check" aria-hidden="true"><Check size={12} /></span>}
              <Pictogram id={b.id} size={20} />
              <span className="add__name">
                {drinkShortName(b.id, drinks, t)}
              </span>
              <span className="add__mg">{t('drink.quantity', { mg: formatNumber(b.mg, currentLang()) })}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
