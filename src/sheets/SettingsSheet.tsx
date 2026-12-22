import { useState, type ChangeEvent } from 'react';
import { Logo } from '@/brand/Logo';
import { Pictogram } from '@/brand/Pictogram';
import { drinkName } from '@/data/beverages';
import { currentLang, useTranslation } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { shortVersion, usePendingUpdate } from '@/lib/updateState';
import { useDose } from '@/state/store';
import { downloadExport } from '@/storage/download';
import { buildExport, mergeDrinks, mergeIntakes, parseImport } from '@/storage/transfer';
import { ChevronSmall, ExternalArrow } from '@/ui/icons';
import { BedtimeStepper } from './ui/BedtimeStepper';
import { Group, Heading, Note, Row } from './ui/Group';
import { Segmented } from './ui/Segmented';
import { toast } from '@/toast';
import './SettingsSheet.css';

export const KOFI_URL = 'https://ko-fi.com/andrealarboulletmarin';

export function SettingsSheet() {
  const { t } = useTranslation();
  const dose = useDose();
  const { settings, intakes, drinks, pushSheet, updateSettings } = dose;
  const pending = usePendingUpdate();
  const version = shortVersion(__APP_VERSION__);
  const [exported, setExported] = useState(false);

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => '');
    input.value = ''; // le même fichier doit pouvoir être rechoisi
    const result = parseImport(text, settings);
    dose.closeSheets();
    if (!result.ok) {
      toast({ text: t('toast.importError'), action: 'ok', ms: 8000 });
      return;
    }
    // les réglages de l'appareil restent en place
    const merged = mergeIntakes(intakes, result.intakes);
    dose.setIntakes(merged.intakes);
    const addedIds = merged.added.map((i) => i.id);
    const newDrinks = mergeDrinks(drinks, result.drinks);
    if (newDrinks.length) dose.addDrinks(newDrinks);
    toast({
      text: t('toast.imported', { added: addedIds.length, skipped: merged.skipped, drinks: newDrinks.length }),
      action: 'undo',
      ms: 8000,
      // retire les prises et les boissons de cet import seulement : ce qui a été fait depuis reste
      undo: () => {
        dose.removeIntakes(addedIds);
        if (newDrinks.length) dose.removeDrinks(newDrinks.map((d) => d.id));
      },
    });
  };

  return (
    <>
      <Group>
        <div className="settings__about">
          <Logo variant="full" />
          <span>
            <strong>{t('app.name')}</strong>
            <span>{t('settings.about', { version })}</span>
          </span>
        </div>
        <Row
          label={t('settings.news')}
          meta={
            pending ? (
              <>
                <span className="settings__dot" aria-hidden="true" />
                {pending.version ? t('settings.newsPending', { version: pending.version }) : t('news.pending')}
              </>
            ) : (
              t('settings.newsMeta', { version })
            )
          }
          onClick={() => pushSheet('news')}
        />
        <Row label={t('tour.again')} onClick={dose.startTour} />
        <Row label={t('settings.method')} onClick={() => pushSheet('sources')} />
        <Row label={t('settings.legal')} onClick={() => pushSheet('legal')} />
        <a className="row" href={KOFI_URL} target="_blank" rel="noopener noreferrer" aria-label={t('settings.supportAria')}>
          <span className="row__label">
            <span className="settings__coffee">
              <Pictogram id="esp" size={18} />
            </span>
            <span className="settings__support">
              {t('settings.support')}
              <span>{t('settings.supportSub')}</span>
            </span>
          </span>
          <span className="row__meta">
            <ExternalArrow />
          </span>
        </a>
      </Group>

      <Heading>{t('settings.body')}</Heading>
      <Group>
        <div className="settings__field">
          <span>{t('settings.halfLife')}</span>
          <Segmented
            label={t('settings.halfLifeAria')}
            options={[
              { value: 3, label: t('settings.hl.fast') },
              { value: 5, label: t('settings.hl.avg') },
              { value: 7, label: t('settings.hl.slow') },
            ]}
            value={settings.halfLifeH}
            onChange={(halfLifeH) => updateSettings({ halfLifeH })}
          />
          <p aria-live="polite">{t(`settings.hl${settings.halfLifeH}`)}</p>
        </div>
        <BedtimeStepper />
      </Group>

      <Heading>{t('settings.shortcuts')}</Heading>
      <Group>
        {settings.shortcuts.map((id, slot) => (
          <Row
            key={slot}
            label={
              <>
                <Pictogram id={id} size={18} />
                {drinkName(id, drinks, t)}
              </>
            }
            meta={t('settings.edit')}
            ariaLabel={t('settings.shortcutRow', { n: slot + 1, drink: drinkName(id, drinks, t) })}
            onClick={() => pushSheet('fav', slot)}
          />
        ))}
      </Group>
      <Note>{t('settings.shortcutTip')}</Note>

      <Heading>{t('settings.drinks')}</Heading>
      <Group>
        {drinks.map((d) => {
          const params = { drink: drinkName(d.id, drinks, t), mg: formatNumber(d.mg, currentLang()) };
          return (
            <Row
              key={d.id}
              label={
                <>
                  <Pictogram id={d.id} size={18} />
                  {params.drink}
                </>
              }
              meta={
                <>
                  {t('drink.quantity', params)}
                  <ChevronSmall />
                </>
              }
              ariaLabel={t('settings.drinkRow', params)}
              onClick={() => pushSheet('drink', d.id)}
            />
          );
        })}
        <Row label={t('drinkForm.create')} onClick={() => pushSheet('drink')} />
      </Group>

      <Heading>{t('settings.display')}</Heading>
      <Group>
        <div className="settings__field">
          <span>{t('settings.theme')}</span>
          <Segmented
            label={t('settings.theme')}
            options={(['auto', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`settings.theme.${v}`) }))}
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
          />
          <span>{t('settings.lang')}</span>
          <Segmented
            label={t('settings.lang')}
            options={(['auto', 'fr', 'en'] as const).map((v) => ({ value: v, label: t(`settings.lang.${v}`) }))}
            value={settings.lang}
            onChange={(lang) => updateSettings({ lang })}
          />
          <p>{t('settings.autoNote')}</p>
        </div>
      </Group>

      <Heading>{t('settings.data')}</Heading>
      <Group>
        <Row
          label={t('settings.export')}
          meta={t('settings.exportMeta', { n: intakes.length })}
          onClick={() => {
            downloadExport(buildExport(settings, intakes, drinks, new Date()));
            setExported(true);
          }}
        />
        <label className="row settings__import">
          <span className="row__label">{t('settings.import')}</span>
          <span className="row__meta">
            <ChevronSmall />
          </span>
          <input type="file" accept="application/json,.json" aria-label={t('settings.importAria')} onChange={(e) => void importFile(e)} />
        </label>
      </Group>
      <div role="status">{exported && <Note>{t('settings.exported')}</Note>}</div>
      <Note>{t('settings.dataNote')}</Note>
    </>
  );
}
