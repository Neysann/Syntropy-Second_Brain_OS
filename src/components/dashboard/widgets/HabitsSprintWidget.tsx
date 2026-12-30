'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Zap } from 'lucide-react';
import { useDailyLife } from '@/context/DailyLifeContext';
import { WidgetSize } from '@/types/dashboard';

interface HabitsSprintWidgetProps {
  size?: WidgetSize;
}

export const HabitsSprintWidget: React.FC<HabitsSprintWidgetProps> = ({ size = 'small' }) => {
  const { habits, activeCycle, toggleHabitDay } = useDailyLife();

  const currentDayIndex = useMemo(() => {
    if (!activeCycle) return 1;
    const start = new Date(activeCycle.startDate);
    const today = new Date();
    const diffDays = Math.ceil(Math.abs(today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.min(10, Math.max(1, diffDays));
  }, [activeCycle]);

  const activeHabits = useMemo(() => {
    if (!activeCycle) return habits.slice(0, 4);
    return habits.filter((h) => activeCycle.habitIds.includes(h.id));
  }, [habits, activeCycle]);

  const checkedTodayCount = useMemo(() => {
    if (!activeCycle) return 0;
    return activeHabits.filter((h) => activeCycle.completions[h.id]?.[currentDayIndex] === true).length;
  }, [activeCycle, activeHabits, currentDayIndex]);

  const percentToday = activeHabits.length > 0 ? Math.round((checkedTodayCount / activeHabits.length) * 100) : 0;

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
    return { totalChecks, maxPossible, percent: Math.round((totalChecks / maxPossible) * 100) };
  }, [activeCycle, activeHabits]);

  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] truncate">
            <Zap className="w-3.5 h-3.5 text-[var(--tone-amber-text)] shrink-0" />
            <span className="truncate">Sprint J{currentDayIndex}</span>
          </span>
          <span className="font-mono text-[10px] font-semibold text-[var(--tone-amber-text)] tabular-nums">
            {checkedTodayCount}/{activeHabits.length}
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div className="h-full bg-[var(--tone-amber)] rounded-full anim-progress" style={{ width: `${percentToday}%` }} />
        </div>

        {!activeCycle || activeHabits.length === 0 ? (
          <div className="my-auto text-center space-y-1">
            <p className="text-xs text-[var(--text-muted)]">Aucun sprint actif</p>
            <Link href="/habits" className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline">
              Démarrer →
            </Link>
          </div>
        ) : (
          <div className="space-y-1.5 my-auto">
            {activeHabits.slice(0, 2).map((habit) => {
              const isDone = !!activeCycle.completions[habit.id]?.[currentDayIndex];
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => toggleHabitDay(activeCycle.id, habit.id, currentDayIndex)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[12px] border text-left transition-colors cursor-pointer ${
                    isDone
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-default)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className={`text-[11px] font-medium truncate ${isDone ? 'line-through opacity-75' : ''}`}>
                    {habit.icon} {habit.name}
                  </span>
                  <span
                    className={`w-4 h-4 rounded-[6px] flex items-center justify-center shrink-0 border transition-colors ${
                      isDone
                        ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)] anim-check-pop'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <Link
          href="/habits"
          className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-end gap-0.5 transition-colors"
        >
          <span>Habitudes</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-4 h-4 text-[var(--tone-amber-text)] shrink-0" />
            <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
              Sprint 10 jours{activeCycle ? ` • Jour ${currentDayIndex}` : ''}
            </h3>
            {activeCycle && (
              <span className="font-mono text-[10px] text-[var(--tone-amber-text)] font-semibold">
                {sprintStats.percent}%
              </span>
            )}
          </div>
          <Link
            href="/habits"
            className="h-7 px-3 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-colors shrink-0"
          >
            <span>Gérer</span>
            <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {!activeCycle ? (
          <div className="my-auto text-center space-y-2.5">
            <p className="text-xs text-[var(--text-muted)]">Aucun cycle de 10 jours en cours.</p>
            <Link
              href="/habits"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold transition-colors"
            >
              <span>Démarrer un sprint</span>
            </Link>
          </div>
        ) : (
          <div className="flex-1 overflow-auto min-h-0">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] text-[10px] text-[var(--text-muted)] font-mono">
                  <th className="py-1.5 pr-2 font-medium">Habitude</th>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => (
                    <th
                      key={d}
                      className={`py-1.5 px-1 text-center font-semibold ${
                        d === currentDayIndex ? 'text-[var(--accent-text)]' : ''
                      }`}
                    >
                      J{d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeHabits.map((habit) => (
                  <tr key={habit.id} className="border-b border-[var(--border-default)]/50 last:border-b-0">
                    <td className="py-2 pr-2 text-xs font-medium text-[var(--text-primary)] truncate max-w-[140px]">
                      {habit.icon} {habit.name}
                    </td>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => {
                      const isDone = !!activeCycle.completions[habit.id]?.[d];
                      const isToday = d === currentDayIndex;
                      return (
                        <td key={d} className="py-1.5 px-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => toggleHabitDay(activeCycle.id, habit.id, d)}
                            aria-label={`${habit.name} jour ${d}`}
                            className={`w-6 h-6 mx-auto rounded-[8px] border flex items-center justify-center transition-colors cursor-pointer active:scale-[0.9] ${
                              isDone
                                ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)] anim-check-pop'
                                : isToday
                                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                                : 'border-[var(--border-default)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                            }`}
                          >
                            {isDone && <Check className="w-3 h-3 stroke-[3]" />}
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

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] truncate">
          <Zap className="w-3.5 h-3.5 text-[var(--tone-amber-text)] shrink-0" />
          <span className="truncate">Sprint 10 jours{activeCycle ? ` • J${currentDayIndex}` : ''}</span>
        </span>
        <span className="font-mono text-[10px] font-semibold text-[var(--tone-amber-text)] tabular-nums">
          {checkedTodayCount}/{activeHabits.length}
        </span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div className="h-full bg-[var(--tone-amber)] rounded-full anim-progress" style={{ width: `${percentToday}%` }} />
      </div>

      {!activeCycle ? (
        <div className="my-auto text-center space-y-2">
          <p className="text-xs text-[var(--text-muted)]">Aucun sprint actif.</p>
          <Link
            href="/habits"
            className="inline-flex items-center h-8 px-3.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold transition-colors"
          >
            Démarrer un sprint
          </Link>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
          {activeHabits.slice(0, 4).map((habit) => {
            const isDone = !!activeCycle.completions[habit.id]?.[currentDayIndex];
            return (
              <button
                key={habit.id}
                type="button"
                onClick={() => toggleHabitDay(activeCycle.id, habit.id, currentDayIndex)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] border text-left transition-colors cursor-pointer ${
                  isDone
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-default)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]'
                }`}
              >
                <span className={`text-xs font-medium truncate ${isDone ? 'line-through opacity-75' : ''}`}>
                  {habit.icon} {habit.name}
                </span>
                <span
                  className={`w-4 h-4 rounded-[6px] flex items-center justify-center shrink-0 border ${
                    isDone
                      ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <Link
        href="/habits"
        className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-end gap-0.5 transition-colors"
      >
        <span>Voir tous les rituels</span>
        <ChevronRight className="w-3 h-3" />
      </Link>
    </div>
  );
};

export default HabitsSprintWidget;
