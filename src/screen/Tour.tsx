import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/i18n';
import { useDose } from '@/state/store';
import { focusables } from '@/sheets/focus';
import { useLayout } from '@/ui/useLayout';
import './Tour.css';

const TARGETS = ['.chart-card', '.add-panel, .screen > .dock', '.chart-card__plot', '.bed-row', '.header'];
const GAP = 12;

function roundedRect(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

export function Tour({ step }: { step: number }) {
  const { t } = useTranslation();
  const layout = useLayout();
  const { setTourStep, finishTour, canExample, openExample } = useDose();
  const card = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const outline = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const origin = document.activeElement;
    return () => {
      const fallback = document.querySelector<HTMLElement>('.header__actions button:last-child');
      (origin instanceof HTMLElement && origin.isConnected ? origin : fallback)?.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(TARGETS[step]!);
    const panel = card.current;
    if (!el || !panel) return;
    target.current = el;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const w = innerWidth;
      const h = innerHeight;
      const x = Math.max(2, box.left - 4);
      const y = Math.max(2, box.top - 4);
      const width = Math.min(w - 2, box.right + 4) - x;
      const height = Math.min(h - 2, box.bottom + 4) - y;
      const hole = roundedRect(x, y, width, height, 16);
      veil.current!.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z ${hole}")`;
      outline.current!.style.clipPath = `path(evenodd, "${roundedRect(x - 2, y - 2, width + 4, height + 4, 18)} ${hole}")`;
      const above = y - GAP - 12;
      const below = h - y - height - GAP - 12;
      // téléphone couché : une carte un peu plus étroite tient à côté de la zone plutôt que dessus
      const beside = Math.max(x, w - x - width) - 24;
      const cardWidth = Math.min(358, w - 24, Math.max(above, below) < 260 && beside >= 280 ? beside : Infinity);
      panel.style.width = `${cardWidth}px`;
      let left = Math.max(12, Math.min(x, w - cardWidth - 12));
      let top: number;
      let available: number;
      // hauteur naturelle de la carte, sans plafond
      panel.style.maxHeight = '';
      const needed = Math.min(260, panel.scrollHeight);
      // plus petite carte utile : tête, titre et pied entiers, deux lignes de texte qui défilent
      const minimum = panel.scrollHeight - panel.querySelector('p')!.scrollHeight + 32;
      if (Math.max(above, below) < needed && x >= cardWidth + 24) {
        left = x - cardWidth - GAP;
        top = 12;
        available = h - 24;
      } else if (Math.max(above, below) < needed && w - x - width >= cardWidth + 24) {
        left = x + width + GAP;
        top = 12;
        available = h - 24;
      } else {
        const under = below >= above;
        available = Math.max(above, below);
        panel.style.maxHeight = `${available}px`;
        top = under ? y + height + GAP : y - GAP - panel.getBoundingClientRect().height;
      }
      available = Math.max(available, Math.min(minimum, h - 24));
      panel.style.maxHeight = `${available}px`;
      // dernier recours (paysage bas) : la carte reste entière à l'écran, quitte à mordre sur la zone
      top = Math.max(12, Math.min(top, h - 12 - panel.getBoundingClientRect().height));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    measure();
    panel.focus({ preventScroll: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(panel);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [step, t, layout]);

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour();
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target instanceof Element && e.target.matches('input, select, textarea, [contenteditable="true"]'))) {
        e.preventDefault();
        if (e.key === 'ArrowRight') {
          if (step === 4) finishTour();
          else setTourStep(step + 1);
        } else setTourStep(Math.max(0, step - 1));
      } else if (e.key === 'Tab' && card.current && target.current) {
        const zone = target.current;
        const list = [...(zone.matches('button, input, [tabindex="0"]') ? [zone] : []), ...focusables(zone), ...focusables(card.current)];
        const index = list.indexOf(document.activeElement as HTMLElement);
        const next = index < 0 ? (e.shiftKey ? list.length - 1 : 0) : (index + (e.shiftKey ? -1 : 1) + list.length) % list.length;
        e.preventDefault();
        list[next]?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [step, setTourStep, finishTour]);

  return createPortal(
    <div className="tour" data-step={step + 1}>
      <div className="tour__veil" ref={veil} aria-hidden="true" />
      <div className="tour__outline" ref={outline} aria-hidden="true" />
      <div className="tour__card" ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-description" tabIndex={-1}>
        <div className="tour__head">
          <span>{t('tour.step', { n: step + 1, total: 5 })}</span>
          <button type="button" className="tour__skip" onClick={finishTour}>{t('tour.skip')}</button>
        </div>
        <h2 id="tour-title">{t(`tour.${step + 1}.title`)}</h2>
        <p id="tour-description" tabIndex={0}>{t(layout === 'desktop' && step === 2 ? 'tour.3.textDesktop' : `tour.${step + 1}.text`)}</p>
        <div className="tour__footer">
          <span className="tour__progress" aria-hidden="true">
            {TARGETS.map((_, i) => <span key={i} data-active={i === step || undefined} />)}
          </span>
          <div className="tour__actions">
            {step === 0 && canExample && <button type="button" onClick={openExample}>{t('example.open')}</button>}
            {step > 0 && <button type="button" onClick={() => setTourStep(step - 1)}>{t('tour.prev')}</button>}
            <button type="button" className="tour__next" onClick={() => step === 4 ? finishTour() : setTourStep(step + 1)}>{t(step === 4 ? 'tour.done' : 'tour.next')}</button>
          </div>
        </div>
      </div>
    </div>, document.body,
  );
}
