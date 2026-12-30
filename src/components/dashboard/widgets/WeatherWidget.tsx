'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CloudSun, Sun, CloudRain, Cloud, Snowflake, Wind, Droplets, Settings } from 'lucide-react';
import { WidgetSize, WeatherWidgetSettings } from '@/types/dashboard';
import { fetchOpenMeteoWeather, SharedWeatherData } from '../dashboardHelpers';

interface WeatherWidgetProps {
  size?: WidgetSize;
  settings?: WeatherWidgetSettings;
  onOpenSettings?: () => void;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ size = 'small', settings, onOpenSettings }) => {
  const city = settings?.city || 'Paris, France';
  const latitude = settings?.latitude ?? 48.8566;
  const longitude = settings?.longitude ?? 2.3522;
  const timezone = settings?.timezone || 'Europe/Paris';
  const tempUnit = settings?.temperatureUnit || 'celsius';
  const windUnit = settings?.windSpeedUnit || 'kmh';
  const showWind = settings?.showWind ?? true;
  const showHumidity = settings?.showHumidity ?? true;
  const showHourly = settings?.showHourlyForecast ?? true;

  const [weather, setWeather] = useState<SharedWeatherData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const load = async () => {
      setIsLoading(true);
      const data = await fetchOpenMeteoWeather({ latitude, longitude, timezone, city, tempUnit, windUnit });
      if (!isCancelled && data) setWeather(data);
      if (!isCancelled) setIsLoading(false);
    };
    load();
    const interval = setInterval(load, 30 * 60 * 1000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [latitude, longitude, timezone, tempUnit, windUnit, city]);

  const renderIcon = (code = weather?.code ?? 1, className = 'w-6 h-6') => {
    if (code === 0) return <Sun className={`${className} text-amber-500`} />;
    if (code >= 1 && code <= 3) return <CloudSun className={`${className} text-amber-500`} />;
    if ((code >= 51 && code <= 67) || code >= 80) return <CloudRain className={`${className} text-sky-500`} />;
    if (code >= 71 && code <= 77) return <Snowflake className={`${className} text-sky-300`} />;
    return <Cloud className={`${className} text-[var(--text-secondary)]`} />;
  };

  const rangeBounds = useMemo(() => {
    if (!weather?.daily?.length) return { min: 0, max: 20 };
    return {
      min: Math.min(...weather.daily.map((d) => d.minTemp)),
      max: Math.max(...weather.daily.map((d) => d.maxTemp)),
    };
  }, [weather]);

  const shortCity = city.split(',')[0];
  const windUnitLabel = windUnit === 'mph' ? 'mph' : 'km/h';

  // Format Medium / Large / Full : style EmberDeck (gros chiffre + bande horaire + barres min/max)
  if (size === 'medium' || size === 'large' || size === 'full') {
    const isTall = size === 'large';
    const maxDays = isTall ? 5 : 3;

    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2.5 overflow-hidden">
        {/* En-tête minimal */}
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <CloudSun className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Météo</span>
            {isLoading && <span className="text-[10px] font-mono text-[var(--text-muted)]">…</span>}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors truncate max-w-[130px] cursor-pointer"
            >
              {shortCity}
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Options météo"
                className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Corps principal */}
        <div className={`grid ${isTall ? 'grid-cols-1 gap-4' : 'grid-cols-1 sm:grid-cols-12 gap-3'} my-auto items-center`}>
          {/* Température actuelle + condition */}
          <div className={`${isTall ? '' : 'sm:col-span-5'} flex items-center gap-3`}>
            {renderIcon(weather?.code ?? 1, isTall ? 'w-12 h-12' : 'w-10 h-10')}
            <div className="min-w-0">
              <div className="text-4xl font-bold tracking-tight tabular-nums leading-none text-[var(--text-primary)]">
                {weather ? `${weather.temp}°` : '—'}
              </div>
              <div className="text-xs text-[var(--text-secondary)] truncate mt-1">
                {weather?.condition || 'Chargement…'}
              </div>
              {weather && (
                <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  <span>↑{weather.maxTemp}°</span>
                  <span>↓{weather.minTemp}°</span>
                  {showHumidity && (
                    <span className="inline-flex items-center gap-0.5">
                      <Droplets className="w-2.5 h-2.5" />
                      {weather.humidity}%
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bande horaire */}
          {showHourly && weather && weather.hourly.length > 0 && (
            <div className={`${isTall ? '' : 'sm:col-span-7'} grid grid-cols-5 gap-1`}>
              {weather.hourly.slice(0, 5).map((slot, idx) => (
                <div
                  key={idx}
                  className={`py-2 px-1 rounded-[12px] flex flex-col items-center gap-1 ${
                    idx === 0
                      ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)]'
                      : 'bg-[var(--bg-canvas)]/60 border border-transparent'
                  }`}
                >
                  <span className="font-mono text-[9px] text-[var(--text-muted)]">{slot.hour}</span>
                  {renderIcon(slot.iconCode, 'w-4 h-4')}
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--text-primary)]">
                    {slot.temp}°
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Prévisions journalières avec barres min/max horizontales façon EmberDeck */}
        {weather && weather.daily.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
            {weather.daily.slice(0, maxDays).map((d) => {
              const span = Math.max(1, rangeBounds.max - rangeBounds.min);
              const leftPct = ((d.minTemp - rangeBounds.min) / span) * 100;
              const widthPct = Math.max(12, ((d.maxTemp - d.minTemp) / span) * 100);
              return (
                <div key={d.date} className="grid grid-cols-[40px_22px_28px_1fr_28px] items-center gap-2 text-[11px]">
                  <span className="text-[var(--text-secondary)] font-medium">{d.dayLabel}</span>
                  {renderIcon(d.code, 'w-3.5 h-3.5')}
                  <span className="font-mono text-[10px] text-[var(--text-muted)] text-right tabular-nums">
                    {d.minTemp}°
                  </span>
                  <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] relative overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] absolute"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-[var(--text-primary)] tabular-nums">
                    {d.maxTemp}°
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {isTall && weather && (showWind || showHumidity) && (
          <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] pt-1">
            {showWind && (
              <span className="flex items-center gap-1">
                <Wind className="w-3 h-3" /> {weather.windSpeed} {windUnitLabel}
              </span>
            )}
            {showHumidity && (
              <span className="flex items-center gap-1">
                <Droplets className="w-3 h-3" /> {weather.humidity}% humidité
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // Format Small (1×1) : chiffre massif + ville + barre min/max compacte
  const todaySpan = Math.max(1, (weather?.maxTemp ?? 20) - (weather?.minTemp ?? 10));
  const currentPosPct = weather
    ? Math.min(100, Math.max(0, ((weather.temp - weather.minTemp) / todaySpan) * 100))
    : 50;

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="flex items-center justify-between gap-1.5">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] truncate">
          <CloudSun className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />
          <span className="truncate">{shortCity}</span>
        </span>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Options météo"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <Settings className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 my-auto">
        <div>
          <div className="text-[2.6rem] sm:text-5xl font-bold tracking-tight tabular-nums leading-none text-[var(--text-primary)]">
            {weather ? `${weather.temp}°` : '—'}
          </div>
          <span className="text-[11px] text-[var(--text-secondary)] block truncate max-w-[115px] mt-1.5">
            {weather?.condition || 'Chargement…'}
          </span>
        </div>
        {renderIcon(weather?.code ?? 1, 'w-10 h-10 flex-shrink-0')}
      </div>

      <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
        <span>{weather ? `${weather.minTemp}°` : '—'}</span>
        <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-subtle)] relative">
          <div className="h-full rounded-full bg-[var(--accent)]/60 w-full" />
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[var(--text-primary)] border-2 border-[var(--bg-surface)]"
            style={{ left: `${currentPosPct}%` }}
          />
        </div>
        <span className="text-[var(--text-primary)] font-semibold">
          {weather ? `${weather.maxTemp}°` : '—'}
        </span>
      </div>
    </div>
  );
};

export default WeatherWidget;
