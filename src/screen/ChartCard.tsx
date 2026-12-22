import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation, currentLang } from '@/i18n';
import { formatMg, formatTime } from '@/i18n/format';
import { DitherChart, FOOT_ROWS } from '@/chart/DitherChart';
import { Axis } from '@/chart/Axis';
import { yMax } from '@/chart/dither';
import { MORPH_MS, useAnimatedValues } from '@/chart/useAnimatedValues';
import { Info, Plus, Pencil, Trash, TrendUp, TrendDown, Peak, Rest } from '@/ui/icons';
import { Bubble, DragFollower, NowTag, ExploreMarks, Scrubber } from '@/chart/Explore';
import { exploreBounds, pickBounds } from '@/chart/pick';
import { drinkName, findDrink } from '@/data/beverages';
import { amountAt, trendAt } from '@/engine/model';
import { simulate } from '@/engine/series';
import { useDose } from '@/state/store';
import { setDraft, useAddDraft } from '@/state/addDraft';
import type { DayModel } from '@/state/dayModel';
import type { Trend } from '@/engine/types';
import { Pictogram } from '@/brand/Pictogram';
import { Marks } from '@/chart/Marks';
import { useDeleteIntakes } from '@/state/useDeleteIntakes';
import './ChartCard.css';
import { useLayout } from '@/ui/useLayout';
import { dismissAll } from '@/toast';

const TREND: Record<Trend, { key: string; Glyph: typeof TrendUp }> = {
  rising: { key: 'read.trend.up', Glyph: TrendUp },
  falling: { key: 'read.trend.down', Glyph: TrendDown },
  // dQ/dt ≈ 0 au-dessus de 1 mg : on est au pic
  stable: { key: 'read.trend.peak', Glyph: Peak },
  rest: { key: 'read.trend.rest', Glyph: Rest },
};

type Props = { model: DayModel; cols: number; rows: number; onLearn: () => void; onNow: () => void; onAdd: () => void };

export function ChartCard({ model, cols, rows: minRows, onLearn, onNow, onAdd }: Props) {
  // autant de lignes que la hauteur en permet à cellules carrées : le graphique remplit la carte.
  // Sur un écran bas (barres du navigateur), jusqu'à la moitié des lignes prévues plutôt qu'un graphique moins large.
  const plot = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(minRows);
  useLayoutEffect(() => {
    const el = plot.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width > 0) setRows(Math.max(Math.ceil(minRows / 2), Math.min(minRows * 3, Math.floor(((height - 20) * cols) / width) - FOOT_ROWS)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [minRows, cols]);
  const { t } = useTranslation();
  const lang = currentLang();
  const dose = useDose();
  const { at, drinkId, drag, fresh } = useAddDraft();
  const { intakes, settings, day, now } = dose;
  const params = { halfLifeH: settings.halfLifeH };
  const bounds = exploreBounds(day);
  const remove = useDeleteIntakes();
  const selected = !dose.sheets.length && !drag ? model.dayIntakes.find((i) => i.id === dose.selectedIntakeId) : undefined;
  const selectedParams = selected ? { drink: selected.name, time: formatTime(selected.takenAt, lang) } : null;
  const selectedMg = selected ? amountAt([selected], model.bedAt, params) : 0;
  const picked = at !== null && at >= model.from && at < model.to ? at : null;
  const desktop = useLayout() === 'desktop';
  const adding = dose.sheets.at(-1) === 'add' || (desktop && dose.sheets.length === 0 && drinkId !== null);

  // le chiffre suit la courbe par la même boucle : le nœud texte est écrit par ref, sans rendu
  const mgNode = useRef<HTMLSpanElement>(null);
  const prefix = useRef('');
  const write = (v: number) => {
    if (mgNode.current) {
      mgNode.current.textContent = prefix.current + formatMg(v);
      // quatre chiffres : la valeur cède de la place sur les écrans étroits (ChartCard.css)
      mgNode.current.toggleAttribute('data-long', v >= 999.5);
    }
  };
  const readAt = picked ?? model.readAt;
  const readMg = picked === null ? model.readMg : amountAt(intakes, picked, params);
  const read = useAnimatedValues([readMg], (v) => write(v[0] ?? 0), { ms: picked === null ? MORPH_MS : 0 });
  // le préfixe « ≈ » (prise sélectionnée) change sans animation
  const approx = Boolean(selected);
  useLayoutEffect(() => {
    prefix.current = approx ? '≈ ' : '';
    write(read.current[0] ?? 0);
  }, [approx, read]);
  const trend = TREND[picked === null ? model.trend : trendAt(intakes, readAt, params)];
  const readTime = formatTime(readAt, lang);
  const caption =
    selected && selectedParams
      ? t(selectedMg < 1 ? 'mark.captionGone' : 'mark.caption', { ...selectedParams, mg: `≈ ${formatMg(selectedMg)}` })
      : picked !== null
        ? t('read.estimateAt', { time: formatTime(picked, lang) })
        : model.isToday
          ? t('read.estimateNow', { time: readTime })
          : t('read.estimateBed', { time: readTime });
  const summary = t('chart.summary', {
    mg: formatMg(readMg),
    time: readTime,
    trend: t(trend.key),
    bedMg: formatMg(model.bedMg),
  });

  // aperçu : la boisson glissée, sinon celle choisie dans Ajouter
  const tried = drag ? { id: drag.drinkId, at: drag.at } : adding && drinkId ? { id: drinkId, at: at ?? now } : null;
  const drink = tried ? findDrink(tried.id, dose.drinks) : undefined;
  const sim =
    drink && tried && tried.at !== null
      ? simulate(intakes, { mg: drink.mg, takenAt: tried.at }, model.bedAt, params, cols)
      : null;
  // l'échelle ignore l'aperçu (DESIGN §4.3)
  const max = yMax(Math.max(0, ...model.values));

  const ratio = (time: number) => (time - model.from) / (model.to - model.from);
  const scrubAt = picked ?? (model.isToday ? pickBounds(day, now).max : Math.min(model.bedAt, bounds.max));
  const hint = selected
    ? t('chart.hint.markTouch')
    : drag
      ? drag.at !== null
        ? t('chart.hint.drop', { drink: drinkName(drag.drinkId, dose.drinks, t), time: formatTime(drag.at, lang) })
        : t('chart.hint.drag')
      : sim
        ? t('chart.hint.pick')
        : t('chart.hint.idle');

  return (
    <section className="chart-card card" aria-label={t('chart.label', { summary: '' }).trim()}>
      <div className="chart-card__read">
        <p className="chart-card__value">
          <span className="chart-card__mg" ref={mgNode}></span>
          <span className="chart-card__unit">{t('read.unit')}</span>
        </p>
        {selected && selectedParams ? (
          <div className="chart-card__actions" data-mark-actions>
            {!dose.example && <button type="button" className="round-button" aria-label={t('mark.edit', selectedParams)} onClick={() => dose.openSheet('edit', selected.id)}><span className="round-button__disc"><Pencil /></span></button>}
            <button type="button" className="round-button" aria-label={t('mark.delete', selectedParams)} onClick={() => remove([selected.id])}><span className="round-button__disc"><Trash /></span></button>
          </div>
        ) : dose.example ? (
          <span className="chart-card__trend">
            <span className="chart-card__trend-label">
              <span className="chart-card__glyph" aria-hidden="true"><trend.Glyph /></span>
              {t(trend.key)}
            </span>
          </span>
        ) : picked === null || desktop ? (
          // desktop : le panneau d'ajout reprend l'heure explorée, pas de « Ajouter à » ici
          <button type="button" className="chart-card__trend" onClick={onLearn}>
            <span className="chart-card__trend-label">
              <span className="chart-card__glyph" aria-hidden="true"><trend.Glyph /></span>
              {t(trend.key)}
            </span>
            <Info />
          </button>
        ) : (
          <button type="button" className="chart-card__trend chart-card__trend--add" onClick={onAdd}>
            <Plus size={12} />
            {t('read.addAt', { time: formatTime(picked, lang) })}
          </button>
        )}
      </div>
      <div className="chart-card__caption">
        <span className="chart-card__caption-text">{selected && <Pictogram id={selected.drinkId} size={14} />}<span>{caption}</span></span>
        {(selected || (!model.isToday && !dose.example) || picked !== null) && (
          <button type="button" className="text-action text-action--small" data-mark-actions onClick={selected ? () => dose.selectIntake(null) : onNow}>
            {t(selected ? 'read.close' : dose.example ? 'example.bed' : 'read.now')}
          </button>
        )}
      </div>
      <div className="chart-card__plot" ref={plot}>
        <div className="chart-card__frame" style={{ '--chart-ratio': cols / (rows + FOOT_ROWS) } as React.CSSProperties}>
          <div className="explore" data-drop-chart>
            <DitherChart
              cols={cols}
              rows={rows}
              values={model.values}
              ghostValues={sim?.seriesWith.map((s) => s.mg)}
              nowCol={model.nowCol}
              yMax={max}
              bedCol={model.bedCol}
              label={t('chart.label', { summary })}
            >
              <ExploreMarks
                cols={cols}
                rows={rows}
                values={model.values}
                yMax={max}
                from={model.from}
                to={model.to}
                exploreAt={selected || adding || drag ? null : picked}
                addAt={adding && !drag ? picked : null}
                fresh={fresh}
              />
              {selected && <path className="explore__line" d={`M${ratio(selected.takenAt) * cols - 0.2} 0h.4v${rows}h-.4z`} />}
            </DitherChart>
            <Scrubber
              bounds={bounds}
              value={scrubAt}
              label={t('chart.scrub')}
              valueText={t('chart.scrubValue', { time: formatTime(scrubAt, lang), mg: formatMg(amountAt(intakes, scrubAt, params)) })}
              onDeselect={selected ? () => dose.selectIntake(null) : undefined}
              onPick={(time) => {
                dose.selectIntake(null);
                dismissAll();
                setDraft({ at: time });
              }}
            />
            <Marks intakes={model.dayIntakes} from={model.from} to={model.to} />
            {picked !== null && !drag && !selected && (
              <Bubble ratio={ratio(picked)} accent={adding}>
                {formatTime(picked, lang)}
              </Bubble>
            )}
            {model.nowCol !== null && picked === null && !selected && !drag && (
              <NowTag nowCol={model.nowCol} cols={cols}>{t('chart.nowTag')}</NowTag>
            )}
            {drag && <div className="explore__zone" aria-hidden="true" />}
            {drag && drag.at !== null && sim && (
              <Bubble ratio={ratio(drag.at)} accent>
                {t('chart.dropBubble', { time: formatTime(drag.at, lang), mg: Math.round(sim.delta) })}
              </Bubble>
            )}
          </div>
          <Axis />
        </div>
      </div>
      <p className="chart-card__hint">{selected ? <><span className="chart-card__mark-touch">{hint}</span><span className="chart-card__mark-keys">{t(dose.example ? 'example.markKeys' : 'chart.hint.markKeys')}</span></> : hint}</p>
      {drag && <DragFollower drinkId={drag.drinkId} x={drag.x} y={drag.y} />}
    </section>
  );
}
