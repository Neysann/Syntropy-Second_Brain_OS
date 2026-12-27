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
  const showSeconds = settings?.showSeconds ?? true;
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
      const raw24h = parseInt(new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: 'numeric', hour12: false }).format(time), 10);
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

  // Vue double fuseau (Medium / Large)
  if (size === 'medium' || size === 'large' || displayMode === 'dual') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
          <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
            <ClockIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Horloge mondiale
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSecondaryCityIndex((prev) => (prev + 1) % secondaryCities.length)}
 className="h-6 px-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
              title="Changer de ville secondaire"
            >
              <ArrowRightLeft className="w-2.5 h-2.5" />
              <span>{activeSecCity.name}</span>
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Options horloge"
 className="h-6 w-6 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-auto">
          {[
            { label: primaryCityName, meta: formattedDate, data: primaryTimeData, foot: primaryTimezone, accent: false },
            { label: `${activeSecCity.flag || ''} ${activeSecCity.name}`.trim(), meta: `${diffStr} vs ${primaryCityName}`, data: secTimeData, foot: activeSecCity.country, accent: true },
          ].map((col) => (
            <div
              key={col.label}
 className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                <span className="truncate">{col.label}</span>
                {col.data.isDay ? <Sun className="w-3.5 h-3.5 text-[#D97706] flex-shrink-0" /> : <Moon className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />}
              </div>
              <div className="my-2 text-center">
                <div className={`font-mono text-2xl font-bold tracking-tight ${col.accent ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'}`}>
                  {col.data.digitalShort}
                  {showSeconds && <span className="text-xs font-normal text-[var(--text-muted)] ml-0.5">:{col.data.seconds}</span>}
                </div>
                <div className="font-mono text-[10px] text-[var(--text-muted)] capitalize truncate mt-0.5">{col.meta}</div>
              </div>
              <div className="font-mono text-[9px] text-[var(--text-muted)] text-center truncate">{col.foot}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-default)]">
          <span>{showWeekNumber ? `SEMAINE ${weekNum}` : primaryTimezone}</span>
          <span>{secondaryCities.length} fuseaux</span>
        </div>
      </div>
    );
  }

  // Vue analogique (Small)
  if (displayMode === 'analog') {
    return (
      <div className="flex flex-col h-full items-center justify-between p-3.5 select-none">
        <div className="w-full flex items-center justify-between">
          <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
            <ClockIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            {primaryCityName}
          </span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Options horloge"
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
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
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="50"
              y1="50"
              x2={50 + 32 * Math.sin((minuteAngle * Math.PI) / 180)}
              y2={50 - 32 * Math.cos((minuteAngle * Math.PI) / 180)}
              stroke="var(--text-secondary)"
              strokeWidth="2"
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

        <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">{primaryTimeData.digitalShort}</div>
      </div>
    );
  }

  // Vue digitale (Small par défaut)
  return (
    <div className="flex flex-col h-full justify-between p-3.5 select-none">
      <div className="w-full flex items-center justify-between border-b border-[var(--border-default)] pb-1.5">
        <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
          <ClockIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          Horloge
        </span>
        <div className="flex items-center gap-1">
          <span className="font-mono text-[10px] text-[var(--text-muted)] truncate max-w-[75px]">{primaryCityName}</span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Options horloge"
 className="p-0.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="my-auto text-center">
        <div className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] flex items-baseline justify-center">
          <span>{primaryTimeData.digitalShort}</span>
          {showSeconds && (
            <span className="text-xs font-medium ml-1 text-[var(--accent-text)]">:{primaryTimeData.seconds}</span>
          )}
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] capitalize truncate mt-1">{formattedDate}</div>
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-default)]">
        <span className="flex items-center gap-1">
          {primaryTimeData.isDay ? <Sun className="w-3 h-3 text-[#D97706]" /> : <Moon className="w-3 h-3 text-[var(--accent-text)]" />}
          {primaryTimeData.isDay ? 'Jour' : 'Nuit'}
        </span>
        {showWeekNumber && <span>S{weekNum}</span>}
      </div>
    </div>
  );
};

export default ClockWidget;
