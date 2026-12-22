import { useTranslation } from '@/i18n';
import { currentLang } from '@/i18n';
import { formatNumber, formatTime } from '@/i18n/format';
import { Pictogram } from '@/brand/Pictogram';
import { ChevronSmall } from '@/ui/icons';
import { usePop } from '@/ui/usePop';
import { useRef } from 'react';
import type { Intake } from '@/storage/types';
import './RecentIntakes.css';

type Props = { intakes: Intake[]; rows: number; total: number; fresh: boolean; onOpenJournal: () => void; onEdit: (intake: Intake) => void; onExample?: () => void; example: boolean };

export function RecentIntakes({ intakes, rows, total, fresh, onOpenJournal, onEdit, onExample, example }: Props) {
  const { t } = useTranslation();
  const lang = currentLang();
  const count = useRef<HTMLSpanElement>(null);
  usePop(count, fresh, total);
  return (
    <section className="recent" aria-labelledby="recent-title">
      <div className="recent__head">
        <h2 id="recent-title" className="recent__title">{t('intakes.title')}</h2>
        {!example && (
          <button type="button" className="recent__all" onClick={onOpenJournal}>
            {t('intakes.seeAll')}
            <span ref={count} className={fresh ? 'recent__count recent__count--fresh' : 'recent__count'} aria-label={t('intakes.count', { n: total })}>
              {total}
            </span>
            <ChevronSmall />
          </button>
        )}
      </div>
      {/* hauteur fixe : autant de lignes que prévu, la liste vide en garde deux au plus */}
      <div className="recent__list card" style={{ '--rows': intakes.length ? Math.min(rows, intakes.length) : Math.min(rows, 2) } as React.CSSProperties}>
        {intakes.length === 0 ? (
          <div className="recent__empty">
            {/* la seconde phrase cède la place au bouton dans une liste étroite ou basse (CSS) */}
            <p>{t('intakes.empty')}{!example && <span className="recent__start"> {t('intakes.start')}</span>}</p>
            {onExample && <button type="button" className="text-action recent__example" onClick={onExample}>{t('example.open')}</button>}
          </div>
        ) : (
          intakes.map((i) => {
            const time = formatTime(i.takenAt, lang);
            return (
              <button
                key={i.id}
                type="button"
                className="recent__row"
                aria-label={t(example ? 'example.rowAria' : 'intakes.rowAria', { drink: i.name, mg: formatNumber(i.mg, lang), time })}
                onClick={() => onEdit(i)}
              >
                <span className="recent__picto"><Pictogram id={i.drinkId} size={20} /></span>
                <span className="recent__text">
                  <span className="recent__name">{i.name}</span>
                  <span className="recent__time">{time}</span>
                </span>
                <span className="recent__mg">{t('drink.quantity', { mg: formatNumber(i.mg, lang) })}</span>
                {!example && <span className="recent__chevron"><ChevronSmall /></span>}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
