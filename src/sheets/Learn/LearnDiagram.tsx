import { useEffect, useRef } from 'react';
import { useTranslation } from '@/i18n';
import { useDose } from '@/state/store';
import { diagramAt, diagramStill, FRAME_MS } from './diagram';
import './LearnDiagram.css';

const STILL = diagramStill();

export function LearnDiagram({ hours }: { hours: number }) {
  const { t } = useTranslation();
  const active = useDose().sheets.at(-1) === 'learn';
  const blood = useRef<SVGPathElement>(null);
  const fade = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (!active) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let last = -1;
    let started = 0;
    const draw = (time: number) => {
      const frame = Math.floor((time - started) / FRAME_MS);
      if (frame !== last) {
        last = frame;
        const image = diagramAt(2600 + frame * FRAME_MS);
        blood.current?.setAttribute('d', image.blood);
        fade.current?.setAttribute('d', image.fade);
      }
      raf = requestAnimationFrame(draw);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      if (motion.matches) {
        blood.current?.setAttribute('d', STILL.blood);
        fade.current?.setAttribute('d', STILL.fade);
      } else if (!document.hidden) {
        last = -1;
        started = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [active]);

  return (
    <figure className="learn-diagram">
      <svg role="img" aria-label={t('learn.diagram.aria', { hours })} viewBox="0 0 96 30" shapeRendering="crispEdges">
        <path d={STILL.cup} fill="var(--muted)" />
        <path ref={blood} d={STILL.blood} fill="var(--past)" />
        <path ref={fade} d={STILL.fade} fill="var(--fut)" />
      </svg>
      <div className="learn-diagram__legend" aria-hidden="true">
        <span>{t('learn.diagram.drink')}</span>
        <span>{t('learn.diagram.blood')}</span>
        <span>{t('learn.diagram.half', { hours })}</span>
      </div>
    </figure>
  );
}
