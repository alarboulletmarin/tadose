import { useId, useState, type FormEvent } from 'react';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { cleanName, clipName, parseAmount, portionMg, type CustomDrink, type DrinkForm } from '@/data/customDrinks';
import { setDraft } from '@/state/addDraft';
import { useDose } from '@/state/store';
import { useDeleteDrink } from '@/state/useDeleteDrink';
import { Trash } from '@/ui/icons';
import { Group, Note } from './ui/Group';
import { Segmented } from './ui/Segmented';
import './EditSheet.css';
import './AddSheet.css';
import './DrinkSheet.css';

function initialForm(drink: CustomDrink | undefined): DrinkForm {
  const text = (n: number | undefined) => (n === undefined ? '' : formatNumber(n, currentLang(), { useGrouping: false, maximumFractionDigits: 6 }));
  return {
    mode: drink?.volumeMl === undefined ? 'portion' : 'per100',
    mg: text(drink?.mg),
    mgPer100: text(drink?.mgPer100),
    volumeMl: text(drink?.volumeMl),
  };
}

/** Créer une boisson, ou modifier celle dont l'id est le paramètre de la feuille. */
export function DrinkSheet() {
  const { t } = useTranslation();
  const dose = useDose();
  const remove = useDeleteDrink();
  const edited = dose.drinks.find((d) => d.id === dose.sheetArg);
  const [name, setName] = useState(edited?.name ?? '');
  const [form, setForm] = useState(() => initialForm(edited));

  const mg = portionMg(form);
  const valid = mg !== null && cleanName(name) !== '';
  const byVolume = form.mode === 'per100';
  const filled = byVolume ? form.mgPer100.trim() !== '' && form.volumeMl.trim() !== '' : form.mg.trim() !== '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mg === null || !valid) return;
    const drink: CustomDrink = { id: edited?.id ?? crypto.randomUUID(), name: cleanName(name), mg };
    if (byVolume) {
      drink.mgPer100 = parseAmount(form.mgPer100)!;
      drink.volumeMl = parseAmount(form.volumeMl)!;
    }
    dose.saveDrink(drink);
    // de retour dans Ajouter, la boisson créée est déjà cochée
    if (!edited && dose.sheets.at(-2) !== 'settings') setDraft({ drinkId: drink.id });
    if (dose.sheets.length > 1) dose.backSheet();
    else dose.closeSheets();
  };

  return (
    <form className="drink-form" onSubmit={submit} noValidate autoComplete="off">
      <Group>
        <Field label={t('drinkForm.name')} value={name} onChange={(v) => setName(clipName(v))} placeholder={t('drinkForm.namePlaceholder')} />
      </Group>
      <Segmented
        label={t('drinkForm.mode')}
        options={(['portion', 'per100'] as const).map((value) => ({ value, label: t(`drinkForm.mode.${value}`) }))}
        value={form.mode}
        onChange={(mode) => setForm({ ...form, mode })}
      />
      <Group>
        {byVolume ? (
          <>
            <Field numeric label={t('drinkForm.per100')} unit={t('drinkForm.per100Unit')} value={form.mgPer100} onChange={(mgPer100) => setForm({ ...form, mgPer100 })} />
            <Field numeric label={t('drinkForm.volume')} unit={t('drinkForm.volumeUnit')} value={form.volumeMl} onChange={(volumeMl) => setForm({ ...form, volumeMl })} />
          </>
        ) : (
          <Field numeric label={t('drinkForm.caffeine')} unit={t('read.unit')} value={form.mg} onChange={(v) => setForm({ ...form, mg: v })} />
        )}
      </Group>
      <div role="status">
        <Note>
          {mg !== null
            ? t('drinkForm.result', { mg: formatNumber(mg, currentLang()) })
            : t(filled ? `drinkForm.outOfBounds.${form.mode}` : `drinkForm.bounds.${form.mode}`)}
        </Note>
      </div>
      {edited && <Note>{t('drinkForm.pastNote')}</Note>}
      {edited && (
        <button type="button" className="edit__delete" onClick={() => remove(edited.id)}>
          <Trash />
          {t('drinkForm.delete')}
        </button>
      )}
      <button type="submit" className="add__cta" aria-disabled={!valid}>
        {t(edited ? 'drinkForm.save' : 'drinkForm.create')}
      </button>
    </form>
  );
}

type FieldProps = { label: string; value: string; onChange: (value: string) => void; unit?: string; numeric?: boolean; placeholder?: string };

function Field({ label, value, onChange, unit, numeric, placeholder }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode={numeric ? 'decimal' : undefined}
        className={numeric ? 'field__number' : undefined}
        aria-describedby={unit && `${id}-unit`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {unit && <span id={`${id}-unit`} className="field__unit">{unit}</span>}
    </div>
  );
}
