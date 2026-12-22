import { useTranslation, currentLang } from '@/i18n';
import { formatMg, formatTime } from '@/i18n/format';
import { LAST_ID, exampleIntakes } from '@/state/example';
import { useDose } from '@/state/store';
import './ExampleBar.css';

/** À la place du dock dans l'exemple : retirer le dernier espresso, le remettre. */
export function ExampleBar({ bedMg, desktop }: { bedMg: number; desktop: boolean }) {
  const { t } = useTranslation();
  const dose = useDose();
  const present = dose.intakes.find((i) => i.id === LAST_ID);
  const last = present ?? exampleIntakes(dose.day, t).find((i) => i.id === LAST_ID)!;
  const time = formatTime(last.takenAt, currentLang());
  const bar = (
    <div className="example-bar">
      <p role="status">{present ? t('example.with', { mg: formatMg(bedMg) }) : t('example.without', { mg: formatMg(bedMg), time })}</p>
      <button type="button" onClick={() => (present ? dose.removeIntakes([last.id]) : dose.restoreIntakes([last]))}>
        {present ? t('example.remove', { time }) : t('example.restore')}
      </button>
    </div>
  );
  if (!desktop) return bar;
  return (
    <aside className="add-panel card" aria-labelledby="example-panel-title">
      <div className="add-panel__head"><h2 id="example-panel-title">{t('example.title')}</h2></div>
      <p className="example-bar__intro">{t('example.panel')}</p>
      {bar}
    </aside>
  );
}
