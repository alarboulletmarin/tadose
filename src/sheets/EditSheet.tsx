import { currentLang, useTranslation } from '@/i18n';
import { formatNumber, formatTime } from '@/i18n/format';
import { exploreBounds, STEP_MS } from '@/chart/pick';
import { useDose } from '@/state/store';
import { useDeleteIntakes } from '@/state/useDeleteIntakes';
import { Trash } from '@/ui/icons';
import { drinkName, findDrink } from '@/data/beverages';
import { dailyIntake } from '@/engine/daily';
import { efsaNoticeKeys } from './ui/logic';
import { DrinkPicker } from './ui/DrinkPicker';
import { Group, Note } from './ui/Group';
import './EditSheet.css';

export function EditSheet() {
  const { t } = useTranslation();
  const dose = useDose();
  const remove = useDeleteIntakes();
  const intake = dose.intakes.find((i) => i.id === dose.sheetArg);
  if (!intake) return null;
  const bounds = exploreBounds(dose.day);
  const earlier = Math.max(bounds.from, Math.min(bounds.max, intake.takenAt - STEP_MS));
  const later = Math.min(bounds.max, intake.takenAt + STEP_MS);
  const pick = (id: string | null) => {
    const drink = id ? findDrink(id, dose.drinks) : undefined;
    if (drink) dose.updateIntake(intake.id, { drinkId: drink.id, name: drinkName(drink.id, dose.drinks, t), mg: drink.mg });
  };
  const efsa = efsaNoticeKeys(intake.mg, dailyIntake(dose.intakes, dose.day));
  return <>
    <DrinkPicker value={intake.drinkId} onPick={pick} keepOnRepeat />
    <Group>
      <div className="edit__row">
        <span>{t('edit.amount')}</span>
        <div className="edit__stepper edit__amount">
          <button type="button" aria-label={t('edit.less')} disabled={intake.mg <= 5} onClick={() => dose.updateIntake(intake.id, { mg: Math.max(5, Math.min(500, intake.mg - 10)) })}>−</button>
          <span aria-live="polite">{t('drink.quantity', { mg: formatNumber(intake.mg, currentLang()) })}</span>
          <button type="button" aria-label={t('edit.more')} disabled={intake.mg >= 500} onClick={() => dose.updateIntake(intake.id, { mg: Math.max(5, Math.min(500, intake.mg + 10)) })}>+</button>
        </div>
      </div>
      <div className="edit__row">
        <span>{t('edit.time')}</span>
        <div className="edit__stepper">
          <button type="button" aria-label={t('add.minus15')} disabled={earlier === intake.takenAt} onClick={() => dose.updateIntake(intake.id, { takenAt: earlier })}>−</button>
          <span aria-live="polite">{formatTime(intake.takenAt, currentLang())}</span>
          <button type="button" aria-label={t('add.plus15')} disabled={intake.takenAt >= bounds.max} onClick={() => dose.updateIntake(intake.id, { takenAt: later })}>+</button>
        </div>
      </div>
    </Group>
    <Note>{t('edit.hint')}</Note>
    {efsa.map((k) => <Note key={k}>{t(k)}</Note>)}
    <button type="button" className="edit__delete" onClick={() => remove([intake.id])}><Trash />{t('edit.delete')}</button>
    <button type="button" className="edit__done" onClick={dose.sheets.length > 1 ? dose.backSheet : dose.closeSheets}>{t('edit.done')}</button>
  </>;
}
