// Contenu de l'image « Partager ma journée » (SPEC §6) : textes et calques de la courbe. Pur.
import type { TFunction } from 'i18next';
import { ditherPath, gridLines, nowColumn, pixel, topLinePath, yMax } from '@/chart/dither';
import type { Intake, Params } from '@/engine/types';
import { formatApproxMg, formatHour, formatNumber, formatTime } from '@/i18n/format';
import { LANGUAGES, type Lang } from '@/i18n/languages';
import { BED_THRESHOLD_MG } from '@/sheets/ui/logic';
import { dayModel } from '@/state/dayModel';

export const SHARE_COLS = 96;
export const SHARE_ROWS = 36;
/** Repère EFSA journalier de l'adulte (SCIENCE.md). */
export const EFSA_DAY_MG = 400;
// fenêtre 6h → 2h, comme l'axe de l'écran
const HOURS = [6, 10, 14, 18, 22, 2];

export type ShareInput = { intakes: readonly Intake[]; params: Params; day: Date; bedtime: string; now: number };

export type ShareContent = {
  name: string;
  label: string;
  total: string;
  unit: string;
  count: string;
  bed: string;
  zone: string;
  efsa: string | null;
  /** Heure de la tête de lecture, aujourd'hui seulement. */
  now: string | null;
  /** Colonne de la tête de lecture (split passé / projection). */
  nowCol: number | null;
  axis: string[];
  footer: string;
  scale: { label: string; row: number }[];
  paths: { grid: string; past: string; future: string; rim: string; line: string; bed: string; now: string };
};

export function shareContent({ intakes, params, day, bedtime, now }: ShareInput, t: TFunction, lang: Lang): ShareContent {
  const cols = SHARE_COLS;
  const rows = SHARE_ROWS;
  const m = dayModel(intakes, params, day, bedtime, now, cols);
  const max = yMax(Math.max(0, ...m.values));
  const split = m.nowCol === null ? cols : Math.max(1, Math.ceil(m.nowCol));
  const total = m.dayIntakes.reduce((sum, i) => sum + i.mg, 0);
  const last = m.dayIntakes[0];
  const date = new Intl.DateTimeFormat(LANGUAGES[lang].locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(day);
  const lines = gridLines(rows, max);
  let grid = '';
  for (const { y } of lines) for (let i = 0; i < cols; i += 2) grid += pixel(i, y);
  let bed = '';
  if (m.bedCol !== null && m.bedCol < cols) for (let y = 0; y < rows; y += 2) bed += `M${m.bedCol} ${y}h.3v1h-.3z`;
  return {
    name: t('app.name'),
    label: t(m.isToday ? 'share.totalToday' : 'share.totalPast', { date }),
    total: formatNumber(Math.round(total), lang),
    unit: t('read.unit'),
    count: t('share.count', { n: m.dayIntakes.length, time: last ? formatTime(last.takenAt, lang) : '' }),
    bed: t('share.bed', { value: formatApproxMg(m.bedMg, t), time: formatTime(m.bedAt, lang) }),
    zone: t(Math.round(m.bedMg) >= BED_THRESHOLD_MG ? 'bed.zone.high' : 'bed.zone.low'),
    efsa: total > EFSA_DAY_MG ? t('share.efsa') : null,
    now: m.isToday ? formatTime(now, lang) : null,
    nowCol: m.isToday ? split : null,
    axis: HOURS.map((h) => formatHour(new Date(2026, 0, 15, h), lang)),
    footer: t('share.footer'),
    scale: lines.map(({ mg, y }) => ({ label: `${mg} ${t('read.unit')}`, row: y })),
    paths: {
      grid,
      past: ditherPath(m.values, { rows, yMax: max, density: 1, dust: true, toCol: split }),
      future: ditherPath(m.values, { rows, yMax: max, density: 0.6, dust: true, fromCol: split }),
      rim: topLinePath(m.values, rows, max, 0, split, 1, 1) + topLinePath(m.values, rows, max, split, cols, 2, 1),
      line: topLinePath(m.values, rows, max, 0, split) + topLinePath(m.values, rows, max, split, cols, 2),
      bed,
      now: m.isToday ? nowColumn(split - 1, cols, rows) : '',
    },
  };
}

/** `tadose-AAAA-MM-JJ.png`, le jour affiché. */
export function shareFileName(day: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `tadose-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.png`;
}
