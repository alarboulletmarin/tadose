import { memo, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '@/i18n';
import { focusables, trapTarget } from './focus';
import { isDrag, shouldClose } from './gesture';
import { backLabelKey, HEIGHTS, scrimFor, type SheetId, type SheetStack } from './sheetStack';
import './SheetHost.css';

export interface SheetView {
  title: string;
  content: ReactNode;
  icon?: ReactNode;
}

export interface SheetHostProps {
  stack: SheetStack;
  onBack: () => void;
  onCloseAll: () => void;
  render: (id: SheetId) => SheetView;
  layout: 'mobile' | 'tablet' | 'desktop';
}

// Pendant la fermeture, on garde le dernier rendu : la donnée affichée peut déjà avoir disparu.
const Frozen = memo(
  ({ children }: { frozen: boolean; children: ReactNode }) => children,
  (_, next) => next.frozen,
);

export function SheetHost({ stack, onBack, onCloseAll, render, layout }: SheetHostProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y0: number; t0: number; on: boolean } | null>(null);

  const open = stack.length > 0;
  // dernière pile non vide (affichée pendant la fermeture) et numéro d'ouverture (contenu neuf à chaque fois)
  const [last, setLast] = useState({ stack, open, count: 0 });
  if (last.open !== open || (open && last.stack !== stack)) {
    setLast({ stack: open ? stack : last.stack, open, count: last.count + (open && !last.open ? 1 : 0) });
  }
  const shown = open ? stack : last.stack;
  const top = shown.at(-1);
  const prev = shown.at(-2);

  // fond inerte, puis focus rendu à l'origine. Le focus se rend dans le corps de l'effet (open
  // repassé à false), pas dans le cleanup : React restaure après la phase de mutation l'élément
  // qui avait le focus avant le commit, ce qui annulait un focus() posé dans le cleanup.
  const origin = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!open) {
      origin.current?.focus({ preventScroll: true });
      origin.current = null;
      return;
    }
    origin.current = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    root?.setAttribute('aria-hidden', 'true');
    drag.current = null;
    panel.current?.removeAttribute('style');
    return () => {
      root?.removeAttribute('inert');
      root?.removeAttribute('aria-hidden');
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !top) return;
    panel.current?.style.setProperty('--sheet-h', `${HEIGHTS[top]}px`);
    // le contenu vient d'être remplacé : le bouton focalisé n'existe plus
    panel.current?.focus({ preventScroll: true });
  }, [open, top, stack.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const el = panel.current;
      if (!el || e.defaultPrevented || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (stack.length > 1) onBack();
        else onCloseAll();
      } else if (e.key === 'Tab') {
        const list = focusables(el);
        const target = trapTarget(list.length, list.indexOf(document.activeElement as HTMLElement), e.shiftKey);
        if (!target) return;
        e.preventDefault();
        (target === 'panel' ? el : list.at(target === 'first' ? 0 : -1))?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, stack.length, onBack, onCloseAll]);

  const settle = () => {
    drag.current = null;
    panel.current?.style.removeProperty('transform');
    panel.current?.style.removeProperty('transition');
    panel.current?.style.removeProperty('will-change');
  };

  const onPointerDown = (e: PointerEvent) => {
    if (layout === 'desktop' || !e.isPrimary || e.button !== 0) return;
    drag.current = { id: e.pointerId, y0: e.clientY, t0: e.timeStamp, on: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // souris relâchée hors de l'en-tête avant la capture
    if (e.buttons === 0) return settle();
    const dy = e.clientY - d.y0;
    if (!d.on) {
      if (dy <= -6) drag.current = null;
      if (!isDrag(dy)) return;
      d.on = true;
      e.currentTarget.setPointerCapture(d.id);
      // geste direct : pas de transition, will-change le temps du geste seulement
      if (panel.current) {
        panel.current.style.transition = 'none';
        panel.current.style.willChange = 'transform';
      }
    }
    if (panel.current) panel.current.style.transform = `translate3d(0, ${Math.max(0, dy)}px, 0)`;
  };

  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - d.y0);
    const close =
      d.on &&
      shouldClose({ dy, height: panel.current?.offsetHeight ?? 0, velocity: dy / Math.max(1, e.timeStamp - d.t0) });
    settle();
    if (close) {
      navigator.vibrate?.(8);
      onCloseAll();
    }
  };

  const view = open && top ? render(top) : null;
  const back = prev ? t(backLabelKey(prev)) : null;

  return createPortal(
    <div
      className="sheet-host"
      data-open={open || undefined}
      data-layout={layout}
      data-scrim={top && scrimFor(top)}
    >
      <div className="sheet-host__scrim" aria-hidden="true" onClick={onCloseAll} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        {top && (
          <Frozen key={`${last.count}-${shown.length}-${top}`} frozen={!open}>
            <header
              className="sheet__header"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={settle}
            >
              {layout !== 'desktop' && <div className="sheet__grabber" aria-hidden="true" />}
              <div className="sheet__bar">
                {back !== null && (
                  <button type="button" className="sheet__back" aria-label={t('sheet.back', { to: back })} onClick={onBack}>
                    <svg width="9" height="14" viewBox="0 0 9 14" aria-hidden="true">
                      <path d="M7.5 1.5 2 7l5.5 5.5" />
                    </svg>
                    {back}
                  </button>
                )}
                {view?.icon && (
                  <span className="sheet__icon" aria-hidden="true">
                    {view.icon}
                  </span>
                )}
                <h2 id={titleId} className={back === null ? 'sheet__title' : 'sheet__title sheet__title--back'}>
                  {view?.title}
                </h2>
                <button type="button" className="sheet__close" aria-label={t('sheet.close')} onClick={onCloseAll}>
                  <span>
                    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                      <path d="m1 1 8 8M9 1 1 9" />
                    </svg>
                  </span>
                </button>
              </div>
            </header>
            <div className="sheet__body">{view?.content}</div>
          </Frozen>
        )}
      </div>
    </div>,
    document.body,
  );
}
