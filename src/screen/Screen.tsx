import { useEffect, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { useTranslation } from '@/i18n';
import { formatTime } from '@/i18n/format';
import { currentLang } from '@/i18n';
import { chartGrid } from '@/chart/dither';
import { getDraft, setDraft, useAddDraft } from '@/state/addDraft';
import { useAddDrink } from '@/state/useAddDrink';
import { useDose } from '@/state/store';
import { HOME, isOldAddress } from '@/lib/address';
import { dayModel } from '@/state/dayModel';
import { Header } from './Header';
import { ChartCard } from './ChartCard';
import { BedRow } from './BedRow';
import { RecentIntakes } from './RecentIntakes';
import { Dock } from './Dock';
import { AddPanel } from './AddPanel';
import { Footer } from './Footer';
import { ExampleBar } from './ExampleBar';
import { useLayout } from '@/ui/useLayout';
import './Card.css';
import '@/ui/RoundButton.css';
import './Screen.css';
import { dismissAll } from '@/toast';

function useWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** Lignes de prises sur mobile selon la hauteur ; au-delà de 640 px de large, deux (DESIGN §6). */
function recentRows(w: number, h: number) {
  if (w >= 640) return 2;
  return h <= 600 ? 1 : h <= 740 ? 2 : h <= 880 ? 3 : 4;
}

function useHeight() {
  const [h, setH] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return h;
}

export function Screen() {
  const { t } = useTranslation();
  const dose = useDose();
  const desktop = useLayout() === 'desktop';
  const { settings, intakes, day, now } = dose;
  const width = useWidth();
  const { cols, rows } = chartGrid(width);
  const shownRows = recentRows(width, useHeight());
  const model = useMemo(
    () => dayModel(intakes, { halfLifeH: settings.halfLifeH }, day, settings.bedtime, now, cols),
    [intakes, settings.halfLifeH, settings.bedtime, day, now, cols],
  );
  const { at, fresh } = useAddDraft();
  const bump = fresh?.drinkId ?? null;
  const add = useAddDrink();

  // l'heure choisie appartient au jour affiché
  const dayKey = day.getTime();
  useEffect(() => setDraft({ at: null }), [dayKey]);
  // une heure à venir (prévue dans Ajouter) ne survit pas à la feuille
  const closed = dose.sheets.length === 0;
  useEffect(() => {
    const chosen = getDraft().at;
    if (closed && chosen !== null && chosen > Date.now()) setDraft({ at: null });
  }, [closed]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of model.dayIntakes) c[i.drinkId] = (c[i.drinkId] ?? 0) + 1;
    return c;
  }, [model.dayIntakes]);

  const backToNow = () => {
    setDraft({ at: null });
    dose.goToday();
  };
  const openAdd = () => {
    if (getDraft().at === null) dose.goToday();
    dismissAll();
    if (desktop) document.querySelector<HTMLElement>('.add-panel .add__cat')?.focus();
    else dose.openSheet('add');
  };

  const dock = (
    <Dock
        shortcuts={settings.shortcuts}
        drinks={dose.drinks}
        counts={model.isToday ? counts : {}}
        bump={bump}
        onAdd={(drinkId) => add(drinkId, getDraft().at)}
        pickedAt={at}
        onNow={backToNow}
        onLongPress={(slot) => dose.openSheet('fav', slot)}
        onMore={openAdd}
      />
  );

  const moved = isOldAddress(location.hostname);
  return (
    <div className="screen" onPointerDownCapture={(e) => {
      if (dose.selectedIntakeId && e.target instanceof Element && !e.target.closest('[data-mark], [data-mark-actions], .explore__range')) dose.selectIntake(null);
    }}>
      {(!dose.persistent || moved) && (
        <div className="screen__banners">
          {!dose.persistent && <p className="screen__banner" role="status">{t('storage.unavailable')}</p>}
          {moved && (
            <p className="screen__banner" role="status">
              <Trans i18nKey="moved.text" components={{ a: <a href={HOME} /> }} />
            </p>
          )}
        </div>
      )}
      <Header />
      <main className="screen__main">
      <ChartCard model={model} cols={cols} rows={rows} onLearn={() => dose.openSheet('learn')} onNow={backToNow} onAdd={openAdd} />
      <div className="screen__summary">
      <BedRow bedAt={model.bedAt} bedMg={model.bedMg} onOpen={dose.example ? undefined : () => dose.openSheet('bed')} />
      <RecentIntakes
        intakes={model.dayIntakes.slice(0, shownRows)}
        rows={shownRows}
        total={model.dayIntakes.length}
        fresh={bump !== null}
        onOpenJournal={() => dose.openSheet('journal')}
        onEdit={(i) => {
          if (!dose.example) return dose.openSheet('edit', i.id);
          setDraft({ at: null });
          dose.selectIntake(i.id);
        }}
        onExample={dose.canExample ? dose.openExample : undefined}
        example={dose.example}
      />
      </div>
      </main>
      {dose.example ? <ExampleBar bedMg={model.bedMg} desktop={desktop} /> : desktop ? <AddPanel>{dock}</AddPanel> : dock}
      {desktop && !dose.example && <Footer />}
      <time hidden dateTime={new Date(now).toISOString()}>{formatTime(now, currentLang())}</time>
    </div>
  );
}
