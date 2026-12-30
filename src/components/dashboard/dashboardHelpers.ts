'use client';

import type { CalendarEvent, Task } from '@/types';

export interface DailyForecastItem {
  dayLabel: string;
  date: string;
  minTemp: number;
  maxTemp: number;
  code: number;
}

export interface HourlyForecastItem {
  hour: string;
  temp: number;
  iconCode: number;
}

export interface SharedWeatherData {
  temp: number;
  condition: string;
  minTemp: number;
  maxTemp: number;
  city: string;
  code: number;
  windSpeed: number;
  humidity: number;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  updatedAt: number;
}

export function getWeatherConditionLabel(code: number): string {
  if (code === 0) return 'Ciel dégagé';
  if (code === 1) return 'Peu nuageux';
  if (code === 2) return 'Partiellement nuageux';
  if (code === 3) return 'Couvert';
  if (code >= 45 && code <= 48) return 'Brouillard';
  if (code >= 51 && code <= 57) return 'Bruine';
  if (code >= 61 && code <= 67) return 'Pluie';
  if (code >= 71 && code <= 77) return 'Neige';
  if (code >= 80 && code <= 82) return 'Averses';
  if (code >= 95) return 'Orage';
  return 'Variable';
}

const WEATHER_CACHE_PREFIX = 'syntropy_weather_cache_v2_';
const CACHE_TTL_MS = 20 * 60 * 1000;

export async function fetchOpenMeteoWeather(params: {
  latitude: number;
  longitude: number;
  timezone: string;
  city: string;
  tempUnit: 'celsius' | 'fahrenheit';
  windUnit: 'kmh' | 'mph';
  force?: boolean;
}): Promise<SharedWeatherData | null> {
  const { latitude, longitude, timezone, city, tempUnit, windUnit, force } = params;
  const cacheKey = `${WEATHER_CACHE_PREFIX}${latitude.toFixed(2)}_${longitude.toFixed(2)}_${tempUnit}_${windUnit}`;

  if (!force && typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SharedWeatherData;
        if (parsed && Date.now() - parsed.updatedAt < CACHE_TTL_MS && Array.isArray(parsed.daily)) {
          return { ...parsed, city };
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  try {
    const tempUnitParam = tempUnit === 'fahrenheit' ? '&temperature_unit=fahrenheit' : '';
    const windUnitParam = windUnit === 'mph' ? '&wind_speed_unit=mph' : '';
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=${encodeURIComponent(
      timezone
    )}${tempUnitParam}${windUnitParam}`;

    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();

    const currentTemp = Math.round(data.current?.temperature_2m ?? 18);
    const code = data.current?.weather_code ?? 1;
    const maxTemp = Math.round(data.daily?.temperature_2m_max?.[0] ?? currentTemp + 3);
    const minTemp = Math.round(data.daily?.temperature_2m_min?.[0] ?? currentTemp - 4);
    const windSpeed = Math.round(data.current?.wind_speed_10m ?? 12);
    const humidity = Math.round(data.current?.relative_humidity_2m ?? 58);

    const hourly: HourlyForecastItem[] = [];
    if (Array.isArray(data.hourly?.time) && Array.isArray(data.hourly?.temperature_2m)) {
      const nowLocal = new Date();
      const nowDateHour = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(
        nowLocal.getDate()
      ).padStart(2, '0')}T${String(nowLocal.getHours()).padStart(2, '0')}`;
      let startIdx = (data.hourly.time as string[]).findIndex((t) => t.startsWith(nowDateHour));
      if (startIdx === -1) startIdx = 0;

      for (let i = 0; i < 5; i++) {
        const idx = startIdx + i;
        const tStr = data.hourly.time[idx];
        if (!tStr) break;
        const label = i === 0 ? 'Maint.' : tStr.split('T')[1]?.slice(0, 5) || `+${i}h`;
        hourly.push({
          hour: label,
          temp: Math.round(data.hourly.temperature_2m[idx] ?? currentTemp),
          iconCode: data.hourly.weather_code?.[idx] ?? code,
        });
      }
    }

    const daily: DailyForecastItem[] = [];
    if (Array.isArray(data.daily?.time)) {
      for (let i = 0; i < Math.min(5, data.daily.time.length); i++) {
        const dateStr = data.daily.time[i] as string;
        const d = new Date(`${dateStr}T12:00:00`);
        const dayLabel =
          i === 0
            ? "Auj."
            : new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
                .format(d)
                .replace('.', '')
                .replace(/^./, (c) => c.toUpperCase());
        daily.push({
          dayLabel,
          date: dateStr,
          minTemp: Math.round(data.daily.temperature_2m_min?.[i] ?? minTemp),
          maxTemp: Math.round(data.daily.temperature_2m_max?.[i] ?? maxTemp),
          code: data.daily.weather_code?.[i] ?? code,
        });
      }
    }

    const result: SharedWeatherData = {
      temp: currentTemp,
      condition: getWeatherConditionLabel(code),
      minTemp,
      maxTemp,
      city,
      code,
      windSpeed,
      humidity,
      hourly,
      daily,
      updatedAt: Date.now(),
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(result));
      } catch {
        // ignore quota errors
      }
    }

    return result;
  } catch (err) {
    console.warn('Erreur météo Open-Meteo', err);
    return null;
  }
}

export interface UpcomingItem {
  id: string;
  title: string;
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm or 'Journée'
  timestamp: number;
  hasExplicitTime: boolean;
  isToday: boolean;
  isTomorrow: boolean;
  countdownLabel: string;
  color: string;
  type: 'event' | 'task';
  category?: string;
}

export function getLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatCountdownLabel(target: Date, now: Date, hasExplicitTime: boolean): string {
  const todayStr = getLocalDateStr(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = getLocalDateStr(tomorrow);
  const targetStr = getLocalDateStr(target);

  if (!hasExplicitTime) {
    if (targetStr === todayStr) return "Aujourd'hui";
    if (targetStr === tomorrowStr) return 'Demain';
    return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(target);
  }

  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin < -60) return "Aujourd'hui";
  if (diffMin <= 0) return 'En cours';
  if (diffMin < 60) return `Dans ${diffMin} min`;
  if (diffMin < 180 && targetStr === todayStr) {
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return m > 0 ? `Dans ${h}h${String(m).padStart(2, '0')}` : `Dans ${h}h`;
  }
  if (targetStr === todayStr) return "Aujourd'hui";
  if (targetStr === tomorrowStr) return 'Demain';
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(target);
}

export function buildUpcomingItems(
  events: CalendarEvent[],
  tasks: Task[],
  now: Date = new Date()
): UpcomingItem[] {
  const todayStr = getLocalDateStr(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = getLocalDateStr(tomorrow);
  const cutoffTs = now.getTime() - 60 * 60 * 1000; // keep events started < 1h ago

  const items: UpcomingItem[] = [];

  for (const ev of events) {
    if (!ev.startDate) continue;
    const datePart = ev.startDate.split('T')[0];
    if (datePart < todayStr) continue;

    const hasExplicitTime = ev.startDate.includes('T');
    const timeStr = hasExplicitTime ? ev.startDate.split('T')[1].slice(0, 5) : 'Journée';
    const target = hasExplicitTime ? new Date(`${datePart}T${timeStr}:00`) : new Date(`${datePart}T09:00:00`);
    if (Number.isNaN(target.getTime())) continue;
    if (datePart === todayStr && hasExplicitTime && target.getTime() < cutoffTs) continue;

    items.push({
      id: ev.id,
      title: ev.title,
      dateStr: datePart,
      timeStr,
      timestamp: hasExplicitTime ? target.getTime() : new Date(`${datePart}T23:59:00`).getTime(),
      hasExplicitTime,
      isToday: datePart === todayStr,
      isTomorrow: datePart === tomorrowStr,
      countdownLabel: formatCountdownLabel(target, now, hasExplicitTime),
      color: ev.color || 'var(--accent)',
      type: 'event',
      category: ev.category || 'event',
    });
  }

  for (const t of tasks) {
    if (!t.dueDate || t.status === 'done') continue;
    const datePart = t.dueDate.split('T')[0];
    if (datePart < todayStr) continue;
    const target = new Date(`${datePart}T18:00:00`);
    if (Number.isNaN(target.getTime())) continue;

    items.push({
      id: `task-${t.id}`,
      title: t.title,
      dateStr: datePart,
      timeStr: 'Échéance',
      timestamp: target.getTime(),
      hasExplicitTime: false,
      isToday: datePart === todayStr,
      isTomorrow: datePart === tomorrowStr,
      countdownLabel: formatCountdownLabel(target, now, false),
      color: t.priority === 'urgent' || t.priority === 'high' ? 'var(--color-status-danger)' : 'var(--accent)',
      type: 'task',
      category: t.category,
    });
  }

  return items.sort((a, b) => a.timestamp - b.timestamp);
}
