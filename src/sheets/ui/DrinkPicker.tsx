import { useState, type CSSProperties } from 'react';
import { useTranslation } from '@/i18n';
import { Pictogram } from '@/brand/Pictogram';
import { BEVERAGES, getBeverage, type Category } from '@/data/beverages';
import type { useDrinkDrag } from '@/chart/useDrinkDrag';
import '../AddSheet.css';
import { Check } from '@/ui/icons';

const CATEGORIES: readonly Category[] = ['coffee', 'tea', 'energy'];

type Props = {
  /** Boisson cochée. */
  value: string | null;
  onPick: (id: string | null) => void;
  /** Modifier : retoucher la boisson cochée ne la décoche pas. */
  keepOnRepeat?: boolean;
  /** Glisser-déposer (Ajouter seulement). */
  drag?: Pick<ReturnType<typeof useDrinkDrag>, 'handlers' | 'swallowsClick'>;
};

/** Segmenté des catégories et rangée de boissons, communs à Ajouter et Modifier. */
export function DrinkPicker({ value, onPick, keepOnRepeat, drag }: Props) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<Category>(() => (value && getBeverage(value)?.category) || 'coffee');
  return (
    <>
      <div className="add__cats" role="group" aria-label={t('add.cat.label')} style={{ '--cat': CATEGORIES.indexOf(category) } as CSSProperties}>
        <span className="add__thumb" aria-hidden="true" />
        {CATEGORIES.map((c) => (
          <button key={c} type="button" className="add__cat" aria-pressed={c === category} onClick={() => setCategory(c)}>
            {t(`add.cat.${c}`)}
          </button>
        ))}
      </div>
      <div key={category} className="add__drinks" role="group" aria-label={t('add.drinks')}>
        {BEVERAGES.filter((b) => b.category === category).map((b) => {
          const on = b.id === value;
          const name = t(`drink.${b.id}`);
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
                {t(`drink.${b.id}Short`, { defaultValue: name })}
              </span>
              <span className="add__mg">{b.mg} {t('read.unit')}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
