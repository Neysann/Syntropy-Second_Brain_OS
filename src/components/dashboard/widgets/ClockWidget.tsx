'use client';

import React, { useState, useEffect } from 'react';
import { Clock as ClockIcon, Moon, Sun, ArrowRightLeft, Settings } from 'lucide-react';
import { WidgetSize, ClockWidgetSettings, SecondaryClockCity } from '@/types/dashboard';

interface ClockWidgetProps {
  size?: WidgetSize;
  settings?: ClockWidgetSettings;
  onOpenSettings?: () => void;
}

const DEFAULT_SECONDARY_CITIES: SecondaryClockCity[] = [
  { name: 'Tokyo', country: 'Japon', timezone: 'Asia/Tokyo', flag: '🇯🇵' },
  { name: 'New York', country: 'États-Unis', timezone: 'America/New_York', flag: '🇺🇸' },
  { name: 'San Francisco', country: 'États-Unis', timezone: 'America/Los_Angeles', flag: '🇺🇸' },
  { name: 'Londres', country: 'Royaume-Uni', timezone: 'Europe/London', flag: '🇬🇧' },
  { name: 'Dubaï', country: 'Émirats arabes unis', timezone: 'Asia/Dubai', flag: '🇦🇪' },
];

export const ClockWidget: React.FC<ClockWidgetProps> = ({ size = 'small', settings, onOpenSettings }) => {
  const [time, setTime] = useState<Date | null>(null);
  const [secondaryCityIndex, setSecondaryCityIndex] = useState(0);

  const displayMode = settings?.mode || (size === 'small' ? 'digital' : 'dual');
  const primaryCityName = settings?.primaryCityName || 'Paris';
  const primaryTimezone = settings?.primaryTimezone || 'Europe/Paris';
  const secondaryCities =
    settings?.secondaryCities && settings.secondaryCities.length > 0
      ? settings.secondaryCities
      : DEFAULT_SECONDARY_CITIES;
  const showSeconds = settings?.showSeconds ?? false;
  const timeFormat = settings?.timeFormat || '24h';
  const showWeekNumber = settings?.showWeekNumber ?? true;

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (!time) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-xs text-[var(--text-muted)]">
        Chargement...
      </div>
    );
  }

  const formatTimeForZone = (tz: string) => {
    try {
      const formatter = new Intl.DateTimeFormat('fr-FR', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: timeFormat === '12h',
      });
      const parts = formatter.formatToParts(time);
      const hourStr = parts.find((p) => p.type === 'hour')?.value || '00';
      const minStr = parts.find((p) => p.type === 'minute')?.value || '00';
      const secStr = parts.find((p) => p.type === 'second')?.value || '00';
      const period = parts.find((p) => p.type === 'dayPeriod')?.value || '';
      const raw24h = parseInt(
        new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: 'numeric', hour12: false }).format(time),
        10
      );
      return {
        digitalShort: `${hourStr}:${minStr}${period ? ` ${period}` : ''}`,
        seconds: secStr,
        rawHour: raw24h,
        rawMinute: parseInt(minStr, 10),
        rawSecond: parseInt(secStr, 10),
        isDay: raw24h >= 6 && raw24h < 20,
      };
    } catch {
      const h = time.getHours();
      return {
        digitalShort: time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        seconds: String(time.getSeconds()).padStart(2, '0'),
        rawHour: h,
        rawMinute: time.getMinutes(),
        rawSecond: time.getSeconds(),
        isDay: h >= 6 && h < 20,
      };
    }
  };

  const primaryTimeData = formatTimeForZone(primaryTimezone);
  const hourAngle = (primaryTimeData.rawHour % 12) * 30 + primaryTimeData.rawMinute * 0.5;
  const minuteAngle = primaryTimeData.rawMinute * 6 + primaryTimeData.rawSecond * 0.1;
  const secondAngle = primaryTimeData.rawSecond * 6;

  let formattedDate = '';
  try {
    formattedDate = new Intl.DateTimeFormat('fr-FR', {
      timeZone: primaryTimezone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(time);
  } catch {
    formattedDate = time.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  const activeSecCity = secondaryCities[secondaryCityIndex % secondaryCities.length];
  const secTimeData = formatTimeForZone(activeSecCity.timezone || 'Asia/Tokyo');

  let diffHours = 0;
  try {
    const d1 = new Date(time.toLocaleString('en-US', { timeZone: primaryTimezone }));
    const d2 = new Date(time.toLocaleString('en-US', { timeZone: activeSecCity.timezone || 'Asia/Tokyo' }));
    diffHours = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60));
  } catch {
    // ignore
  }
  const diffStr = diffHours === 0 ? 'Même heure' : diffHours > 0 ? `+${diffHours}h` : `${diffHours}h`;

  const getWeekNumber = (d: Date) => {
    const target = new Date(d.valueOf());
    const dayNr = (d.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  };
  const weekNum = getWeekNumber(time);

  // Fond atmosphérique discret inspiré d'EmberDeck (adapté aux tokens Light/Dark)
  const Backdrop = () => (
    <>
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(ellipse 90% 70% at 85% 25%, var(--accent-soft), transparent 68%)',
        }}
      />
      <svg
        viewBox="0 0 320 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-1/2 opacity-[0.12] text-[var(--accent)] fill-current"
      >
        <path d="M0,120 L0,76 C55,44 105,88 168,54 C225,24 275,64 320,44 L320,120 Z" />
      </svg>
    </>
  );

  // Vue double fuseau (Medium / Large / Full)
  if (size === 'medium' || size === 'large' || size === 'full' || displayMode === 'dual') {
    return (
      <div className="relative flex flex-col h-full justify-between p-4 select-none overflow-hidden">
        <Backdrop />
        <div className="relative flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <ClockIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Horloge</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSecondaryCityIndex((prev) => (prev + 1) % secondaryCities.length)}
              className="h-7 px-2.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Changer de ville secondaire"
            >
              <ArrowRightLeft className="w-2.5 h-2.5 text-[var(--accent-text)]" />
              <span>{activeSecCity.name}</span>
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Options horloge"
                className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-3 my-auto pt-2">
          <div className="flex flex-col justify-between p-3.5 rounded-[16px] bg-[var(--bg-canvas)]/70 backdrop-blur-[2px] border border-[var(--border-default)]">
            <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="truncate">{primaryCityName}</span>
              {primaryTimeData.isDay ? (
                <Sun className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-1 font-bold tracking-tight tabular-nums text-3xl sm:text-4xl text-[var(--text-primary)] leading-none">
              <span>{primaryTimeData.digitalShort}</span>
              {showSeconds && (
                <span className="text-xs font-mono font-medium text-[var(--text-muted)]">
                  :{primaryTimeData.seconds}
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] capitalize truncate mt-2">
              {formattedDate}
            </div>
          </div>

          <div className="flex flex-col justify-between p-3.5 rounded-[16px] bg-[var(--bg-canvas)]/70 backdrop-blur-[2px] border border-[var(--border-default)]">
            <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="truncate">
                {activeSecCity.flag ? `${activeSecCity.flag} ` : ''}
                {activeSecCity.name}
              </span>
              {secTimeData.isDay ? (
                <Sun className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-1 font-bold tracking-tight tabular-nums text-3xl sm:text-4xl text-[var(--accent-text)] leading-none">
              <span>{secTimeData.digitalShort}</span>
              {showSeconds && (
                <span className="text-xs font-mono font-medium text-[var(--text-muted)]">
                  :{secTimeData.seconds}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-2">
              {diffStr} • {showWeekNumber ? `S${weekNum}` : activeSecCity.country}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Vue analogique (Small)
  if (displayMode === 'analog') {
    return (
      <div className="relative flex flex-col h-full items-center justify-between p-3.5 select-none overflow-hidden">
        <Backdrop />
        <div className="relative w-full flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
            {primaryCityName}
          </span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Options horloge"
              className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="relative w-24 h-24 my-auto flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="50" r="46" fill="var(--bg-canvas)" stroke="var(--border-strong)" strokeWidth="1.5" />
            {[...Array(12)].map((_, i) => {
              const angle = (i * 30 * Math.PI) / 180;
              const isMain = i % 3 === 0;
              return (
                <line
                  key={i}
                  x1={50 + 38 * Math.sin(angle)}
                  y1={50 - 38 * Math.cos(angle)}
                  x2={50 + 43 * Math.sin(angle)}
                  y2={50 - 43 * Math.cos(angle)}
                  stroke={isMain ? 'var(--accent)' : 'var(--border-strong)'}
                  strokeWidth={isMain ? '2.2' : '1'}
                  strokeLinecap="round"
                />
              );
            })}
            <line
              x1="50"
              y1="50"
              x2={50 + 22 * Math.sin((hourAngle * Math.PI) / 180)}
              y2={50 - 22 * Math.cos((hourAngle * Math.PI) / 180)}
              stroke="var(--text-primary)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1="50"
              y1="50"
              x2={50 + 32 * Math.sin((minuteAngle * Math.PI) / 180)}
              y2={50 - 32 * Math.cos((minuteAngle * Math.PI) / 180)}
              stroke="var(--text-secondary)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {showSeconds && (
              <line
                x1="50"
                y1="50"
                x2={50 + 36 * Math.sin((secondAngle * Math.PI) / 180)}
                y2={50 - 36 * Math.cos((secondAngle * Math.PI) / 180)}
                stroke="var(--accent)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            )}
            <circle cx="50" cy="50" r="3" fill="var(--accent)" />
          </svg>
        </div>

        <div className="relative font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
          {primaryTimeData.digitalShort}
        </div>
      </div>
    );
  }

  // Vue digitale hero (Small par défaut — style EmberDeck)
  return (
    <div className="relative flex flex-col h-full justify-between p-4 select-none overflow-hidden">
      <Backdrop />

      <div className="relative w-full flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] truncate">
          {primaryTimeData.isDay ? (
            <Sun className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />
          )}
          <span className="truncate">{primaryCityName}</span>
        </span>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Options horloge"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <Settings className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="relative my-auto">
        <div className="font-bold tracking-tight tabular-nums text-[2.65rem] sm:text-5xl text-[var(--text-primary)] leading-none flex items-baseline">
          <span>{primaryTimeData.digitalShort}</span>
          {showSeconds && (
            <span className="text-xs font-mono font-medium ml-1 text-[var(--accent-text)]">
              :{primaryTimeData.seconds}
            </span>
          )}
        </div>
        <div className="text-xs font-medium text-[var(--text-secondary)] capitalize truncate mt-2">
          {formattedDate}
        </div>
      </div>

      <div className="relative flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
        <span>{showWeekNumber ? `Semaine ${weekNum}` : primaryTimezone}</span>
        <span className="uppercase">{primaryTimeData.isDay ? 'Jour' : 'Nuit'}</span>
      </div>
    </div>
  );
};

export default ClockWidget;
