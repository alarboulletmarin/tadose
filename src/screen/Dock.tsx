import { useEffect, useRef } from 'react';
import { useTranslation, currentLang } from '@/i18n';
import { formatNumber, formatTime } from '@/i18n/format';
import { useDrinkDrag } from '@/chart/useDrinkDrag';
import { Pictogram } from '@/brand/Pictogram';
import { drinkShortName, findDrink } from '@/data/beverages';
import type { CustomDrink } from '@/data/customDrinks';
import { Clock, Plus } from '@/ui/icons';
import { usePop } from '@/ui/usePop';
import { armFlight } from '@/fx/arrival';
import './Dock.css';

type Props = {
  shortcuts: readonly string[];
  drinks: readonly CustomDrink[];
  counts: Record<string, number>;
  bump: string | null;
  onAdd: (drinkId: string) => void;
  onLongPress: (slot: number) => void;
  onMore: () => void;
  pickedAt: number | null;
  onNow: () => void;
};

export const LONG_PRESS_MS = 550;
export const badgeLabel = (n: number) => (n > 9 ? '9+' : String(n));

export function Dock({ shortcuts, drinks, counts, bump, onAdd, onLongPress, onMore, pickedAt, onNow }: Props) {
  const { t } = useTranslation();
  const timer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const { handlers, abort, swallowsClick } = useDrinkDrag();
  const cancel = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };

  // minuteur d'appui long nettoyé au démontage
  useEffect(() => cancel, []);

  return (
    <nav className="dock" aria-label={t('dock.label')}>
      {pickedAt !== null && (
        <div className="dock__band">
          <Clock />
          <span>{t('dock.addAt', { time: formatTime(pickedAt, currentLang()) })}</span>
          <button type="button" className="dock__now" onClick={onNow}>
            {t('read.now')}
          </button>
        </div>
      )}
      {shortcuts.map((id, slot) => {
        const drink = findDrink(id, drinks);
        if (!drink) return null;
        const short = drinkShortName(id, drinks, t);
        const n = counts[id] ?? 0;
        return (
          <button
            key={slot}
            type="button"
            className="dock__shortcut"
            aria-label={t('dock.shortcutAria', { short, n, mg: formatNumber(drink.mg, currentLang()) })}
            data-drink={id}
            {...handlers}
            onPointerMove={(e) => {
              if (handlers.onPointerMove(e)) cancel();
            }}
            onPointerDown={(e) => {
              longPressed.current = false;
              cancel();
              handlers.onPointerDown(e);
              if (!e.isPrimary || e.button !== 0) return;
              timer.current = window.setTimeout(() => {
                longPressed.current = true;
                abort(); // l'appui long a gagné : plus de glissement
                navigator.vibrate?.(8);
                onLongPress(slot);
              }, LONG_PRESS_MS);
            }}
            onPointerUp={(e) => {
              cancel();
              handlers.onPointerUp(e);
            }}
            onPointerLeave={cancel}
            onPointerCancel={() => {
              cancel();
              handlers.onPointerCancel();
            }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              if (longPressed.current || swallowsClick(e)) return;
              // toucher ou clic seulement : au clavier (detail 0), pas de vol
              if (e.detail > 0) armFlight(id, e.currentTarget);
              onAdd(id);
            }}
          >
            <Pictogram id={id} size={16} />
            <span className="dock__name">{short}</span>
            <span className="dock__mg">{t('dock.quantity', { mg: formatNumber(drink.mg, currentLang()) })}</span>
            {n > 0 && (
              <Badge n={n} pop={bump === id} label={t('dock.badge', { n })} />
            )}
          </button>
        );
      })}
      <button type="button" className="dock__more" aria-label={t('dock.more')} onClick={onMore}>
        <Plus />
      </button>
    </nav>
  );
}

function Badge({ n, pop, label }: { n: number; pop: boolean; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  usePop(ref, pop, n);
  return (
    <span ref={ref} className="dock__badge" aria-label={label}>
      {badgeLabel(n)}
    </span>
  );
}
