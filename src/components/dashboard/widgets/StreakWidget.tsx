'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Flame, Check, ChevronRight } from 'lucide-react';
import { useDailyLife } from '@/context/DailyLifeContext';
import { WidgetSize } from '@/types/dashboard';

interface StreakWidgetProps {
  size?: WidgetSize;
}

export const StreakWidget: React.FC<StreakWidgetProps> = ({ size = 'small' }) => {
  const { habits, habitHistory, toggleHabitDate, getHabitStats, currentStreak } = useDailyLife();
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const daysList = useMemo(() => {
    const list: string[] = [];
    const today = new Date();
    const count = size === 'small' ? 10 : 21;
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      list.push(d.toISOString().split('T')[0]);
    }
    return list;
  }, [size]);

  const displayedHabits = habits.slice(0, size === 'small' ? 3 : 4);

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          <Flame className="w-3.5 h-3.5 text-[var(--tone-amber-text)]" />
          <span>Séries</span>
        </span>
        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tone-amber-soft)] text-[var(--tone-amber-text)] border border-[var(--tone-amber-border)] tabular-nums">
          {currentStreak}j
        </span>
      </div>

      <div className="space-y-2.5 my-auto">
        {displayedHabits.map((habit) => {
          const stats = getHabitStats(habit.id);
          const habitMap = habitHistory[habit.id] || {};
          const isTodayDone = !!habitMap[todayStr];

          return (
            <div key={habit.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleHabitDate(habit.id, todayStr)}
                    aria-label={isTodayDone ? `Décocher ${habit.name}` : `Valider ${habit.name}`}
                    className={`w-4 h-4 rounded-[6px] flex items-center justify-center border transition-colors cursor-pointer shrink-0 active:scale-[0.9] ${
                      isTodayDone ? 'anim-check-pop' : ''
                    }`}
                    style={{
                      backgroundColor: isTodayDone ? habit.color : 'transparent',
                      borderColor: habit.color,
                    }}
                  >
                    {isTodayDone && <Check className="w-2.5 h-2.5 stroke-[3] text-white" />}
                  </button>
                  <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                    {habit.name}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {stats.percent}%
                </span>
              </div>

              <div className="flex items-center gap-1 pl-6">
                {daysList.map((dStr) => {
                  const isDone = !!habitMap[dStr];
                  const isToday = dStr === todayStr;
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, dStr)}
                      aria-label={`${habit.name} ${dStr}`}
                      className={`w-2 h-2 rounded-[3px] transition-colors cursor-pointer ${
                        isToday ? 'ring-1 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]' : ''
                      }`}
                      style={{
                        backgroundColor: isDone ? habit.color : 'var(--bg-subtle)',
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
        {displayedHabits.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] text-center py-2">Aucune habitude configurée.</p>
        )}
      </div>

      <Link
        href="/habits"
        className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-end gap-0.5 transition-colors"
      >
        <span>Voir les rituels</span>
        <ChevronRight className="w-3 h-3" />
      </Link>
    </div>
  );
};

export default StreakWidget;
