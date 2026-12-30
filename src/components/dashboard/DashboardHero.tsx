'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  SlidersHorizontal,
  Moon,
  CalendarDays,
  CloudSun,
  Sun,
  CloudRain,
  Cloud,
  Snowflake,
  Zap,
  FilePlus2,
  CheckSquare,
  Check,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import {
  buildUpcomingItems,
  fetchOpenMeteoWeather,
  SharedWeatherData,
} from './dashboardHelpers';

interface DashboardHeroProps {
  greeting: string;
  userFirstName: string;
  todayFormatted: string;
  widgetCount: number;
  isEditing: boolean;
  weatherSettings?: {
    city?: string;
    latitude?: number;
    longitude?: number;
    timezone?: string;
    temperatureUnit?: 'celsius' | 'fahrenheit';
    windSpeedUnit?: 'kmh' | 'mph';
  };
  onToggleEdit: () => void;
  onOpenLibrary: () => void;
  onOpenStandby: () => void;
}

function renderMiniWeatherIcon(code: number, className = 'w-4 h-4') {
  if (code === 0) return <Sun className={`${className} text-amber-500`} />;
  if (code >= 1 && code <= 3) return <CloudSun className={`${className} text-amber-500`} />;
  if ((code >= 51 && code <= 67) || code >= 80) return <CloudRain className={`${className} text-sky-500`} />;
  if (code >= 71 && code <= 77) return <Snowflake className={`${className} text-sky-300`} />;
  return <Cloud className={`${className} text-[var(--text-secondary)]`} />;
}

export const DashboardHero: React.FC<DashboardHeroProps> = ({
  greeting,
  userFirstName,
  todayFormatted,
  widgetCount,
  isEditing,
  weatherSettings,
  onToggleEdit,
  onOpenLibrary,
  onOpenStandby,
}) => {
  const { events, tasks } = useData();
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<SharedWeatherData | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const city = weatherSettings?.city || 'Paris, France';
  const latitude = weatherSettings?.latitude ?? 48.8566;
  const longitude = weatherSettings?.longitude ?? 2.3522;
  const timezone = weatherSettings?.timezone || 'Europe/Paris';
  const tempUnit = weatherSettings?.temperatureUnit || 'celsius';
  const windUnit = weatherSettings?.windSpeedUnit || 'kmh';

  useEffect(() => {
    let cancelled = false;
    fetchOpenMeteoWeather({ latitude, longitude, timezone, city, tempUnit, windUnit }).then((res) => {
      if (!cancelled && res) setWeather(res);
    });
    return () => {
      cancelled = true;
    };
  }, [latitude, longitude, timezone, city, tempUnit, windUnit]);

  const timeShort = useMemo(
    () =>
      new Intl.DateTimeFormat('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(now),
    [now]
  );

  const upcoming = useMemo(() => buildUpcomingItems(events, tasks, now), [events, tasks, now]);
  const nextEvent = upcoming[0];
  const openTasksCount = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);
  const unitLabel = tempUnit === 'fahrenheit' ? '°F' : '°C';

  return (
    <header className="flex-shrink-0 flex flex-col gap-3">
      {/* Ligne principale : Salutation compacte + actions clés */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-3">
          <div className="hidden sm:flex items-center justify-center px-3 py-1.5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono text-lg font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {timeShort}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] truncate leading-tight">
              {greeting}, <span className="text-[var(--accent-text)]">{userFirstName}</span>
            </h1>
            <p className="text-[11px] font-mono text-[var(--text-muted)] capitalize truncate mt-0.5">
              {todayFormatted}
              <span className="sm:hidden"> • {timeShort}</span>
            </p>
          </div>
        </div>

        {/* Actions droites : Recherche ⌘K, Veille, + Widget, Personnaliser */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-search-trigger="true"
            onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
            className="h-9 px-2.5 sm:px-3 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-2 transition-colors cursor-pointer"
            title="Ouvrir la palette universelle (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="hidden md:inline">Rechercher...</span>
            <kbd className="kbd-chip hidden sm:inline-flex">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={onOpenStandby}
            className="h-9 w-9 sm:w-auto sm:px-3 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] text-xs font-medium text-[var(--text-secondary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            title="Mode Veille plein écran (Horloge, météo & prochain événement)"
          >
            <Moon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Veille</span>
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="h-9 px-2.5 sm:px-3 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
            title={`Ajouter un widget (${widgetCount} actifs)`}
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span className="hidden sm:inline">Widget</span>
          </button>

          <button
            type="button"
            onClick={onToggleEdit}
            className={`h-9 px-3 rounded-[14px] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              isEditing
                ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent'
                : 'bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)] border border-[var(--border-default)]'
            }`}
          >
            {isEditing ? <Check className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isEditing ? 'Terminer' : 'Éditer'}</span>
          </button>
        </div>
      </div>

      {/* Bandeau de synthèse compact façon EmberDeck : Prochain RDV + Météo + Tuiles d'accès rapide */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5">
        {/* Prochain événement (mis en avant avec teinte accent douce si aujourd'hui) */}
        <Link
          href="/calendar"
          className={`col-span-2 sm:col-span-1 lg:col-span-5 rounded-[18px] px-3.5 py-2.5 border transition-colors flex items-center justify-between gap-3 group ${
            nextEvent?.isToday
              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
              : 'bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-[12px] flex items-center justify-center flex-shrink-0 ${
                nextEvent?.isToday
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--accent-text)] border border-[var(--border-default)]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                <span className={nextEvent?.isToday ? 'text-[var(--accent-text)] font-semibold' : ''}>
                  {nextEvent ? nextEvent.countdownLabel : 'Agenda libre'}
                </span>
                {nextEvent && (
                  <>
                    <span>•</span>
                    <span>{nextEvent.timeStr}</span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] truncate">
                {nextEvent ? nextEvent.title : 'Aucun événement imminent'}
              </p>
            </div>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] group-hover:text-[var(--text-primary)] flex-shrink-0 hidden sm:inline">
            {upcoming.length > 1 ? `+${upcoming.length - 1}` : 'Agenda'}
          </span>
        </Link>

        {/* Météo compacte */}
        <div className="col-span-1 sm:col-span-1 lg:col-span-3 rounded-[18px] px-3.5 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-default)] flex items-center justify-center flex-shrink-0">
              {renderMiniWeatherIcon(weather?.code ?? 1, 'w-4 h-4')}
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1 leading-none">
                <span className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {weather ? `${weather.temp}°` : '—'}
                </span>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">{unitLabel}</span>
              </div>
              <p className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                {weather ? `${city.split(',')[0]} • ${weather.condition}` : city.split(',')[0]}
              </p>
            </div>
          </div>
          {weather && (
            <div className="hidden xl:flex flex-col items-end font-mono text-[10px] leading-tight text-[var(--text-muted)] flex-shrink-0">
              <span className="text-[var(--text-primary)] font-semibold">↑{weather.maxTemp}°</span>
              <span>↓{weather.minTemp}°</span>
            </div>
          )}
        </div>

        {/* Tuiles d'accès rapides (100 % branchées sur les vraies routes Syntropy) */}
        <div className="col-span-1 sm:col-span-2 lg:col-span-4 grid grid-cols-3 gap-2">
          <Link
            href="/quick-capture"
            className="rounded-[16px] px-2.5 py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex flex-col items-center justify-center gap-1 transition-colors text-center"
            title="Capture rapide"
          >
            <Zap className="w-4 h-4 text-[var(--accent-text)]" />
            <span className="text-[10px] font-medium text-[var(--text-secondary)] truncate max-w-full">Capture</span>
          </Link>

          <Link
            href="/notes"
            className="rounded-[16px] px-2.5 py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex flex-col items-center justify-center gap-1 transition-colors text-center"
            title="Notes"
          >
            <FilePlus2 className="w-4 h-4 text-[var(--accent-text)]" />
            <span className="text-[10px] font-medium text-[var(--text-secondary)] truncate max-w-full">Notes</span>
          </Link>

          <Link
            href="/tasks"
            className="rounded-[16px] px-2.5 py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex flex-col items-center justify-center gap-1 transition-colors text-center relative"
            title="Tâches en cours"
          >
            <CheckSquare className="w-4 h-4 text-[var(--accent-text)]" />
            <span className="text-[10px] font-medium text-[var(--text-secondary)] truncate max-w-full">
              Tâches{openTasksCount > 0 ? ` (${openTasksCount})` : ''}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default DashboardHero;
