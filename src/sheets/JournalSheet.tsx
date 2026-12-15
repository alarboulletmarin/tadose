import { useEffect, useRef, useState } from 'react';
import { Pictogram } from '@/brand/Pictogram';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber, formatTime } from '@/i18n/format';
import { dayModel } from '@/state/dayModel';
import { useDose } from '@/state/store';
import { useDeleteIntakes } from '@/state/useDeleteIntakes';
import { renderShareImage, shareFile } from '@/share/shareDay';
import { shareContent, shareFileName } from '@/share/shareImage';
import { Bars, Check, Share } from '@/ui/icons';
import { Group, Note, Row } from './ui/Group';
import './JournalSheet.css';

// L'image est prête avant le toucher : iOS n'ouvre la feuille de partage que pendant le geste.
function useShareImage() {
  const { i18n } = useTranslation();
  const { intakes, settings, day, now } = useDose();
  const ready = useRef<Promise<File> | null>(null);
  const lang = currentLang();
  useEffect(() => {
    const content = shareContent({ intakes, params: { halfLifeH: settings.halfLifeH }, day, bedtime: settings.bedtime, now }, i18n.getFixedT(lang), lang);
    ready.current = renderShareImage(content).then((blob) => new File([blob], shareFileName(day), { type: 'image/png' }));
    ready.current.catch(() => {});
    // ponytail: un changement de thème pendant que le Journal est ouvert n'est repris qu'à sa réouverture
  }, [i18n, intakes, settings.halfLifeH, settings.bedtime, day, now, lang]);
  return () => ready.current ?? Promise.reject(new Error('share image not ready'));
}

export function JournalSheet() {
  const { t } = useTranslation();
  const dose = useDose();
  const image = useShareImage();
  const remove = useDeleteIntakes();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const intakes = dayModel(dose.intakes, { halfLifeH: dose.settings.halfLifeH }, dose.day, dose.settings.bedtime, dose.now, 1).dayIntakes;
  const ids = intakes.map((i) => i.id);
  const chosen = selected.filter((id) => ids.includes(id));
  const all = ids.length > 0 && chosen.length === ids.length;
  return <>
    <div className="journal__head">
      <span>{t(selecting ? 'journal.tapToDelete' : 'journal.day')}</span>
      <button type="button" className="text-action" onClick={() => { setSelecting(!selecting); setSelected([]); }}>{t(selecting ? 'journal.done' : 'journal.select')}</button>
    </div>
    <Group>
      <div role="group" aria-label={t('journal.day')}>
        {intakes.length === 0 && <Note>{t('intakes.empty')}</Note>}
        {intakes.map((i) => <button key={i.id} type="button" className="journal__row"
          role={selecting ? 'checkbox' : undefined} aria-checked={selecting ? chosen.includes(i.id) : undefined}
          aria-label={t('intakes.rowAria', { drink: i.name, mg: formatNumber(i.mg, currentLang()), time: formatTime(i.takenAt, currentLang()) })}
          onClick={() => selecting ? setSelected(chosen.includes(i.id) ? chosen.filter((id) => id !== i.id) : [...chosen, i.id]) : dose.pushSheet('edit', i.id)}>
          {selecting && <span className="journal__check" aria-hidden="true">{chosen.includes(i.id) && <Check size={12} />}</span>}
          <time>{formatTime(i.takenAt, currentLang())}</time><Pictogram id={i.drinkId} size={18} />
          <span className="journal__name">{i.name}</span><span>{t('drink.quantity', { mg: formatNumber(i.mg, currentLang()) })}</span>
        </button>)}
      </div>
    </Group>
    {selecting && <div className="journal__actions">
      <button type="button" onClick={() => setSelected(all ? [] : ids)}>{t(all ? 'journal.deselectAll' : 'journal.selectAll')}</button>
      <button type="button" disabled={!chosen.length} onClick={() => remove(chosen)}>{t('journal.deleteN', { n: chosen.length })}</button>
    </div>}
    <Group>
      <Row label={<span className="journal__stats"><Bars />{t('journal.stats')}</span>} onClick={() => dose.pushSheet('stats')} />
      <Row label={<span className="journal__share"><Share />{t('share.action')}</span>} meta={null} onClick={() => void image().then(shareFile)} />
    </Group>
    <button type="button" className="journal__done" onClick={dose.closeSheets}>{t('journal.done')}</button>
  </>;
}
