'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, CloudSun, Sun, CloudRain, Cloud, Snowflake, CalendarDays, CheckCircle2 } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { buildUpcomingItems, fetchOpenMeteoWeather, SharedWeatherData } from './dashboardHelpers';
import { useAnimatedPresence } from '@/lib/core/usePresence';

interface StandbyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  weatherSettings?: {
    city?: string;
    latitude?: number;
    longitude?: number;
    timezone?: string;
    temperatureUnit?: 'celsius' | 'fahrenheit';
    windSpeedUnit?: 'kmh' | 'mph';
  };
  primaryTimezone?: string;
}

function renderWeatherIcon(code: number, className = 'w-6 h-6') {
  if (code === 0) return <Sun className={`${className} text-[var(--tone-amber-text)]`} />;
  if (code >= 1 && code <= 3) return <CloudSun className={`${className} text-[var(--tone-amber-text)]`} />;
  if ((code >= 51 && code <= 67) || code >= 80) return <CloudRain className={`${className} text-[var(--tone-teal-text)]`} />;
  if (code >= 71 && code <= 77) return <Snowflake className={`${className} text-[var(--tone-teal-text)]`} />;
  return <Cloud className={`${className} text-[var(--text-secondary)]`} />;
}

export const StandbyOverlay: React.FC<StandbyOverlayProps> = ({
  isOpen,
  onClose,
  weatherSettings,
  primaryTimezone,
}) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 180);
  const { events, tasks } = useData();
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<SharedWeatherData | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearInterval(id);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const city = weatherSettings?.city || 'Paris, France';
  const latitude = weatherSettings?.latitude ?? 48.8566;
  const longitude = weatherSettings?.longitude ?? 2.3522;
  const timezone = weatherSettings?.timezone || primaryTimezone || 'Europe/Paris';
  const tempUnit = weatherSettings?.temperatureUnit || 'celsius';
  const windUnit = weatherSettings?.windSpeedUnit || 'kmh';

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchOpenMeteoWeather({ latitude, longitude, timezone, city, tempUnit, windUnit }).then((res) => {
      if (!cancelled && res) setWeather(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, latitude, longitude, timezone, city, tempUnit, windUnit]);

  const timeParts = useMemo(() => {
    try {
      const hm = new Intl.DateTimeFormat('fr-FR', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(now);
      const sec = new Intl.DateTimeFormat('fr-FR', {
        timeZone: timezone,
        second: '2-digit',
      }).format(now);
      const dateStr = new Intl.DateTimeFormat('fr-FR', {
        timeZone: timezone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(now);
      return { hm, sec, dateStr };
    } catch {
      return {
        hm: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        sec: String(now.getSeconds()).padStart(2, '0'),
        dateStr: now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
      };
    }
  }, [now, timezone]);

  const upcoming = useMemo(() => buildUpcomingItems(events, tasks, now), [events, tasks, now]);
  const nextEvent = upcoming[0];
  const followingEvent = upcoming[1];
  const openTasks = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);
  const urgentTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && (t.priority === 'urgent' || t.priority === 'high')).length,
    [tasks]
  );

  const rangeBounds = useMemo(() => {
    if (!weather?.daily?.length) return { min: 0, max: 20 };
    return {
      min: Math.min(...weather.daily.map((d) => d.minTemp)),
      max: Math.max(...weather.daily.map((d) => d.maxTemp)),
    };
  }, [weather]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-[90] bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 sm:p-8 flex flex-col select-none ${
        isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Mode veille"
    >
      {/* Halo atmosphérique très discret */}
      <div
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 20% 75%, var(--accent-soft), transparent 70%)',
        }}
      />

      {/* Bouton de fermeture discret */}
      <button
        type="button"
        onClick={onClose}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-10 h-10 px-3.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
        title="Quitter le mode veille (Échap)"
      >
        <X className="w-4 h-4" />
        <span className="hidden sm:inline">Quitter</span>
      </button>

      {/* Grille 2 colonnes façon EmberDeck Standby */}
      <div className="relative flex-1 min-h-0 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch my-auto py-8 lg:py-4">
        {/* Colonne gauche : Horloge massive */}
        <div className="lg:col-span-7 rounded-[28px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-8 sm:p-12 flex flex-col justify-center relative overflow-hidden">
          <svg
            viewBox="0 0 600 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-36 opacity-[0.07] text-[var(--accent)] fill-current"
          >
            <path d="M0,180 L0,120 C120,70 220,145 340,95 C440,55 520,115 600,80 L600,180 Z" />
          </svg>
          <div className="relative">
            <div className="font-bold tracking-tight tabular-nums text-[clamp(4.2rem,14vw,9.5rem)] leading-[0.92] text-[var(--text-primary)] flex items-baseline">
              <span>{timeParts.hm}</span>
              <span className="text-[clamp(1.2rem,3vw,2.2rem)] font-mono font-medium text-[var(--text-muted)] ml-3">
                {timeParts.sec}
              </span>
            </div>
            <p className="text-xl sm:text-3xl font-medium text-[var(--text-secondary)] capitalize mt-5">
              {timeParts.dateStr}
            </p>
            <p className="text-xs font-mono text-[var(--text-muted)] mt-2 uppercase tracking-wider">
              {city.split(',')[0]} • Syntropy Standby
            </p>
          </div>
        </div>

        {/* Colonne droite : Météo + Prochain RDV + Statut */}
        <div className="lg:col-span-5 flex flex-col gap-4 sm:gap-5 justify-between">
          {/* Météo avec barres min/max */}
          <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {renderWeatherIcon(weather?.code ?? 1, 'w-11 h-11')}
                <div>
                  <div className="text-4xl font-bold font-mono tabular-nums leading-none">
                    {weather ? `${weather.temp}°` : '—'}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {weather ? `${weather.condition} • ↑${weather.maxTemp}° ↓${weather.minTemp}°` : city.split(',')[0]}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">{city.split(',')[0]}</span>
            </div>

            {weather && weather.daily.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[var(--border-default)]">
                {weather.daily.slice(0, 4).map((d) => {
                  const span = Math.max(1, rangeBounds.max - rangeBounds.min);
                  const leftPct = ((d.minTemp - rangeBounds.min) / span) * 100;
                  const widthPct = Math.max(10, ((d.maxTemp - d.minTemp) / span) * 100);
                  return (
                    <div key={d.date} className="grid grid-cols-[44px_24px_30px_1fr_30px] items-center gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">{d.dayLabel}</span>
                      {renderWeatherIcon(d.code, 'w-3.5 h-3.5')}
                      <span className="font-mono text-[11px] text-[var(--text-muted)] text-right tabular-nums">
                        {d.minTemp}°
                      </span>
                      <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] relative overflow-hidden">
                        <div
                          className="h-full rounded-full absolute transition-[left,width] duration-500"
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            background: 'linear-gradient(90deg, var(--tone-teal), var(--tone-amber), var(--tone-coral))',
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)] tabular-nums">
                        {d.maxTemp}°
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Prochain événement surligné (Corail doux) */}
          <div className="rounded-[24px] bg-[var(--tone-coral-soft)] border border-[var(--tone-coral-border)] p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--tone-coral-text)]">
              <span className="flex items-center gap-1.5 font-semibold">
                <CalendarDays className="w-4 h-4" />
                {nextEvent ? nextEvent.countdownLabel : 'Agenda calme'}
              </span>
              {nextEvent && <span>{nextEvent.timeStr}</span>}
            </div>
            <div>
              <p className="text-lg font-bold text-[var(--text-primary)] leading-snug">
                {nextEvent ? nextEvent.title : 'Aucun événement prévu'}
              </p>
              {followingEvent && (
                <p className="text-xs text-[var(--text-secondary)] mt-2 pt-2 border-t border-[var(--tone-coral-border)] truncate">
                  Ensuite : <span className="font-medium text-[var(--text-primary)]">{followingEvent.title}</span> •{' '}
                  {followingEvent.countdownLabel} ({followingEvent.timeStr})
                </p>
              )}
            </div>
          </div>

          {/* Statut tâches compact (Turquoise) */}
          <div className="rounded-[24px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[var(--tone-teal-soft)] border border-[var(--tone-teal-border)] flex items-center justify-center text-[var(--tone-teal-text)]">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {openTasks === 0 ? 'Toutes les tâches terminées' : `${openTasks} tâche(s) en cours`}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {urgentTasks > 0 ? `${urgentTasks} prioritaire(s)` : 'Aucune urgence en attente'}
                </p>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[var(--text-muted)] hidden sm:inline">Échap pour revenir</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StandbyOverlay;
