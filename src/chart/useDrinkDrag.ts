// Glisser une boisson jusqu'à la courbe avec les Pointer Events : le drag HTML n'existe pas au doigt.
import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { useDose } from '@/state/store';
import { getDraft, setDraft } from '@/state/addDraft';
import { useAddDrink } from '@/state/useAddDrink';
import { dropTime, exploreBounds } from './pick';
import { dismissAll } from '@/toast';

const THRESHOLD = 8;

function timeUnder(x: number, y: number, day: Date): number | null {
  // la feuille ouverte masque le graphique : on ne lâche pas « à travers » elle
  const sheet = document.querySelector('.sheet-host[data-open] .sheet')?.getBoundingClientRect();
  if (sheet && y >= sheet.top && x >= sheet.left && x <= sheet.right) return null;
  const chart = document.querySelector('[data-drop-chart]');
  return chart ? dropTime(x, y, chart.getBoundingClientRect(), exploreBounds(day)) : null;
}

/** La source porte `data-drink`. */
export function useDrinkDrag() {
  const dose = useDose();
  const add = useAddDrink();
  // scroll : la rangée qui défile sous le doigt, et l'origine de ce défilement
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    on: boolean;
    scroll: { row: HTMLElement; x: number; left: number } | null;
  } | null>(null);
  const dragged = useRef(false);
  const unlisten = useRef<(() => void) | null>(null);

  const end = () => {
    unlisten.current?.();
    unlisten.current = null;
    if (press.current?.on) setDraft({ drag: null });
    press.current = null;
    document.querySelector('.sheet-host[data-away]')?.removeAttribute('data-away');
  };
  const endRef = useRef(end);
  useEffect(() => {
    endRef.current = end;
  });
  useEffect(() => () => endRef.current(), []);

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary || e.button !== 0) return;
      dragged.current = false;
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, scroll: null };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    /** Vrai tant qu'on glisse. */
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      const drinkId = e.currentTarget.dataset.drink;
      if (!p || p.id !== e.pointerId || !drinkId) return false;
      if (!p.on) {
        // touch-action: none sur la source : le navigateur ne reprend jamais le geste, la rangée défile ici
        if (p.scroll) {
          const r = p.scroll.row.getBoundingClientRect();
          if (e.clientY >= r.top && e.clientY <= r.bottom) {
            p.scroll.row.scrollLeft = p.scroll.left - (e.clientX - p.scroll.x);
            return false;
          }
          // le doigt sort de la rangée : la boisson part vers la courbe
        } else {
          const dx = e.clientX - p.x;
          if (Math.hypot(dx, e.clientY - p.y) < THRESHOLD) return false;
          const row = e.currentTarget.parentElement;
          if (e.pointerType !== 'mouse' && row && row.scrollWidth > row.clientWidth && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
            p.scroll = { row, x: e.clientX, left: row.scrollLeft };
            dragged.current = true; // le clic qui suit ne coche pas
            return false;
          }
        }
        p.on = true;
        dragged.current = true;
        dismissAll();
        // la feuille ouverte s'efface pour montrer la courbe ; elle revient si le geste est abandonné
        document.querySelector('.sheet-host[data-open]')?.setAttribute('data-away', '');
        // Échap ou perte de focus : le geste est abandonné
        const onKey = (k: KeyboardEvent) => {
          if (k.key !== 'Escape') return;
          k.preventDefault();
          endRef.current();
        };
        const onBlur = () => endRef.current();
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('blur', onBlur);
        unlisten.current = () => {
          window.removeEventListener('keydown', onKey, true);
          window.removeEventListener('blur', onBlur);
        };
      }
      // le pictogramme suit le doigt sans passer par React ; on ne re-rend la carte que si l'heure change (pas de 15 min)
      const at = timeUnder(e.clientX, e.clientY, dose.day);
      const prev = getDraft().drag;
      const follower = document.querySelector<HTMLElement>('.explore__follower');
      if (follower && prev && prev.drinkId === drinkId && prev.at === at) {
        follower.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        prev.x = e.clientX;
        prev.y = e.clientY;
      } else setDraft({ drag: { drinkId, x: e.clientX, y: e.clientY, at } });
      return true;
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      const drinkId = e.currentTarget.dataset.drink;
      if (!p || p.id !== e.pointerId || !drinkId) return;
      const at = p.on ? timeUnder(e.clientX, e.clientY, dose.day) : null;
      end();
      if (at === null) return;
      add(drinkId, at);
      setDraft({ at: null });
      dose.closeSheets();
    },
    onPointerCancel: end,
    onLostPointerCapture: end,
  };

  /** Le clic qui suit un glissement ne doit rien faire (detail 0 : clavier). */
  const swallowsClick = (e: MouseEvent) => e.detail !== 0 && dragged.current;

  return { handlers, abort: end, swallowsClick };
}
