import { useTranslation } from '@/i18n';
import type { Category } from '@/data/beverages';
import './DrinkCategories.css';

export type PickCategory = Category | 'custom';

const CATALOGUE: readonly PickCategory[] = ['coffee', 'tea', 'energy'];

type Props = {
  value: PickCategory;
  onChange: (category: PickCategory) => void;
  /** Montre aussi « Perso ». */
  custom: boolean;
};

/** Segmenté des catégories, commun à Ajouter, Modifier et Raccourci. */
export function DrinkCategories({ value, onChange, custom }: Props) {
  const { t } = useTranslation();
  return (
    <div className="add__cats" role="group" aria-label={t('add.cat.label')} data-custom={custom || undefined}>
      <span className="add__thumb" aria-hidden="true" data-cat={value} />
      {(custom ? [...CATALOGUE, 'custom' as const] : CATALOGUE).map((c) => (
        <button key={c} type="button" className="add__cat" aria-pressed={c === value} onClick={() => onChange(c)}>
          {t(`add.cat.${c}`)}
        </button>
      ))}
    </div>
  );
}
