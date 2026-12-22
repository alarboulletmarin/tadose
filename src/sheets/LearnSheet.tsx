import { amountAt, trendAt } from '@/engine/model';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { useDose } from '@/state/store';
import { useAddDraft } from '@/state/addDraft';
import { useLayout } from '@/ui/useLayout';
import { drinkName, findDrink } from '@/data/beverages';
import { ChevronSmall } from '@/ui/icons';
import { Group, Heading, Note, Row } from './ui/Group';
import { phaseOf } from './ui/logic';
import { LearnDiagram } from './Learn/LearnDiagram';
import { PhaseColumn } from './Learn/PhaseColumn';
import './LearnSheet.css';

const CURRENT = {
  rising: ['learn.phase.rising', 'learn.rising'],
  peak: ['read.trend.peak', 'learn.peakBelow'],
  falling: ['learn.phase.falling', 'learn.falling'],
  rest: ['read.trend.rest', 'learn.rest'],
} as const;

const PHASES = [
  ['rising', 'learn.phase.rising', 'learn.phase.risingText'],
  ['peak', 'read.trend.peak', 'learn.peakBelow'],
  ['falling', 'learn.phase.falling', 'learn.phase.fallingText'],
] as const;

export const LIMITS = ['sources.limit1', 'sources.limit2', 'sources.limit3', 'sources.limit4', 'sources.limit5'] as const;

export function LearnSheet() {
  const { t } = useTranslation();
  const { settings, intakes, drinks, now, pushSheet, sheets } = useDose();
  const desktop = useLayout() === 'desktop';
  const params = { halfLifeH: settings.halfLifeH };
  // sous 1 mg, trendAt répond déjà « rest »
  const phase = phaseOf(amountAt(intakes, now, params) < 1 ? 'rest' : trendAt(intakes, now, params), intakes, now);
  // aperçu d'une boisson en cours d'ajout : elle commence par l'absorption
  // seulement si l'aperçu est à l'écran : Ajouter dans la pile, ou panneau permanent du desktop
  const draftId = useAddDraft().drinkId;
  const preview = sheets.includes('add') || desktop ? findDrink(draftId ?? '', drinks) : undefined;
  const shown = preview ? 'rising' : phase;
  const [title, text] = CURRENT[shown];

  return (
    <>
      <LearnDiagram hours={settings.halfLifeH} />
      <Group>
        <div className="learn__now">
          <span className="learn__kicker">{preview ? t('learn.preview', { drink: drinkName(preview.id, drinks, t), mg: formatNumber(preview.mg, currentLang()) }) : t('learn.now')}</span>
          <strong>{t(title)}</strong>
          <span>{t(text, { h: settings.halfLifeH })}</span>
        </div>
      </Group>
      <p className="learn__text">{t('learn.mechanism')}</p>
      <ol className="group learn__phases">
        {PHASES.map(([id, name, body], i) => (
          <li key={id} aria-current={id === phase ? 'step' : undefined}>
            <PhaseColumn index={i} current={PHASES.findIndex(([id]) => id === phase)} />
            <span className="learn__column-space" aria-hidden="true" />
            <span>
              <strong>{id === phase ? t('learn.phase.current', { phase: t(name) }) : t(name)}</strong>
              <span>{t(body)}</span>
            </span>
          </li>
        ))}
      </ol>
      <Heading>{t('settings.halfLife')}</Heading>
      <p className="learn__text">{t(`settings.hl${settings.halfLifeH}`)}</p>
      <p className="learn__text">{t('learn.halfLife')}</p>
      <Note>{t('learn.efsa')}</Note>
      <Heading>{t('sources.limits')}</Heading>
      <ul className="learn__limits">
        {LIMITS.map((k) => (
          <li key={k}>{t(k)}</li>
        ))}
      </ul>
      <Group>
        <Row label={t('settings.method')} meta={<ChevronSmall />} onClick={() => pushSheet('sources')} />
      </Group>
    </>
  );
}
