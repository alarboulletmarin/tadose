import { useState } from 'react';
import { Pictogram } from '@/brand/Pictogram';
import { drinkName, drinksOf, getBeverage } from '@/data/beverages';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { useDose } from '@/state/store';
import { Group, Note } from './ui/Group';
import { swapShortcut } from './ui/logic';
import { DrinkCategories, type PickCategory } from './ui/DrinkCategories';
import './FavSheet.css';
import { Check } from '@/ui/icons';

export function FavSheet() {
  const { t } = useTranslation();
  const { settings, drinks, sheetArg, sheets, updateSettings, backSheet, closeSheets } = useDose();
  const slot = sheetArg === 1 || sheetArg === 2 ? sheetArg : 0;
  const current = settings.shortcuts[slot]!;
  const [category, setCategory] = useState<PickCategory>(getBeverage(current)?.category ?? 'custom');

  const pick = (id: string) => {
    updateSettings({ shortcuts: swapShortcut(settings.shortcuts, slot, id) });
    navigator.vibrate?.(8);
    if (sheets.length > 1) backSheet();
    else closeSheets();
  };

  return (
    <>
      <Note>{t('fav.intro')}</Note>
      <DrinkCategories value={category} onChange={setCategory} custom={drinks.length > 0} />
      <Group>
        {drinksOf(category, drinks).map((b) => {
          const other = settings.shortcuts.indexOf(b.id);
          return (
            <button key={b.id} type="button" className="row" aria-pressed={b.id === current} onClick={() => pick(b.id)}>
              <span className="row__label">
                <Pictogram id={b.id} size={20} />
                <span className="fav__name">
                  {drinkName(b.id, drinks, t)}
                  {other >= 0 && <span>{other === slot ? t('fav.current') : t('fav.swap', { n: other + 1 })}</span>}
                </span>
              </span>
              <span className="row__meta">
                {t('drink.quantity', { mg: formatNumber(b.mg, currentLang()) })}
                <span className="fav__check" aria-hidden="true">
                  {b.id === current && <Check />}
                </span>
              </span>
            </button>
          );
        })}
      </Group>
    </>
  );
}
