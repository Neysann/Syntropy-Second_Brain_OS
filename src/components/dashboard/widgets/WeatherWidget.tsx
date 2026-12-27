'use client';

import React, { useState, useEffect } from 'react';
import { CloudSun, Sun, CloudRain, Cloud, Snowflake, Wind, MapPin, Droplets, Settings } from 'lucide-react';
import { WidgetSize, WeatherWidgetSettings } from '@/types/dashboard';

interface HourlyForecastItem {
  hour: string;
  temp: number;
  iconCode: number;
}

interface WeatherData {
  temp: number;
  condition: string;
  minTemp: number;
  maxTemp: number;
  city: string;
  code: number;
  windSpeed?: number;
  humidity?: number;
  hourly?: HourlyForecastItem[];
}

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

  const [weather, setWeather] = useState<WeatherData>({
    temp: tempUnit === 'fahrenheit' ? 65 : 18,
    condition: 'Ensoleillé',
    minTemp: tempUnit === 'fahrenheit' ? 50 : 10,
    maxTemp: tempUnit === 'fahrenheit' ? 68 : 19,
    city,
    code: 1,
    windSpeed: 14,
    humidity: 58,
    hourly: [
      { hour: 'Maint.', temp: tempUnit === 'fahrenheit' ? 65 : 18, iconCode: 1 },
      { hour: '+1h', temp: tempUnit === 'fahrenheit' ? 66 : 19, iconCode: 0 },
      { hour: '+2h', temp: tempUnit === 'fahrenheit' ? 65 : 18, iconCode: 2 },
      { hour: '+3h', temp: tempUnit === 'fahrenheit' ? 63 : 17, iconCode: 2 },
    ],
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const fetchWeather = async () => {
      try {
        setIsLoading(true);
        const tempUnitParam = tempUnit === 'fahrenheit' ? '&temperature_unit=fahrenheit' : '';
        const windUnitParam = windUnit === 'mph' ? '&wind_speed_unit=mph' : '';
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=${encodeURIComponent(
          timezone
        )}${tempUnitParam}${windUnitParam}`;
        const res = await fetch(url);
        if (res.ok && !isCancelled) {
          const data = await res.json();
          const currentTemp = Math.round(data.current?.temperature_2m ?? 18);
          const max = Math.round(data.daily?.temperature_2m_max?.[0] ?? currentTemp + 2);
          const min = Math.round(data.daily?.temperature_2m_min?.[0] ?? currentTemp - 5);
          const code = data.current?.weather_code ?? 1;
          const currentWind = Math.round(data.current?.wind_speed_10m ?? 12);
          const currentHumidity = Math.round(data.current?.relative_humidity_2m ?? 60);

          let condText = 'Ciel dégagé';
          if (code >= 1 && code <= 3) condText = 'Nuages épars';
          else if (code >= 45 && code <= 48) condText = 'Brouillard';
          else if (code >= 51 && code <= 67) condText = 'Pluie légère';
          else if (code >= 71 && code <= 77) condText = 'Neige';
          else if (code >= 80 && code <= 82) condText = 'Averses';
          else if (code >= 95) condText = 'Orage';

          let computedHourly: HourlyForecastItem[] = [];
          if (data.hourly?.time && data.hourly?.temperature_2m) {
            const nowIso = new Date().toISOString().slice(0, 13);
            let startIndex = (data.hourly.time as string[]).findIndex((t) => t.startsWith(nowIso));
            if (startIndex === -1) startIndex = 0;
            computedHourly = [0, 1, 2, 3].map((offset, i) => {
              const idx = startIndex + offset;
              const tStr = data.hourly.time[idx];
              const label = i === 0 ? 'Maint.' : tStr?.split('T')[1]?.slice(0, 5) || `+${i}h`;
              return {
                hour: label,
                temp: Math.round(data.hourly.temperature_2m[idx] ?? currentTemp),
                iconCode: data.hourly.weather_code?.[idx] ?? code,
              };
            });
          }

          setWeather({
            temp: currentTemp,
            condition: condText,
            minTemp: min,
            maxTemp: max,
            city,
            code,
            windSpeed: currentWind,
            humidity: currentHumidity,
            hourly: computedHourly.length > 0 ? computedHourly : undefined,
          });
        }
      } catch (err) {
        console.warn('Erreur météo Open-Meteo', err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    fetchWeather();
    const interval = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [latitude, longitude, timezone, tempUnit, windUnit, city]);

  const renderIcon = (code = weather.code, className = 'w-8 h-8') => {
    if (code === 0) return <Sun className={`${className} text-[#D97706]`} />;
    if (code >= 1 && code <= 3) return <CloudSun className={`${className} text-[#D97706]`} />;
    if ((code >= 51 && code <= 67) || code >= 80) return <CloudRain className={`${className} text-[#3B82F6]`} />;
    if (code >= 71 && code <= 77) return <Snowflake className={`${className} text-[#60A5FA]`} />;
    return <Cloud className={`${className} text-[var(--text-secondary)]`} />;
  };

  const unitLabel = tempUnit === 'fahrenheit' ? '°F' : '°C';
  const windUnitLabel = windUnit === 'mph' ? 'mph' : 'km/h';
  const hourlyForecast = weather.hourly || [];

  if (size === 'medium' || size === 'large') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
          <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
            <CloudSun className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Météo & prévisions
            {isLoading && <span className="text-[9px] text-[var(--accent-text)]">sync</span>}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
 className="h-6 px-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-2.5 h-2.5 text-[var(--accent-text)]" />
              <span className="truncate max-w-[120px]">{weather.city}</span>
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Options météo"
 className="h-6 w-6 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-auto items-center">
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex items-center gap-3">
            <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-default)] flex-shrink-0">
              {renderIcon(weather.code, 'w-9 h-9')}
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-2xl font-bold text-[var(--text-primary)]">{weather.temp}°</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">{unitLabel}</span>
              </div>
              <div className="text-xs font-medium text-[var(--text-secondary)] truncate">{weather.condition}</div>
              <div className="flex items-center gap-2 font-mono text-[10px] mt-0.5">
                <span className="text-[#16A34A]">↑{weather.maxTemp}°</span>
                <span className="text-[#3B82F6]">↓{weather.minTemp}°</span>
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)]">
            <span className="label-caps text-[9px] block mb-1.5">{showHourly ? 'Prochaines heures' : 'Détails'}</span>
            {showHourly ? (
              <div className="grid grid-cols-4 gap-1 text-center">
                {hourlyForecast.map((slot, idx) => (
                  <div
                    key={idx}
 className={`p-1.5 rounded-[var(--radius-sm)] border flex flex-col items-center gap-1 ${
                      idx === 0
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-default)]'
                    }`}
                  >
                    <span className="font-mono text-[9px] text-[var(--text-muted)]">{slot.hour}</span>
                    {renderIcon(slot.iconCode, 'w-3.5 h-3.5')}
                    <span className="font-mono text-[10px] font-semibold text-[var(--text-primary)]">{slot.temp}°</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1"><Wind className="w-3.5 h-3.5" /> Vent</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">{weather.windSpeed} {windUnitLabel}</span>
                </div>
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1"><Droplets className="w-3.5 h-3.5" /> Humidité</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">{weather.humidity}%</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-default)]">
          {showWind && (
            <span className="flex items-center gap-1">
              <Wind className="w-3 h-3" /> {weather.windSpeed} {windUnitLabel}
            </span>
          )}
          {showHumidity && (
            <span className="flex items-center gap-1">
              <Droplets className="w-3 h-3" /> {weather.humidity}%
            </span>
          )}
          <span>{city.split(',')[0]}</span>
        </div>
      </div>
    );
  }

  // Format small
  return (
    <div className="flex flex-col h-full justify-between p-3.5 select-none">
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-1.5">
        <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
          <CloudSun className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          Météo
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSettings}
 className="font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] truncate max-w-[80px] cursor-pointer"
          >
            {weather.city.split(',')[0]}
          </button>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Options météo"
 className="p-0.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 my-auto">
        <div className="p-2 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)]">
          {renderIcon(weather.code, 'w-8 h-8')}
        </div>
        <div>
          <div className="flex items-baseline gap-0.5">
            <span className="font-mono text-3xl font-bold text-[var(--text-primary)]">{weather.temp}°</span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">{unitLabel}</span>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)] block truncate max-w-[92px]">
            {weather.condition}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-default)]">
        <span className="truncate max-w-[95px]">{weather.city.split(',')[0]}</span>
        <div className="flex items-center gap-2">
          <span className="text-[#16A34A]">↑{weather.maxTemp}°</span>
          <span className="text-[#3B82F6]">↓{weather.minTemp}°</span>
        </div>
      </div>
    </div>
  );
};

export default WeatherWidget;
