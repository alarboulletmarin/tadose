import { useMemo, useState } from 'react';
import { ditherPath } from '@/chart/dither';
import { doseDayOf } from '@/engine/daily';
import { dayStat, periodDays, summarize, type DayStat } from '@/engine/stats';
import { currentLang, useTranslation } from '@/i18n';
import { formatTime } from '@/i18n/format';
import { LANGUAGES } from '@/i18n/languages';
import { useDose } from '@/state/store';
import { ChevronLeft, ChevronRight } from '@/ui/icons';
import { BED_THRESHOLD_MG } from './ui/logic';
import { Segmented } from './ui/Segmented';
import './StatsSheet.css';

type Kind = 'week' | 'month';
const REF_MG = 400;
const ROWS = 30; // lignes de pixels d'une barre
const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

// Une barre : 10 colonnes de pixels dont les 8 du milieu portent la valeur.
const barPath = (mg: number, scale: number) =>
  ditherPath([0, ...Array<number>(8).fill(mg > 0 ? Math.max(mg, scale / ROWS) : 0), 0], { rows: ROWS, yMax: scale, density: 1 });
// Un carré de calendrier : 8 × 8 pixels, densité mg / 400.
const cellPath = (mg: number) => ditherPath(Array<number>(8).fill(8), { rows: 8, yMax: 8, density: Math.min(1, mg / REF_MG), flat: true });
const squarePath = (density: number) => ditherPath(Array<number>(8).fill(8), { rows: 8, yMax: 8, density, flat: true });

const Pixels = ({ d, className, viewBox }: { d: string; className: string; viewBox: string }) => (
  <svg className={className} viewBox={viewBox} aria-hidden="true" shapeRendering="crispEdges"><path d={d} fill="currentColor" /></svg>
);

export function StatsSheet() {
  const { t } = useTranslation();
  const dose = useDose();
  const { intakes, now, settings } = dose;
  const [kind, setKind] = useState<Kind>('week');
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const lang = currentLang();
  const locale = LANGUAGES[lang].locale;

  const todayMs = doseDayOf(now).getTime();
  const days = useMemo(() => periodDays(kind, new Date(todayMs), offset), [kind, todayMs, offset]);
  const stats = useMemo(
    () => days.map((day) => (day.getTime() <= todayMs ? dayStat(intakes, day, settings.bedtime, { halfLifeH: settings.halfLifeH }) : null)),
    [days, intakes, settings.bedtime, settings.halfLifeH, todayMs],
  );
  const past = stats.filter((s): s is DayStat => s !== null);
  const sum = summarize(past, now, BED_THRESHOLD_MG, intakes.length ? intakes.reduce((min, i) => Math.min(min, i.takenAt), Infinity) : null);
  const none = sum.days === 0; // période d'avant la première prise : pas de faux 0 mg

  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const label = (d: Date) => cap(dayFmt.format(d));
  const aria = (d: Date, s: DayStat | null) =>
    s ? t('stats.dayAria', { day: label(d), mg: Math.round(s.mg), bed: Math.round(s.bedMg) }) : t('stats.dayFuture', { day: label(d) });

  const title = (() => {
    if (kind === 'month') return cap(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(days[0]));
    if (offset === 0) return t('stats.thisWeek');
    if (offset === -1) return t('stats.lastWeek');
    const [a, b] = [days[0]!, days[6]!];
    const month = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    return t('stats.range', { from: a.getMonth() === b.getMonth() ? String(a.getDate()) : month.format(a), to: month.format(b) });
  })();

  const choose = (i: number) => setSel((cur) => (cur === days[i]!.getTime() ? null : days[i]!.getTime()));
  const picked = stats[days.findIndex((d) => d.getTime() === sel)] ?? null;
  const switchKind = (k: Kind) => { setKind(k); setOffset(0); setSel(null); };
  const step = (delta: number) => { setOffset(offset + delta); setSel(null); };

  const scale = Math.ceil((Math.max(REF_MG, ...past.map((s) => s.mg)) * 1.15) / 100) * 100;
  const refY = ROWS - (REF_MG / scale) * ROWS - 0.15;
  const refPath = Array.from({ length: 35 }, (_, i) => `M${i * 2} ${refY.toFixed(2)}h1v.3h-1z`).join('');
  const lead = kind === 'month' ? (days[0]!.getDay() + 6) % 7 : 0;
  const lastTime = sum.avgLastMin === null ? '—' : formatTime(new Date(2026, 0, 1, 6, sum.avgLastMin), lang);
  const bedHigh = sum.avgBedMg >= BED_THRESHOLD_MG;

  return <>
    <Segmented label={t('header.stats')} value={kind} onChange={switchKind}
      options={[{ value: 'week', label: t('stats.week') }, { value: 'month', label: t('stats.month') }]} />
    <div className="stats__period">
      <button type="button" className="round-button" aria-label={t(kind === 'week' ? 'stats.prevWeek' : 'stats.prevMonth')} onClick={() => step(-1)}>
        <span className="round-button__disc"><ChevronLeft /></span>
      </button>
      <h3 className="stats__title">{title}</h3>
      <button type="button" className="round-button" aria-label={t(kind === 'week' ? 'stats.nextWeek' : 'stats.nextMonth')}
        aria-disabled={offset === 0} onClick={() => offset < 0 && step(1)}>
        <span className="round-button__disc"><ChevronRight /></span>
      </button>
    </div>

    {kind === 'week' ? <div className="stats__chart">
      <p className="stats__sr">{t('stats.summary', { period: title, days: past.map((s) => aria(s.day, s)).join(' ; ') })}</p>
      <p className="stats__ref"><span className="stats__dash" aria-hidden="true" />{t('stats.refLine')}</p>
      <div className="stats__bars">
        <svg className="stats__refline" viewBox={`0 0 70 ${ROWS}`} aria-hidden="true" shapeRendering="crispEdges"><path d={refPath} fill="currentColor" /></svg>
        {days.map((d, i) => {
          const s = stats[i]!;
          const on = d.getTime() === sel;
          return <button key={d.getTime()} type="button" className="stats__day" data-on={on} disabled={!s} aria-pressed={s ? on : undefined}
            aria-label={aria(d, s)} onClick={() => choose(i)}>
            <Pixels className="stats__bar" viewBox={`0 0 10 ${ROWS}`} d={s ? barPath(s.mg, scale) : ''} />
            <span className="stats__wd" data-today={d.getTime() === todayMs}>{new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(d)}</span>
            <span className="stats__num" data-today={d.getTime() === todayMs}>{d.getDate()}</span>
          </button>;
        })}
      </div>
    </div> : <div className="stats__chart">
      <div className="stats__month">
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d, i) => {
          const s = stats[i]!;
          const on = d.getTime() === sel;
          const isToday = d.getTime() === todayMs;
          return <button key={d.getTime()} type="button" className="stats__cell" data-on={on} data-today={isToday} disabled={!s}
            aria-pressed={s ? on : undefined} aria-label={aria(d, s)} onClick={() => choose(i)}>
            <Pixels className="stats__square" viewBox="0 0 8 8" d={s ? cellPath(s.mg) : ''} />
            <span className="stats__num" data-today={isToday}>{d.getDate()}</span>
          </button>;
        })}
      </div>
      <div className="stats__legend" aria-hidden="true">
        <span>{t('stats.legendLow')}</span>
        {[0.25, 0.6, 1].map((density) => <Pixels key={density} className="stats__square stats__square--legend" viewBox="0 0 8 8" d={squarePath(density)} />)}
        <span>{t('stats.legendHigh')}</span>
      </div>
    </div>}

    <div className="stats__detail" aria-live="polite">
      {picked ? <>
        <strong>{label(picked.day)}</strong>
        <span>{picked.lastAt === null
          ? t('stats.dayNone', { bed: Math.round(picked.bedMg) })
          : t('stats.dayDetail', { mg: Math.round(picked.mg), bed: Math.round(picked.bedMg), time: formatTime(picked.lastAt, lang) })}</span>
        <button type="button" className="text-action" onClick={() => { dose.setDay(picked.day); dose.closeSheets(); }}>{t('stats.openDay')}</button>
      </> : <span>{t('stats.pickDay')}</span>}
    </div>

    <div className="stats__tiles">
      <div><span>{t('stats.avgDay')}</span><strong>{none ? '—' : <>{sum.avgMg} {t('read.unit')}</>}</strong><span>{t('stats.daysCounted', { n: sum.days })}</span></div>
      <div><span>{t('stats.avgBed')}</span><strong>{none ? '—' : t('bed.value', { mg: sum.avgBedMg })}</strong><span>{none ? t('stats.daysCounted', { n: 0 }) : t(bedHigh ? 'bed.zone.high' : 'bed.zone.low')}</span></div>
      <div><span>{t('stats.avgLast')}</span><strong>{lastTime}</strong><span>{t('stats.avgLastSub')}</span></div>
      <div><span>{t('stats.nights')}</span><strong>{none ? '—' : t('stats.nightsValue', { n: sum.nightsAbove, total: sum.days })}</strong><span>{t('stats.nightsSub')}</span></div>
    </div>
    <p className="stats__note">{t('stats.note')}</p>
  </>;
}
