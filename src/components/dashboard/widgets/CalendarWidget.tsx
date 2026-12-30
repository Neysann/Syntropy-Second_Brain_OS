'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Calendar as CalendarIcon, Plus, ChevronRight, CheckSquare, CalendarDays, X } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { WidgetSize } from '@/types/dashboard';
import { buildUpcomingItems, getLocalDateStr } from '../dashboardHelpers';

interface CalendarWidgetProps {
  size?: WidgetSize;
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({ size = 'medium' }) => {
  const { events, tasks, addEvent } = useData();
  const [now, setNow] = useState<Date>(() => new Date());
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('11:00');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const todayStr = useMemo(() => getLocalDateStr(now), [now]);
  const todayDate = now.getDate();
  const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(now);

  const upcomingItems = useMemo(() => buildUpcomingItems(events, tasks, now), [events, tasks, now]);
  const nextItem = upcomingItems[0];
  const restItems = upcomingItems.slice(1);

  const handleAddEvent = async () => {
    if (!newTitle.trim()) return;
    try {
      await addEvent({
        title: newTitle.trim(),
        startDate: `${todayStr}T${newTime}:00`,
        color: '#726eff',
        category: 'event',
        source: 'manual',
      });
      setNewTitle('');
      setIsAddOpen(false);
    } catch (err) {
      console.error("Erreur lors de l'ajout de l'événement:", err);
    }
  };

  const daysInMonth = useMemo(() => {
    const year = now.getFullYear();
    const month = now.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
    return { totalDays, firstDayIndex };
  }, [now]);

  // 1. SMALL (1×1) : Carte « Prochain événement » façon EmberDeck
  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <CalendarIcon className="w-3.5 h-3.5 text-[var(--tone-coral-text)]" />
            <span>Agenda</span>
          </span>
          <Link
            href="/calendar"
            aria-label="Ouvrir le calendrier"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div
          className={`my-auto rounded-[16px] p-3 border ${
            nextItem?.isToday
              ? 'bg-[var(--tone-coral-soft)] border-[var(--tone-coral-border)]'
              : 'bg-[var(--bg-canvas)] border-[var(--border-default)]'
          }`}
        >
          {nextItem ? (
            <>
              <span
                className={`block font-mono text-[10px] font-semibold ${
                  nextItem.isToday ? 'text-[var(--tone-coral-text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {nextItem.countdownLabel} • {nextItem.timeStr}
              </span>
              <h4 className="text-sm font-bold text-[var(--text-primary)] line-clamp-2 leading-snug mt-1">
                {nextItem.title}
              </h4>
            </>
          ) : (
            <div className="text-xs text-[var(--text-muted)]">
              <span className="block font-semibold text-[var(--text-primary)]">Rien de prévu</span>
              <span className="text-[11px]">Journée libre</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <span>{upcomingItems.length} à venir</span>
          <Link href="/calendar" className="text-[var(--accent-text)] font-medium hover:underline">
            Voir tout
          </Link>
        </div>
      </div>
    );
  }

  // 2. MEDIUM (2×1) : Prochain RDV surligné + file des suivants + ajout express
  if (size === 'medium') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <CalendarIcon className="w-3.5 h-3.5 text-[var(--tone-coral-text)]" />
            <span>Agenda</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsAddOpen((v) => !v)}
              className="h-6 px-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
              title="Ajouter un événement aujourd'hui"
            >
              {isAddOpen ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              <span>{isAddOpen ? 'Fermer' : 'Ajouter'}</span>
            </button>
            <Link
              href="/calendar"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Ouvrir l'agenda complet"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {isAddOpen && (
          <div className="flex items-center gap-1.5 p-1.5 rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--accent-border)]">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="h-7 px-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono text-[11px] text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddEvent()}
              placeholder="Nouvel événement..."
              className="flex-1 min-w-0 h-7 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddEvent}
              className="h-7 px-3 rounded-[8px] bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
          {/* Bloc mis en avant : prochain événement */}
          <div
            className={`sm:col-span-6 rounded-[16px] p-3.5 border flex flex-col justify-between ${
              nextItem?.isToday
                ? 'bg-[var(--tone-coral-soft)] border-[var(--tone-coral-border)]'
                : 'bg-[var(--bg-canvas)] border-[var(--border-default)]'
            }`}
          >
            {nextItem ? (
              <>
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className={nextItem.isToday ? 'text-[var(--tone-coral-text)] font-semibold' : 'text-[var(--text-muted)]'}>
                    {nextItem.countdownLabel}
                  </span>
                  <span className="text-[var(--text-secondary)]">{nextItem.timeStr}</span>
                </div>
                <div className="mt-2">
                  <h4 className="text-sm font-bold text-[var(--text-primary)] line-clamp-2 leading-snug">
                    {nextItem.title}
                  </h4>
                  <span className="text-[10px] text-[var(--text-muted)] capitalize block mt-1">
                    {nextItem.type === 'task' ? 'Échéance tâche' : 'Calendrier'}
                  </span>
                </div>
              </>
            ) : (
              <div className="my-auto text-xs text-[var(--text-muted)]">
                <p className="font-semibold text-[var(--text-primary)]">Aucun événement à venir</p>
                <p className="text-[11px] mt-0.5">Profite d&apos;une journée dégagée.</p>
              </div>
            )}
          </div>

          {/* Liste des prochains */}
          <div className="sm:col-span-6 flex flex-col gap-1.5 overflow-y-auto pr-0.5">
            {restItems.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="px-2.5 py-2 rounded-[12px] bg-[var(--bg-canvas)]/75 border border-[var(--border-default)] flex items-center gap-2 min-w-0"
              >
                <span className="w-1.5 h-5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[var(--text-primary)] truncate leading-tight">
                    {item.title}
                  </p>
                  <p className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                    {item.countdownLabel} • {item.timeStr}
                  </p>
                </div>
                {item.type === 'task' && <CheckSquare className="w-3 h-3 text-[var(--text-muted)] flex-shrink-0" />}
              </div>
            ))}
            {restItems.length === 0 && (
              <div className="my-auto text-center text-[11px] text-[var(--text-muted)] italic">
                Pas d&apos;autre échéance
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. LARGE & FULL (2×2 / 4×1) : Calendrier mensuel + Prochain RDV + Liste
  return (
    <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-[var(--tone-coral-text)]" />
          <h3 className="text-sm font-bold capitalize text-[var(--text-primary)]">{monthName}</h3>
        </div>
        <Link
          href="/calendar"
          className="h-7 px-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-colors"
        >
          <span>Ouvrir l&apos;agenda</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 flex-1 min-h-0">
        {/* Mini calendrier mensuel */}
        <div className="p-3.5 rounded-[18px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col justify-between">
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono font-semibold text-[var(--text-muted)] mb-2">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center flex-1 items-center">
            {Array.from({ length: daysInMonth.firstDayIndex }).map((_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth.totalDays }).map((_, i) => {
              const dayNum = i + 1;
              const isToday = dayNum === todayDate;
              return (
                <div
                  key={`day-${dayNum}`}
                  className={`flex items-center justify-center rounded-[10px] text-[11px] font-mono h-7 tabular-nums ${
                    isToday
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {dayNum}
                </div>
              );
            })}
          </div>
        </div>

        {/* Prochain événement + file */}
        <div className="flex flex-col gap-2 min-h-0 overflow-hidden">
          {nextItem && (
            <div
              className={`rounded-[16px] p-3.5 border flex-shrink-0 ${
                nextItem.isToday
                  ? 'bg-[var(--tone-coral-soft)] border-[var(--tone-coral-border)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-default)]'
              }`}
            >
              <span className="font-mono text-[10px] font-semibold text-[var(--tone-coral-text)]">
                {nextItem.countdownLabel} • {nextItem.timeStr}
              </span>
              <h4 className="text-sm font-bold text-[var(--text-primary)] truncate mt-0.5">{nextItem.title}</h4>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {(nextItem ? restItems : upcomingItems).map((ev) => (
              <div
                key={ev.id}
                className="p-2.5 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex items-center gap-2.5"
              >
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: ev.color }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{ev.title}</p>
                  <p className="text-[10px] font-mono text-[var(--text-muted)]">
                    {ev.countdownLabel} • {ev.timeStr}
                  </p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />
              </div>
            ))}
            {upcomingItems.length === 0 && (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">Aucun événement à venir</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalendarWidget;
