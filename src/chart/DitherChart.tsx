import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useTranslation } from '../i18n';
import { ditherPath, gridLines, nowColumn, pixel, topLinePath } from './dither';
import { reducedMotion, freshArrival, reportGeometry } from '@/fx/arrival';
import { CURVE_DELAY_MS, SHIVER_MS, shiverSeed } from '@/fx/flight';
import { useAnimatedValues } from './useAnimatedValues';
import './DitherChart.css';

/** Lignes réservées sous la courbe (repères de prise), comme dans le prototype. */
export const FOOT_ROWS = 3;

type Props = {
  cols: number;
  rows: number;
  values: readonly number[];
  nowCol: number | null;
  ghostValues?: readonly number[];
  yMax: number;
  bedCol: number | null;
  label: string;
  /** Calques SVG en coordonnées de cellule, viewBox 0 0 cols rows+FOOT_ROWS. */
  children?: ReactNode;
};

export function DitherChart({ cols, rows, values, nowCol, ghostValues, yMax, bedCol, label, children }: Props) {
  const { t } = useTranslation();
  const root = useRef<HTMLDivElement>(null);
  const gridPath = useRef<SVGPathElement>(null);
  const pastPath = useRef<SVGPathElement>(null);
  const futurePath = useRef<SVGPathElement>(null);
  const linePath = useRef<SVGPathElement>(null);
  const rimPath = useRef<SVGPathElement>(null);
  const ghostPath = useRef<SVGPathElement>(null);
  const ghostLinePath = useRef<SVGPathElement>(null);
  const hasGhost = ghostValues !== undefined;
  const svg = useRef<SVGSVGElement>(null);
  // début du frisson (performance.now) ; null au repos
  const shiver = useRef<number | null>(null);
  const wait = useRef(0);
  const split = nowCol === null ? cols : Math.max(0, Math.min(cols, Math.ceil(nowCol)));
  const lines = gridLines(rows, yMax);
  const mgKey = lines.map((l) => l.mg).join();
  // affichage courant et props lues par la boucle d'animation : le morphing n'ouvre aucun rendu React
  const cur = useRef({ shown: values, max: yMax, ghost: ghostValues ?? values });
  const props = useRef({ rows, cols, split, mgs: lines.map((l) => l.mg), ghost: ghostValues !== undefined });
  useLayoutEffect(() => {
    props.current = { rows, cols, split, mgs: lines.map((l) => l.mg), ghost: hasGhost };
  });

  // les `d` des calques animés sont écrits ici et jamais par React, qui ne les écrase donc pas
  const paint = (overlayOnly = false) => {
    const { shown, max, ghost } = cur.current;
    const { rows, cols, split, mgs, ghost: withGhost } = props.current;
    const t = shiver.current === null ? null : performance.now() - shiver.current;
    const seed = t !== null && t < SHIVER_MS ? (c: number, r: number) => shiverSeed(c, r, t) : undefined;
    const set = (ref: { current: SVGPathElement | null }, d: string) => ref.current?.setAttribute('d', d);
    // même formule que gridLines, mais sur le maximum affiché : repères et libellés suivent le morphing
    const gridY = (mg: number) => rows - 1 - Math.round((mg / max) * rows);
    if (!overlayOnly) {
      let grid = '';
      for (const mg of mgs) {
        const y = gridY(mg);
        if (y >= 0) for (let i = 0; i < cols; i += 2) grid += pixel(i, y);
      }
      set(gridPath, grid);
      set(pastPath, ditherPath(shown, { rows, yMax: max, density: 1, dust: true, toCol: split, seed }));
      set(futurePath, ditherPath(shown, { rows, yMax: max, density: 0.6, dust: true, fromCol: split, seed }));
      set(rimPath, topLinePath(shown, rows, max, 0, split, 1, 1) + topLinePath(shown, rows, max, split, cols, 2, 1));
      set(linePath, topLinePath(shown, rows, max, 0, split) + topLinePath(shown, rows, max, split, cols, 2));
      for (const el of root.current?.querySelectorAll<HTMLElement>('.dither-chart__scale') ?? []) {
        const y = gridY(Number(el.dataset.mg));
        el.style.top = `${(Math.max(0, y) / (rows + FOOT_ROWS)) * 100}%`;
        el.style.opacity = y < 0 ? '0' : '';
      }
    }
    if (!withGhost) return;
    set(ghostPath, ditherPath(ghost, { rows, yMax: max, density: 0.34, base: shown, flat: true }));
    // le trait de l'aperçu n'existe que là où il dépasse la courbe
    set(ghostLinePath, topLinePath(ghost.map((v, i) => (Math.floor((v / max) * rows) > Math.floor((shown[i]! / max) * rows) ? v : 0)), rows, max, 0, cols, 2));
  };
  // une prise vient d'arriver : cibles du vol (anciennes et nouvelles valeurs connues) et départ du frisson
  const valuesKey = [...values, yMax].join();
  useLayoutEffect(() => {
    wait.current = 0;
    const a = freshArrival();
    if (!a) return;
    a.used = true;
    if (reducedMotion()) return;
    shiver.current = a.t0;
    const box = svg.current?.getBoundingClientRect();
    if (a.icon && box && cols) {
      wait.current = CURVE_DELAY_MS;
      reportGeometry(a, { from: cur.current.shown, to: values, yMax, rows, x: box.left, y: box.top, cell: box.width / cols });
    }
    let id = requestAnimationFrame(function tick() {
      paint();
      if (performance.now() - a.t0 < SHIVER_MS) id = requestAnimationFrame(tick);
      else shiver.current = null;
    });
    return () => {
      cancelAnimationFrame(id);
      shiver.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relancé par le contenu des valeurs seulement
  }, [valuesKey]);
  // la courbe et son maximum bougent ensemble (une seule boucle)
  useAnimatedValues([...values, yMax], (v) => {
    cur.current = { ...cur.current, shown: v.slice(0, -1), max: v.at(-1)! };
    paint();
  }, { wait });
  // l'aperçu part de la courbe et s'en détache, puis suit le doigt sans transition (une transition par pas de 15 min saccade)
  useAnimatedValues(ghostValues ?? values, (v) => {
    cur.current = { ...cur.current, ghost: v };
    paint(true);
  }, { jumpWhileMoving: true });
  // ce que le morphing ne couvre pas : taille, instant présent, repères, apparition de l'aperçu
  useLayoutEffect(() => paint(), [rows, cols, split, mgKey, hasGhost]);

  // la trame ne change pas quand seul l'aperçu bouge : on ne la recalcule pas
  const bed = useMemo(() => {
    let d = '';
    if (bedCol !== null && bedCol >= 0 && bedCol < cols) for (let y = 0; y < rows; y += 2) d += `M${bedCol} ${y}h.3v1h-.3z`;
    return d;
  }, [rows, cols, bedCol]);
  const viewBox = `0 0 ${cols} ${rows + FOOT_ROWS}`;

  return (
    <div className="dither-chart" ref={root}>
      <svg ref={svg} viewBox={viewBox} shapeRendering="crispEdges" role="img" aria-label={label}>
        <path className="dither-chart__grid" ref={gridPath} />
        <path className="dither-chart__past" ref={pastPath} />
        <path className="dither-chart__future" ref={futurePath} />
        <path className="dither-chart__rim" ref={rimPath} />
        <path className="dither-chart__line" ref={linePath} />
        <path className="dither-chart__bed" d={bed} />
        {nowCol !== null && nowCol >= 0 && nowCol <= cols && <path className="dither-chart__now" d={nowColumn(nowCol, cols, rows)} />}
      </svg>
      {/* calque à part : l'aperçu et les repères bougent sans faire redessiner la trame */}
      <svg className="dither-chart__overlay" viewBox={viewBox} shapeRendering="crispEdges" aria-hidden={children ? undefined : true}>
        {hasGhost && <path className="dither-chart__ghost" ref={ghostPath} />}
        {hasGhost && <path className="dither-chart__ghost" ref={ghostLinePath} />}
        {children}
      </svg>
      {lines.map(({ mg }) => (
        <span key={mg} className="dither-chart__scale" data-mg={mg} aria-hidden="true">
          {mg} {t('read.unit')}
        </span>
      ))}
    </div>
  );
}
