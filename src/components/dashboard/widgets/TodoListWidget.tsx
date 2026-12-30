'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CheckSquare, Plus, ChevronRight, Check } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { TodoListWidgetSettings, WidgetSize } from '@/types/dashboard';
import { DashButton, DashIconButton } from '../controls';

interface TodoListWidgetProps {
  size?: WidgetSize;
  settings?: TodoListWidgetSettings;
  onOpenSettings?: () => void;
}

export const TodoListWidget: React.FC<TodoListWidgetProps> = ({ size = 'medium', settings }) => {
  const { tasks, toggleTaskStatus, addTask } = useData();
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filter = settings?.filter || 'all';
  const hideCompleted = settings?.hideCompleted ?? false;
  // Prise en compte réelle de settings.maxItems
  const defaultMax = size === 'small' ? 3 : size === 'large' || size === 'full' ? 12 : 5;
  const maxItems = settings?.maxItems || defaultMax;

  const displayedTasks = useMemo(() => {
    const priorityWeights: Record<string, number> = { urgent: 4, high: 3, medium: 2, low: 1 };
    let filtered = [...tasks];
    if (filter === 'urgent') filtered = filtered.filter((t) => t.priority === 'urgent');
    else if (filter === 'high') filtered = filtered.filter((t) => t.priority === 'urgent' || t.priority === 'high');
    if (hideCompleted) filtered = filtered.filter((t) => t.status !== 'done');

    const pending = filtered
      .filter((t) => t.status !== 'done')
      .sort((a, b) => (priorityWeights[b.priority] || 0) - (priorityWeights[a.priority] || 0));
    const completed = filtered.filter((t) => t.status === 'done');
    return [...pending, ...completed].slice(0, maxItems);
  }, [tasks, filter, hideCompleted, maxItems]);

  const pendingCount = useMemo(() => tasks.filter((t) => t.status !== 'done').length, [tasks]);
  const doneCount = useMemo(() => tasks.filter((t) => t.status === 'done').length, [tasks]);

  const handleQuickAdd = async () => {
    if (!newTitle.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addTask({
        title: newTitle.trim(),
        status: 'todo',
        priority: filter === 'urgent' ? 'urgent' : 'high',
        category: 'project',
        tags: [],
      });
      setNewTitle('');
      setIsAdding(false);
    } catch (err) {
      console.error("Erreur lors de l'ajout de la tâche:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPriorityBadge = (priority: string) => {
    if (priority === 'urgent' || priority === 'high') {
      return (
        <span className="px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold bg-[var(--tone-coral-soft)] text-[var(--tone-coral-text)] border border-[var(--tone-coral-border)] shrink-0">
          {priority === 'urgent' ? 'Urgent' : 'Haute'}
        </span>
      );
    }
    if (priority === 'medium') {
      return (
        <span className="px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold bg-[var(--tone-amber-soft)] text-[var(--tone-amber-text)] border border-[var(--tone-amber-border)] shrink-0">
          Moyenne
        </span>
      );
    }
    return null;
  };

  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Tâches</span>
          </span>
          <span className="font-mono text-[10px] font-semibold text-[var(--accent-text)] tabular-nums">
            {pendingCount}
          </span>
        </div>

        <div className="space-y-1.5 my-auto overflow-hidden">
          {displayedTasks.slice(0, Math.min(2, maxItems)).map((task) => {
            const isDone = task.status === 'done';
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => toggleTaskStatus(task.id)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] cursor-pointer transition-colors text-left"
              >
                <span
                  className={`w-4 h-4 rounded-[6px] flex items-center justify-center shrink-0 transition-colors ${
                    isDone ? 'bg-[var(--accent)] text-[var(--accent-fg)] anim-check-pop' : 'border border-[var(--border-strong)]'
                  }`}
                >
                  {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span className={`text-xs truncate ${isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)] font-medium'}`}>
                  {task.title}
                </span>
              </button>
            );
          })}
          {displayedTasks.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-2">Rien d&apos;urgent.</p>
          )}
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>{doneCount} faite{doneCount > 1 ? 's' : ''}</span>
          <Link href="/tasks" className="text-[var(--accent-text)] font-medium hover:underline">
            Voir
          </Link>
        </div>
      </div>
    );
  }

  if (size === 'medium') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Tâches</span>
            <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">• {pendingCount}</span>
          </span>
          <Link
            href="/tasks"
            className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-0.5 transition-colors"
          >
            <span>Kanban</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
          {displayedTasks.map((task) => {
            const isDone = task.status === 'done';
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleTaskStatus(task.id)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-[6px] flex items-center justify-center shrink-0 transition-colors ${
                      isDone ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'border border-[var(--border-strong)]'
                    }`}
                  >
                    {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                  <span className={`text-xs truncate font-medium ${isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {task.title}
                  </span>
                </button>
                {getPriorityBadge(task.priority)}
              </div>
            );
          })}
          {displayedTasks.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">Aucune tâche correspondante.</p>
          )}
        </div>

        {isAdding ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuickAdd()}
              placeholder="Nouvelle tâche..."
              autoFocus
              className="flex-1 h-8 px-3 rounded-full bg-[var(--bg-canvas)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <DashIconButton
              tone="accent"
              onClick={handleQuickAdd}
              disabled={isSubmitting || !newTitle.trim()}
              aria-label="Ajouter la tâche"
            >
              <Plus className="w-3.5 h-3.5" />
            </DashIconButton>
          </div>
        ) : (
          <DashButton variant="secondary" onClick={() => setIsAdding(true)} className="w-fit">
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter une tâche</span>
          </DashButton>
        )}
      </div>
    );
  }

  const todoTasks = tasks.filter((t) => t.status === 'todo');
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress');
  const doneTasks = tasks.filter((t) => t.status === 'done');

  return (
    <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-[var(--accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Tâches</h3>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {pendingCount} en cours • {doneCount} faites
          </span>
        </div>
        <Link
          href="/tasks"
          className="h-7 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-[11px] font-semibold flex items-center gap-1 transition-colors"
        >
          <span>Ouvrir Kanban</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 flex-1 min-h-0">
        {[
          { label: 'À faire', items: todoTasks, done: false },
          { label: 'En cours', items: inProgressTasks, done: false },
          { label: 'Terminées', items: doneTasks, done: true },
        ].map((col) => (
          <div
            key={col.label}
            className="p-3 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col min-h-0 gap-2"
          >
            <span className="label-caps">
              {col.label} ({col.items.length})
            </span>
            <div className="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              {col.items.slice(0, maxItems).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTaskStatus(t.id)}
                  className={`w-full p-2.5 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 cursor-pointer text-left transition-colors ${
                    col.done ? 'opacity-65' : ''
                  }`}
                >
                  <span className={`text-xs font-medium truncate ${col.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {t.title}
                  </span>
                  {col.done ? (
                    <Check className="w-3.5 h-3.5 text-[var(--color-status-success)] shrink-0" />
                  ) : (
                    getPriorityBadge(t.priority)
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TodoListWidget;
