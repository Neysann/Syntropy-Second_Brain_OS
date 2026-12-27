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
    const count = size === 'small' ? 12 : 21;
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      list.push(d.toISOString().split('T')[0]);
    }
    return list;
  }, [size]);

  const displayedHabits = habits.slice(0, size === 'small' ? 3 : 4);

  return (
    <div className="flex flex-col h-full justify-between p-3.5 select-none">
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
        <span className="label-caps text-[var(--text-primary)]">Habitudes</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[#D97706]/30 bg-[#D97706]/12 font-mono text-[10px] font-semibold text-[#D97706] dark:text-[#fbbf24]">
          <Flame className="w-3 h-3" />
          {currentStreak}j
        </span>
      </div>

      <div className="space-y-2 my-auto py-1">
        {displayedHabits.map((habit) => {
          const stats = getHabitStats(habit.id);
          const habitMap = habitHistory[habit.id] || {};
          const isTodayDone = !!habitMap[todayStr];

          return (
            <div key={habit.id} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleHabitDate(habit.id, todayStr)}
                    className={`w-4 h-4 rounded-[var(--radius-sm)] flex items-center justify-center border transition-colors cursor-pointer shrink-0 anim-press ${
                      isTodayDone ? 'anim-check-pop' : ''
                    }`}
                    style={{
                      backgroundColor: isTodayDone ? habit.color : 'transparent',
 borderColor: habit.color,
                    }}
                    title={isTodayDone ? "Décocher aujourd'hui" : "Cocher aujourd'hui"}
                  >
                    <Check className={`w-2.5 h-2.5 stroke-[3] ${isTodayDone ? 'text-white' : 'text-transparent'}`} />
                  </button>
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {habit.name} {habit.icon}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">{stats.percent}%</span>
              </div>

              <div className="flex items-center gap-1 pl-5">
                {daysList.map((dStr) => {
                  const isDone = !!habitMap[dStr];
                  const isToday = dStr === todayStr;
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => toggleHabitDate(habit.id, dStr)}
 className={`w-2 h-2 rounded-[2px] transition-colors cursor-pointer ${
                        isToday ? 'ring-1 ring-[var(--accent)]' : ''
                      }`}
                      style={{
                        backgroundColor: isDone ? habit.color : 'var(--bg-subtle)',
                      }}
                      title={`${dStr} : ${isDone ? 'Validé' : 'Non fait'}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-1.5 border-t border-[var(--border-default)]">
        <Link
          href="/habits"
 className="text-[11px] font-medium flex items-center justify-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-text)] transition-colors"
        >
          <span>Voir tous les rituels</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};

export default StreakWidget;
