import { useTranslation } from '@/i18n';
import { currentLang } from '@/i18n';
import { LANGUAGES } from '@/i18n/languages';
import { useLayout } from '@/ui/useLayout';
import { Logo } from '@/brand/Logo';
import { ChevronLeft, Bars, ChevronRight, Close, Sliders } from '@/ui/icons';
import { useDose } from '@/state/store';
import { doseDayOf } from '@/engine/daily';
import './Header.css';

export function Header() {
  const { t } = useTranslation();
  const layout = useLayout();
  const desktop = layout === 'desktop';
  const { example, closeExample, day, now, stepDay, openSheet } = useDose();
  const locale = LANGUAGES[currentLang()].locale;
  const todayMs = doseDayOf(now).getTime();
  const isToday = day.getTime() === todayMs;
  const isYesterday = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime() === todayMs;
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(day);
  // sur mobile, jour et mois abrégés : le titre tient en entier à côté des boutons
  const long = layout === 'mobile' ? short : new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(day);
  const relative = isToday || isYesterday;
  const title = isToday ? t('header.today') : isYesterday ? t('header.yesterday') : long;

  // l'exemple se dit en toutes lettres, à la place du jour ; la croix prend celle des boutons
  if (example) {
    const heading = <h1 className="header__title">{t('example.title')}</h1>;
    return (
      <header className="header">
        <div className="header__titles">
          <span className="header__caption">
            <Logo variant="header" wordmark />
            <span className="header__sep" aria-hidden="true">·</span>
            <span className="header__date">{t('example.unsaved')}</span>
          </span>
          {!desktop && heading}
        </div>
        <div className="header__actions">
          {desktop && <div className="header__days">{heading}</div>}
          <button type="button" className="round-button round-button--edge" aria-label={t('example.close')} autoFocus onClick={closeExample}>
            <span className="round-button__disc"><Close /></span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="header">
      <div className="header__titles">
        <span className="header__caption">
          <Logo variant="header" wordmark />
          {/* la date n'est rappelée que sous « Aujourd'hui » ou « Hier » : sinon le titre la dit déjà */}
          {relative && <span className="header__sep" aria-hidden="true">·</span>}
          {relative && <span className="header__date">{short}</span>}
        </span>
        {!desktop && <h1 className="header__title">{title}</h1>}
      </div>
      <div className="header__actions">
        <nav className="header__days" aria-label={t('header.today')}>
        <button type="button" className="round-button" aria-label={t('header.prevDay')} onClick={() => stepDay(-1)}>
          <span className="round-button__disc"><ChevronLeft /></span>
        </button>
        {desktop && <h1 className="header__title">{title}</h1>}
        <button
          type="button"
          className="round-button"
          aria-label={t('header.nextDay')}
          aria-disabled={isToday}
          onClick={() => !isToday && stepDay(1)}
        >
          <span className="round-button__disc"><ChevronRight /></span>
        </button>
        </nav>
        {desktop && <button className="text-action header__learn" onClick={() => openSheet('learn')}>{t('header.learn')}</button>}
        <button type="button" className="round-button" aria-label={t('header.stats')} onClick={() => openSheet('stats')}>
          <span className="round-button__disc"><Bars /></span>
        </button>
        <button type="button" className="round-button round-button--edge" aria-label={t('header.settings')} onClick={() => openSheet('settings')}>
          <span className="round-button__disc"><Sliders /></span>
        </button>
      </div>
    </header>
  );
}
