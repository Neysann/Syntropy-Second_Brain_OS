'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Zap, RotateCcw, Award } from 'lucide-react';
import { useDailyLife } from '@/context/DailyLifeContext';
import { WidgetSize } from '@/types/dashboard';

interface HabitsSprintWidgetProps {
  size?: WidgetSize;
}

export const HabitsSprintWidget: React.FC<HabitsSprintWidgetProps> = ({ size = 'small' }) => {
  const { habits, activeCycle, toggleHabitDay } = useDailyLife();

  // Jour actuel calculé dynamiquement par rapport à la date de début du sprint
  const currentDayIndex = useMemo(() => {
    if (!activeCycle) return 1;
    const start = new Date(activeCycle.startDate);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.min(10, Math.max(1, diffDays));
  }, [activeCycle]);

  const activeHabits = useMemo(() => {
    if (!activeCycle) return habits.slice(0, 4);
    return habits.filter((h) => activeCycle.habitIds.includes(h.id));
  }, [habits, activeCycle]);

  // Compter combien d'habitudes sont faites aujourd'hui
  const checkedTodayCount = useMemo(() => {
    if (!activeCycle) return 0;
    return activeHabits.filter((h) => activeCycle.completions[h.id]?.[currentDayIndex] === true).length;
  }, [activeCycle, activeHabits, currentDayIndex]);

  const percentToday =
    activeHabits.length > 0 ? Math.round((checkedTodayCount / activeHabits.length) * 100) : 0;

  // Calcul du taux global de complétion du sprint sur les 10 jours
  const sprintStats = useMemo(() => {
    if (!activeCycle || activeHabits.length === 0) return { totalChecks: 0, maxPossible: 0, percent: 0 };
    let totalChecks = 0;
    activeHabits.forEach((h) => {
      const map = activeCycle.completions[h.id] || {};
      for (let d = 1; d <= 10; d++) {
        if (map[d]) totalChecks++;
      }
    });
    const maxPossible = activeHabits.length * 10;
    const percent = Math.round((totalChecks / maxPossible) * 100);
    return { totalChecks, maxPossible, percent };
  }, [activeCycle, activeHabits]);

  // ==========================================
  // VUE 1 : FORMAT SMALL (1x1) - TOP 2 HABITS EXPRESS
  // ==========================================
  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-3 select-none">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5 truncate">
            <Zap className="w-3.5 h-3.5 text-[var(--accent-text)] " />
            <span className="truncate">Sprint J{currentDayIndex}</span>
          </span>
          <span className="text-[10px] font-mono text-[var(--accent-text)] font-bold">
            {checkedTodayCount}/{activeHabits.length}
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden my-1">
          <div
 className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
            style={{ width: `${percentToday}%` }}
          />
        </div>

        {activeHabits.length === 0 || !activeCycle ? (
          <div className="my-auto text-center text-xs text-zinc-500">
            <p className="text-[10px] mb-1">Aucun sprint actif</p>
            <Link href="/habits" className="text-[var(--accent-text)] text-[10px] font-semibold underline">
              Démarrer
            </Link>
          </div>
        ) : (
          <div className="space-y-1.5 my-auto">
            {activeHabits.slice(0, 2).map((habit) => {
              const isDone = !!activeCycle.completions[habit.id]?.[currentDayIndex];
              return (
                <div
                  key={habit.id}
                  onClick={() => toggleHabitDay(activeCycle.id, habit.id, currentDayIndex)}
 className={`flex items-center justify-between p-1.5 rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-all ${
                    isDone
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] '
                      : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span>{habit.icon}</span>
                    <span className={`text-[10px] font-medium truncate ${isDone ? 'line-through opacity-75' : ''}`}>
                      {habit.name}
                    </span>
                  </div>
                  <div
 className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                      isDone ? 'bg-[var(--accent)] border-[var(--accent-border)] text-[var(--accent-fg)]' : 'border-zinc-300 dark:border-zinc-600'
                    }`}
                  >
                    {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="text-center pt-0.5">
          <Link
            href="/habits"
 className="text-[9px] text-zinc-400 hover:text-[var(--accent-text)] transition-colors inline-flex items-center gap-0.5"
          >
            <span>Détails du sprint</span>
            <ChevronRight className="w-2.5 h-2.5" />
          </Link>
        </div>
      </div>
    );
  }

  // ==========================================
  // VUE 2 : FORMAT LARGE / FULL (2x2 ou 4x1) - FULL 10-DAY MATRIX SPRINT
  // ==========================================
  if (size === 'large' || size === 'full') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none gap-3">
        {/* En-tête large */}
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <span>Matrice Complète du Sprint 10 Jours</span>
                {activeCycle && (
                  <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold">
                    Jour {currentDayIndex} / 10
                  </span>
                )}
              </div>
              <div className="text-[10px] text-zinc-400">
                Performance globale : {sprintStats.percent}% ({sprintStats.totalChecks} / {sprintStats.maxPossible} checks)
              </div>
            </div>
          </div>

          <Link
            href="/habits"
 className="text-[10px] font-medium px-2 py-1 rounded-[var(--radius-sm)] bg-zinc-100 hover:bg-[var(--bg-subtle)] dark:hover:bg-zinc-700 text-[var(--text-secondary)] transition-colors flex items-center gap-1"
          >
            <span>Gérer les habitudes</span>
            <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Matrice des 10 jours */}
        {!activeCycle ? (
          <div className="my-auto text-center p-4 rounded-[var(--radius-md)] bg-[var(--accent-soft)] border border-[var(--accent-border)]">
            <p className="text-xs text-[var(--text-secondary)] mb-2 font-medium">
              Aucun sprint de 10 jours n&apos;est actuellement en cours.
            </p>
            <Link
              href="/habits"
 className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Démarrer un nouveau cycle 10 jours</span>
            </Link>
          </div>
        ) : (
          <div className="flex-1 overflow-x-auto overflow-y-auto max-h-[220px] scrollbar-thin">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] text-[10px] text-zinc-400 font-mono">
                  <th className="py-1 px-2 font-semibold">Habitude</th>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => (
                    <th
                      key={d}
 className={`py-1 px-1 text-center font-bold ${
                        d === currentDayIndex
                          ? 'text-[var(--accent-text)] bg-[var(--accent-soft)] rounded-t'
                          : ''
                      }`}
                    >
                      J{d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {activeHabits.map((habit) => (
                  <tr key={habit.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/40 transition-colors">
                    <td className="py-1.5 px-2 text-xs font-medium text-[var(--text-primary)] truncate max-w-[130px]">
                      <span className="mr-1.5">{habit.icon}</span>
                      <span>{habit.name}</span>
                    </td>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => {
                      const isDone = !!activeCycle.completions[habit.id]?.[d];
                      const isToday = d === currentDayIndex;
                      return (
                        <td
                          key={d}
 className={`py-1 px-1 text-center ${
                            isToday ? 'bg-[var(--accent-soft)]' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleHabitDay(activeCycle.id, habit.id, d)}
 className={`w-5 h-5 mx-auto rounded border flex items-center justify-center transition-all cursor-pointer ${
                              isDone
                                ? 'bg-[var(--accent)] border-[var(--accent-border)] text-[var(--accent-fg)] shadow-xs'
                                : isToday
                                ? 'border-[var(--accent-border)] bg-[var(--bg-surface)]'
                                : 'border-[var(--border-default)] hover:border-zinc-400'
                            }`}
                            title={`Jour ${d} : ${isDone ? 'Validé' : 'Non fait'} (cliquer pour basculer)`}
                          >
                            {isDone ? <Check className="w-3 h-3 stroke-[3]" /> : null}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VUE 3 : FORMAT MEDIUM (2x1) - CHECKLIST STANDARD
  // ==========================================
  return (
    <div className="flex flex-col h-full justify-between p-3 select-none">
      {/* En-tête */}
      <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
        <span className="flex items-center gap-1.5 truncate">
          <Zap className="w-3.5 h-3.5 text-[var(--accent-text)] " />
          <span className="truncate text-[var(--text-primary)]">
            Sprint 10 Jours {activeCycle ? `(J${currentDayIndex})` : ''}
          </span>
        </span>
        <span className="text-[10px] text-[var(--accent-text)] font-mono font-bold">
          {checkedTodayCount}/{activeHabits.length}
        </span>
      </div>

      {/* Barre de progression aujourd'hui */}
      <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden my-1">
        <div
 className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
          style={{ width: `${percentToday}%` }}
        />
      </div>

      {/* Liste des habitudes du jour */}
      {!activeCycle ? (
        <div className="my-auto text-center p-2 rounded-[var(--radius-md)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs">
          <p className="text-[var(--text-secondary)] text-[11px] mb-1.5">
            Aucun sprint de 10 jours en cours.
          </p>
          <Link
            href="/habits"
 className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-semibold shadow-xs"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Démarrer un sprint</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-1.5 my-auto overflow-y-auto max-h-[140px] scrollbar-thin pr-1">
          {activeHabits.slice(0, 4).map((habit) => {
            const isDone = !!activeCycle.completions[habit.id]?.[currentDayIndex];

            return (
              <div
                key={habit.id}
                onClick={() => {
                  toggleHabitDay(activeCycle.id, habit.id, currentDayIndex);
                }}
 className={`flex items-center justify-between p-1.5 rounded-[var(--radius-sm)] border text-xs cursor-pointer transition-all ${
                  isDone
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] '
                    : 'bg-[var(--bg-canvas)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
                title={`Cliquer pour ${isDone ? 'décocher' : 'valider'} pour le Jour ${currentDayIndex}`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="text-sm">{habit.icon}</span>
                  <span className={`text-[11px] font-medium truncate ${isDone ? 'line-through opacity-75' : ''}`}>
                    {habit.name}
                  </span>
                </div>
                <div
 className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    isDone
                      ? 'bg-[var(--accent)] border-[var(--accent-border)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bas : Lien vers la page Habitudes */}
      <div className="text-right pt-1">
        <Link
          href="/habits"
 className="text-[10px] text-[var(--accent-text)] hover:text-[var(--accent-text)] dark:hover:text-[var(--accent-text)] transition-colors font-medium inline-flex items-center gap-0.5"
        >
          <span>Gérer mes rituels</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};

export default HabitsSprintWidget;
