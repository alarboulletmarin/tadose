import { useLayoutEffect } from 'react';
import { useTranslation, currentLang } from '@/i18n';
import { formatMg, formatTime, formatApproxMg } from '@/i18n/format';
import { drinkName, findDrink } from '@/data/beverages';
import { bedtimeOn, dailyIntake, doseDayOf } from '@/engine/daily';
import { amountAt, peakOf } from '@/engine/model';
import { simulate } from '@/engine/series';
import { pickBounds, stepTime, STEP_MS } from '@/chart/pick';
import { useDrinkDrag } from '@/chart/useDrinkDrag';
import { useDose } from '@/state/store';
import { setDraft, useAddDraft } from '@/state/addDraft';
import { useAddDrink } from '@/state/useAddDrink';
import { Plus, ArrowRight } from '@/ui/icons';
import { DrinkPicker } from './ui/DrinkPicker';
import { efsaNoticeKeys } from './ui/logic';
import './AddSheet.css';

export function AddSheet() {
  return <AddForm />;
}

export function AddForm() {
  const { t } = useTranslation();
  const lang = currentLang();
  const dose = useDose();
  const add = useAddDrink();
  const { at, drinkId } = useAddDraft();
  const { handlers, swallowsClick } = useDrinkDrag();
  // chaque ouverture repart sans dose choisie ; au démontage, pour garder celle que « Ma boisson » vient de cocher
  useLayoutEffect(() => () => setDraft({ drinkId: null }), []);

  const { intakes, settings, day, now } = dose;
  const params = { halfLifeH: settings.halfLifeH };
  const bounds = pickBounds(day, now);
  const time = at ?? now;
  const earlier = stepTime(time, -1, bounds);
  const later = stepTime(time, 1, bounds);
  // revenir sur « maintenant » à la minute près efface l'heure choisie
  const choose = (next: number) => setDraft({ at: Math.abs(next - now) < 60_000 ? null : next });

  const minutes = Math.round((time - now) / 60_000);
  const relative =
    at === null || minutes === 0
      ? t('add.pastNow')
      : minutes > 0
        ? t('add.inMinutes', { min: minutes })
        : t('add.agoMinutes', { min: -minutes });

  const drink = drinkId ? findDrink(drinkId, dose.drinks) : undefined;
  const bedAt = bedtimeOn(day, settings.bedtime);
  const sim = drink ? simulate(intakes, { mg: drink.mg, takenAt: time }, bedAt, params, 1) : null;
  let peak: { mg: string; time: string } | null = null;
  if (drink) {
    const peakAt = time + peakOf(drink.mg, params).tMaxH * 3_600_000;
    const total = amountAt([...intakes, { mg: drink.mg, takenAt: time }], peakAt, params);
    peak = { mg: total < 1 ? formatMg(total) : `≈ ${formatMg(total)}`, time: formatTime(Math.round(peakAt / STEP_MS) * STEP_MS, lang) };
  }

  const efsa = drink ? efsaNoticeKeys(drink.mg, dailyIntake(intakes, doseDayOf(time)) + drink.mg) : [];

  const cta = !drink
    ? t('add.pick')
    : at === null
      ? t('add.cta', { drink: drinkName(drink.id, dose.drinks, t) })
      : t(at > now ? 'add.ctaPlan' : 'add.ctaAt', { time: formatTime(at, lang) });

  return (
    <>
      <DrinkPicker value={drinkId} onPick={(id) => setDraft({ drinkId: id === drinkId ? null : id })} drag={{ handlers, swallowsClick }} onCreate={() => (dose.sheets.length ? dose.pushSheet('drink') : dose.openSheet('drink'))} />
      <div className="add__time">
        <span className="add__time-label">{t('add.time')}</span>
        <div className="add__stepper">
          <button type="button" className="add__step" aria-label={t('add.minus15')} aria-disabled={earlier === null} onClick={() => earlier !== null && choose(earlier)}>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2 7h10" />
              </svg>
            </span>
          </button>
          <span className="add__clock" aria-live="polite">
            <span className="add__hour">{formatTime(time, lang)}</span>
            <span className="add__relative">{relative}</span>
          </span>
          <button type="button" className="add__step" aria-label={t('add.plus15')} aria-disabled={later === null} onClick={() => later !== null && choose(later)}>
            <span>
              <Plus size={14} />
            </span>
          </button>
        </div>
      </div>
      <div className="add__impact" aria-live="polite">
        <p className="add__bed">
          <span>{t('bed.row', { time: formatTime(bedAt, lang) })}</span>
          <span>
            {formatApproxMg(sim ? sim.without : amountAt(intakes, bedAt, params), t)}
            {sim && (
              <>
                <span className="add__arrow" aria-hidden="true"><ArrowRight size={12} /></span>
                <strong>{formatApproxMg(sim.with, t)}</strong>
              </>
            )}
          </span>
        </p>
        <p className="add__detail">
          {sim && peak ? (
            <>
              <span>{t('add.impact', { mg: `+${Math.round(sim.delta)}` })}</span>
              <span>{t('add.peak', peak)}</span>
            </>
          ) : (
            <span>{t('add.pickHint')}</span>
          )}
        </p>
        {efsa.map((k) => (
          <p key={k} className="add__efsa">{t(k)}</p>
        ))}
      </div>
      <button
        type="button"
        className="add__cta"
        aria-disabled={!drink}
        onClick={() => {
          if (!drink) return;
          add(drink.id, at);
          setDraft({ at: null, drinkId: null });
          dose.closeSheets();
        }}
      >
        {cta}
      </button>
    </>
  );
}
