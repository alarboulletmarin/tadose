import { useTranslation } from '@/i18n';
import { currentLang, } from '@/i18n';
import { formatTime, formatApproxMg } from '@/i18n/format';
import { Moon, ChevronSmall } from '@/ui/icons';
import './BedRow.css';

export const BED_THRESHOLD_MG = 100;

export function BedRow({ bedAt, bedMg, onOpen }: { bedAt: number; bedMg: number; onOpen?: () => void }) {
  const { t } = useTranslation();
  const lang = currentLang();
  const zone = Math.round(bedMg) >= BED_THRESHOLD_MG ? t('bed.zone.high') : t('bed.zone.low');
  const content = (
    <>
      <span className="bed-row__icon"><Moon /></span>
      <span className="bed-row__text">
        <span className="bed-row__title">{t('bed.row', { time: formatTime(bedAt, lang) })}</span>
        <span className="bed-row__zone">{zone}</span>
      </span>
      {/* « < 1 » dit déjà l'à-peu-près : pas de « ≈ < 1 » */}
      <span className="bed-row__value">{formatApproxMg(bedMg, t)}</span>
      {onOpen && <span className="bed-row__chevron"><ChevronSmall /></span>}
    </>
  );
  return onOpen ? <button type="button" className="bed-row card" onClick={onOpen}>{content}</button> : <div className="bed-row card">{content}</div>;
}
