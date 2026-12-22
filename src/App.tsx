import { useCallback, useState } from 'react';
import { useTranslation } from '@/i18n';
import { SheetHost } from '@/sheets/SheetHost';
import { titleKey, type SheetId } from '@/sheets/sheetStack';
import { SHEET_CONTENT } from '@/sheets/registry';
import { Pictogram } from '@/brand/Pictogram';
import { bedtimeOn } from '@/engine/daily';
import { formatTime } from '@/i18n/format';
import { currentLang } from '@/i18n';
import { DoseProvider, useDose } from '@/state/store';
import { ExampleProvider } from '@/state/example';
import { useSheetHistory } from '@/sheets/useSheetHistory';
import { Launch, alreadyLaunched, markLaunched, type LaunchPhase } from '@/screen/Launch';
import { Tour } from '@/screen/Tour';
import { Screen } from '@/screen/Screen';
import { Toaster } from '@/toast';
import { FlyLayer } from '@/fx/FlyLayer';
import { useLayout } from '@/ui/useLayout';

function Shell() {
  const { t } = useTranslation();
  const dose = useDose();
  const layout = useLayout();
  const [phase, setPhase] = useState<LaunchPhase>(() => (alreadyLaunched() ? 3 : 0));
  const onPhase = useCallback((p: LaunchPhase) => {
    if (p === 3) markLaunched();
    setPhase(p);
  }, []);
  // l'exemple compte comme une feuille pour le retour du téléphone
  useSheetHistory(dose.example ? 1 : dose.sheets.length, dose.example ? dose.closeExample : dose.backSheet);
  const { intakes, sheetArg, settings, day } = dose;
  const render = useCallback(
    (id: SheetId) => {
      const Content = SHEET_CONTENT[id];
      const key = titleKey(id);
      const edited = id === 'edit' ? intakes.find((i) => i.id === sheetArg) : undefined;
      const title = edited
        ? edited.name
        : key
          ? t(key, { time: formatTime(bedtimeOn(day, settings.bedtime), currentLang()), n: typeof sheetArg === 'number' ? sheetArg + 1 : 1 })
          : '';
      return { title, content: <Content />, icon: edited ? <Pictogram id={edited.drinkId} size={20} /> : undefined };
    },
    [t, intakes, sheetArg, settings.bedtime, day],
  );
  // un seul Launch du début à la fin : la chronologie de DESIGN §8.1 ne se recommence pas quand les données arrivent
  return (
    <>
      {dose.ready && (
        <div inert={phase < 2} data-launch={phase === 3 ? undefined : phase === 0 ? 'wait' : 'enter'} style={{ display: 'contents' }}>
          {/* deux arbres distincts : l'écran est remonté, un geste en cours s'arrête avec l'ancien */}
          {dose.example ? <ExampleProvider><Screen /></ExampleProvider> : <Screen />}
          <FlyLayer />
          <Toaster />
          <SheetHost stack={dose.sheets} onBack={dose.backSheet} onCloseAll={dose.closeSheets} render={render} layout={layout} />
        </div>
      )}
      {phase < 3 && <Launch ready={dose.ready} onPhase={onPhase} />}
      {dose.ready && phase === 3 && dose.tourStep !== null && !dose.example && dose.sheets.length === 0 && <Tour step={dose.tourStep} />}
    </>
  );
}

export function App() {
  return (
    <DoseProvider>
      <Shell />
    </DoseProvider>
  );
}
