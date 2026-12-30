'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  SlidersHorizontal,
  Moon,
  Palette,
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
import { DashboardAppearance } from '@/types/dashboard';
import { DashButton, DashIconButton, getCardRadiusClass, getCardSurfaceClass } from './controls';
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
  appearance: DashboardAppearance;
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
  onOpenAppearance: () => void;
}

function renderMiniWeatherIcon(code: number, className = 'w-4 h-4') {
  if (code === 0) return <Sun className={`${className} text-[var(--tone-amber-text)]`} />;
  if (code >= 1 && code <= 3) return <CloudSun className={`${className} text-[var(--tone-amber-text)]`} />;
  if ((code >= 51 && code <= 67) || code >= 80) return <CloudRain className={`${className} text-[var(--tone-teal-text)]`} />;
  if (code >= 71 && code <= 77) return <Snowflake className={`${className} text-[var(--tone-teal-text)]`} />;
  return <Cloud className={`${className} text-[var(--text-secondary)]`} />;
}

export const DashboardHero: React.FC<DashboardHeroProps> = ({
  greeting,
  userFirstName,
  todayFormatted,
  widgetCount,
  appearance,
  isEditing,
  weatherSettings,
  onToggleEdit,
  onOpenLibrary,
  onOpenStandby,
  onOpenAppearance,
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
    () => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(now),
    [now]
  );

  const upcoming = useMemo(() => buildUpcomingItems(events, tasks, now), [events, tasks, now]);
  const nextEvent = upcoming[0];
  const openTasksCount = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);
  const unitLabel = tempUnit === 'fahrenheit' ? '°F' : '°C';
  const cardRadius = getCardRadiusClass(appearance.cardCorners);
  const surfaceCls = getCardSurfaceClass(appearance.cardStyle === 'plain' ? 'solid' : appearance.cardStyle);

  return (
    <header className="flex-shrink-0 flex flex-col gap-3">
      {/* Ligne principale : heure, salutation et actions unifiées en pills */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-3">
          <div className="hidden sm:flex items-center justify-center px-3 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono text-base font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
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

        <div className="flex items-center gap-1.5">
          <DashButton
            size="sm"
            variant="secondary"
            data-search-trigger="true"
            onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
            title="Recherche universelle (Ctrl+K)"
            className="h-9 px-3 bg-[var(--bg-surface)]"
          >
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="hidden md:inline text-[var(--text-secondary)]">Rechercher</span>
            <kbd className="kbd-chip hidden sm:inline-flex">⌘K</kbd>
          </DashButton>

          <DashIconButton
            size="md"
            bordered
            onClick={onOpenStandby}
            title="Mode Veille plein écran"
            aria-label="Mode Veille"
            className="bg-[var(--bg-surface)]"
          >
            <Moon className="w-4 h-4" />
          </DashIconButton>

          <DashIconButton
            size="md"
            bordered
            onClick={onOpenAppearance}
            title="Apparence des cartes"
            aria-label="Apparence des cartes"
            className="bg-[var(--bg-surface)]"
          >
            <Palette className="w-4 h-4" />
          </DashIconButton>

          <DashButton
            size="sm"
            variant="secondary"
            onClick={onOpenLibrary}
            title={`Ajouter un widget (${widgetCount} actifs)`}
            className="h-9 px-3 bg-[var(--bg-surface)]"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span className="hidden sm:inline">Widget</span>
          </DashButton>

          <DashButton
            size="sm"
            variant={isEditing ? 'primary' : 'secondary'}
            onClick={onToggleEdit}
            className={`h-9 px-3.5 ${!isEditing ? 'bg-[var(--bg-surface)]' : ''}`}
          >
            {isEditing ? <Check className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isEditing ? 'Terminer' : 'Éditer'}</span>
          </DashButton>
        </div>
      </div>

      {/* Bandeau de synthèse compact : Prochain RDV (Corail) + Météo (Or) + 3 tuiles d'accès rapide */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
        <Link
          href="/calendar"
          className={`col-span-2 sm:col-span-1 lg:col-span-5 ${cardRadius} px-3.5 py-2.5 anim-card flex items-center justify-between gap-3 group ${
            nextEvent?.isToday
              ? 'bg-[var(--tone-coral-soft)] border border-[var(--tone-coral-border)]'
              : `${surfaceCls} hover:border-[var(--tone-coral-border)]`
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                nextEvent?.isToday
                  ? 'bg-[var(--tone-coral)] text-white'
                  : 'bg-[var(--tone-coral-soft)] text-[var(--tone-coral-text)] border border-[var(--tone-coral-border)]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                <span className={nextEvent?.isToday ? 'text-[var(--tone-coral-text)] font-semibold' : ''}>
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
          <span className="font-mono text-[10px] text-[var(--tone-coral-text)] opacity-80 group-hover:opacity-100 shrink-0 hidden sm:inline">
            {upcoming.length > 1 ? `+${upcoming.length - 1}` : 'Agenda'}
          </span>
        </Link>

        <div className={`col-span-1 sm:col-span-1 lg:col-span-3 ${cardRadius} ${surfaceCls} px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--tone-amber-soft)] border border-[var(--tone-amber-border)] flex items-center justify-center shrink-0">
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
            <div className="hidden xl:flex flex-col items-end font-mono text-[10px] leading-tight shrink-0 tabular-nums">
              <span className="text-[var(--tone-amber-text)] font-semibold">↑{weather.maxTemp}°</span>
              <span className="text-[var(--tone-teal-text)]">↓{weather.minTemp}°</span>
            </div>
          )}
        </div>

        <div className="col-span-1 sm:col-span-2 lg:col-span-4 grid grid-cols-3 gap-2">
          {[
            { href: '/quick-capture', icon: Zap, label: 'Capture', iconCls: 'text-[var(--tone-amber-text)]' },
            { href: '/notes', icon: FilePlus2, label: 'Notes', iconCls: 'text-[var(--tone-teal-text)]' },
            {
              href: '/tasks',
              icon: CheckSquare,
              label: openTasksCount > 0 ? `Tâches (${openTasksCount})` : 'Tâches',
              iconCls: 'text-[var(--accent-text)]',
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className={`${cardRadius} ${surfaceCls} hover:border-[var(--border-strong)] px-2 py-2 flex flex-col items-center justify-center gap-1 anim-card text-center`}
                title={tile.label}
              >
                <Icon className={`w-4 h-4 ${tile.iconCls}`} />
                <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate max-w-full">
                  {tile.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
};

export default DashboardHero;
