'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FolderGit2,
  Clock,
  ArrowUpRight,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { useTheme } from '@/context/ThemeContext';
import { useSettings } from '@/context/SettingsContext';
import { Project, CalendarEvent } from '@/types';

export const CalendarWidget: React.FC = () => {
  const { projects, tasks, events } = useData();
  const { theme } = useTheme();
  const { settings } = useSettings();

  // Date actuelle pour la navigation
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthName = useMemo(() => {
    return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(currentDate);
  }, [currentDate]);

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(today.toISOString().split('T')[0]);
  };

  // Calcul des jours du mois selon le premier jour de la semaine
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startDayOfWeek =
      settings.firstDayOfWeek === 'sunday'
        ? firstDayOfMonth.getDay()
        : firstDayOfMonth.getDay() === 0
        ? 6
        : firstDayOfMonth.getDay() - 1;

    const days: {
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      projects: Project[];
      events: CalendarEvent[];
    }[] = [];

    const todayStr = new Date().toISOString().split('T')[0];

    // Jours du mois précédent pour combler la première semaine
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const dateStr = prevDate.toISOString().split('T')[0];
      const projs = projects.filter((p) => p.deadline && p.deadline.startsWith(dateStr));
      const evs = (events || []).filter((e) => {
        const s = e.startDate.split('T')[0];
        const end = (e.endDate || e.startDate).split('T')[0];
        return dateStr >= s && dateStr <= end;
      });
      days.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        projects: projs,
        events: evs,
      });
    }

    // Jours du mois courant
    for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
      const d = new Date(year, month, day);
      // Format YYYY-MM-DD avec padding
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const projs = projects.filter((p) => p.deadline && p.deadline.startsWith(dateStr));
      const evs = (events || []).filter((e) => {
        const s = e.startDate.split('T')[0];
        const end = (e.endDate || e.startDate).split('T')[0];
        return dateStr >= s && dateStr <= end;
      });

      days.push({
        dateStr,
        dayNumber: day,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        projects: projs,
        events: evs,
      });
    }

    // Compléter la dernière semaine
    const remaining = (7 - (days.length % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const nextDate = new Date(year, month + 1, day);
      const dateStr = nextDate.toISOString().split('T')[0];
      const projs = projects.filter((p) => p.deadline && p.deadline.startsWith(dateStr));
      const evs = (events || []).filter((e) => {
        const s = e.startDate.split('T')[0];
        const end = (e.endDate || e.startDate).split('T')[0];
        return dateStr >= s && dateStr <= end;
      });
      days.push({
        dateStr,
        dayNumber: day,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        projects: projs,
        events: evs,
      });
    }

    return days;
  }, [year, month, projects, events, settings.firstDayOfWeek]);

  // Événements pour la date sélectionnée
  const selectedDateEvents = useMemo(() => {
    return (events || []).filter((e) => {
      const s = e.startDate.split('T')[0];
      const end = (e.endDate || e.startDate).split('T')[0];
      return selectedDateStr >= s && selectedDateStr <= end;
    });
  }, [events, selectedDateStr]);

  // Projets avec échéance pour la date sélectionnée
  const selectedDateProjects = useMemo(() => {
    return projects.filter((p) => p.deadline && p.deadline.startsWith(selectedDateStr));
  }, [projects, selectedDateStr]);

  // Tâches prévues pour la date sélectionnée
  const selectedDateTasks = useMemo(() => {
    return tasks.filter((t) => t.dueDate && t.dueDate.startsWith(selectedDateStr));
  }, [tasks, selectedDateStr]);

  // Prochaines échéances de projets globales
  const upcomingProjects = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return projects
      .filter((p) => Boolean(p.deadline))
      .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
      .slice(0, 4)
      .map((proj) => {
        const d = new Date(proj.deadline!);
        d.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return {
          ...proj,
          diffDays,
        };
      });
  }, [projects]);

  const weekdays = useMemo(() => {
    return settings.firstDayOfWeek === 'sunday'
      ? ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
      : ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  }, [settings.firstDayOfWeek]);

  return (
    <div className="p-5 sm:p-6 surface-card text-[var(--text-primary)]">
      {/* Header du Widget */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--border-default)] mb-4">
        <div className="flex items-center gap-2.5">
          <CalendarIcon className="w-4 h-4 text-[var(--accent-text)]" />
          <h2 className="text-base font-semibold tracking-tight">Calendrier des Projets</h2>
          <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
            {projects.filter((p) => p.deadline).length} échéances
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToToday}
            className="h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            Aujourd&apos;hui
          </button>
          <Link
            href="/calendar"
            className="text-xs font-semibold flex items-center gap-1 text-[var(--accent-text)] hover:underline"
          >
            Vue complète
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Grille Mensuelle */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold capitalize tracking-tight text-[var(--text-primary)]">
              {monthName}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goToPreviousMonth}
                className="p-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title="Mois précédent"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToNextMonth}
                className="p-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title="Mois suivant"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center py-1.5 border-b border-[var(--border-default)] label-caps">
            {weekdays.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((item, idx) => {
              const isSelected = item.dateStr === selectedDateStr;
              const hasProjects = item.projects.length > 0;
              const hasEvents = item.events.length > 0;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedDateStr(item.dateStr)}
                  className={`min-h-[42px] p-1 rounded-[var(--radius-sm)] flex flex-col items-center justify-between text-xs transition-colors relative cursor-pointer border ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent font-semibold'
                      : item.isToday
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-semibold'
                      : item.isCurrentMonth
                      ? 'border-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] opacity-60 hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="font-mono text-[11px]">{item.dayNumber}</span>

                  {(hasEvents || hasProjects) && (
                    <div className="flex items-center gap-1 mt-0.5 flex-wrap justify-center">
                      {item.events.slice(0, 2).map((ev) => (
                        <span
                          key={ev.id}
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: isSelected ? 'var(--accent-fg)' : ev.color || '#3b82f6' }}
                          title={`Événement : ${ev.title}`}
                        />
                      ))}
                      {item.projects.slice(0, Math.max(0, 3 - item.events.length)).map((p) => (
                        <span
                          key={p.id}
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: isSelected ? 'var(--accent-fg)' : p.color || 'var(--accent)' }}
                          title={`Projet : ${p.title}`}
                        />
                      ))}
                      {item.events.length + item.projects.length > 3 && (
                        <span className="text-[8px] font-mono leading-none font-bold">
                          +{item.events.length + item.projects.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Détail du jour sélectionné & Prochaines échéances */}
        <div className="lg:col-span-5 space-y-4 lg:border-l lg:pl-6 border-[var(--border-default)]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="label-caps">
                Planning du{' '}
                {new Date(selectedDateStr + 'T00:00:00').toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)]">
                {selectedDateEvents.length + selectedDateProjects.length} élément(s)
              </span>
            </div>

            {selectedDateEvents.length === 0 && selectedDateProjects.length === 0 && selectedDateTasks.length === 0 ? (
              <div className="p-4 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] text-center text-xs text-[var(--text-muted)] space-y-1">
                <p>Aucun événement ou projet prévu pour ce jour.</p>
                <Link href="/calendar" className="text-[var(--accent-text)] hover:underline font-medium inline-block mt-1">
                  Ouvrir le calendrier complet →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDateEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: ev.color || '#3b82f6' }}
                      />
                      <div className="truncate">
                        <span className="font-semibold truncate block text-[var(--text-primary)]">{ev.title}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {ev.allDay
                            ? 'Journée entière'
                            : ev.startDate.includes('T')
                            ? ev.startDate.split('T')[1].substring(0, 5)
                            : ''}
                          {ev.location ? ` • ${ev.location}` : ''}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[#2563EB]/12 text-[#3b82f6] border border-[#2563EB]/30 font-medium flex-shrink-0">
                      Événement
                    </span>
                  </div>
                ))}

                {selectedDateProjects.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: p.color || 'var(--accent)' }}
                      />
                      <div className="truncate">
                        <span className="font-semibold truncate block text-[var(--text-primary)]">{p.title}</span>
                        <span className="text-[10px] text-[var(--text-muted)] capitalize">{p.category}</span>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] font-medium flex-shrink-0">
                      Échéance
                    </span>
                  </div>
                ))}

                {selectedDateTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
                  >
                    <span className="truncate">Tâche : {t.title}</span>
                    <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      {t.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[var(--border-default)]">
            <h4 className="label-caps mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Prochaines livraisons de projets</span>
            </h4>

            {upcomingProjects.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Aucune date limite définie sur vos projets.</p>
            ) : (
              <div className="space-y-2">
                {upcomingProjects.map((p) => {
                  const isLate = p.diffDays < 0;
                  const isToday = p.diffDays === 0;

                  return (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: p.color || 'var(--accent)' }}
                        />
                        <span className="font-medium truncate text-[var(--text-primary)]">{p.title}</span>
                      </div>

                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-[var(--radius-sm)] font-semibold border flex-shrink-0 ${
                          isLate
                            ? 'bg-[#DC2626]/12 text-[#DC2626] dark:text-[#f87171] border-[#DC2626]/30'
                            : isToday
                            ? 'bg-[#D97706]/12 text-[#D97706] dark:text-[#fbbf24] border-[#D97706]/30'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]'
                        }`}
                      >
                        {isLate
                          ? `En retard (${Math.abs(p.diffDays)}j)`
                          : isToday
                          ? "Aujourd'hui"
                          : `Dans ${p.diffDays}j`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalendarWidget;
