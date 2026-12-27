'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CheckSquare, Plus, ChevronRight, Check, ListTodo } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { TodoListWidgetSettings, WidgetSize } from '@/types/dashboard';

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
  const maxItems = size === 'small' ? 3 : size === 'large' || size === 'full' ? 12 : 5;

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
        <span className="px-1.5 py-0.5 rounded-[var(--radius-sm)] font-mono text-[9px] font-semibold uppercase bg-[#DC2626]/12 text-[#DC2626] dark:text-[#f87171] border border-[#DC2626]/30 flex-shrink-0">
          {priority === 'urgent' ? 'Urgent' : 'Haute'}
        </span>
      );
    }
    if (priority === 'medium') {
      return (
        <span className="px-1.5 py-0.5 rounded-[var(--radius-sm)] font-mono text-[9px] font-semibold uppercase bg-[#D97706]/12 text-[#B45309] dark:text-[#fbbf24] border border-[#D97706]/30 flex-shrink-0">
          Moyenne
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded-[var(--radius-sm)] font-mono text-[9px] font-medium uppercase bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-default)] flex-shrink-0">
        Basse
      </span>
    );
  };

  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
          <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
            <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            À faire
          </span>
          <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
            {pendingCount}
          </span>
        </div>

        <div className="space-y-1.5 my-auto overflow-hidden">
          {displayedTasks.slice(0, 2).map((task) => {
            const isDone = task.status === 'done';
            return (
              <div
                key={task.id}
                onClick={() => toggleTaskStatus(task.id)}
 className="flex items-center gap-2 px-2 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] cursor-pointer transition-colors"
              >
                <div
                  className={`w-3.5 h-3.5 rounded-[3px] flex items-center justify-center flex-shrink-0 transition-colors ${
                    isDone ? 'bg-[var(--accent)] text-[var(--accent-fg)] anim-check-pop' : 'border border-[var(--border-strong)]'
                  }`}
                >
                  {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
                <span className={`text-xs truncate ${isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)] font-medium'}`}>
                  {task.title}
                </span>
              </div>
            );
          })}
          {displayedTasks.length === 0 && (
            <span className="text-xs text-[var(--text-muted)] block py-1">Tout est calme ici — rien d’urgent.</span>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-default)]">
          <span className="font-mono">{doneCount} faite{doneCount > 1 ? 's' : ''}</span>
          <Link href="/tasks" className="text-[var(--accent-text)] hover:underline font-medium flex items-center gap-0.5">
            Voir <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  if (size === 'medium') {
    return (
      <div className="flex flex-col h-full justify-between p-3.5 select-none gap-2">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2">
          <div className="flex items-center gap-2">
            <span className="label-caps flex items-center gap-1.5 text-[var(--text-primary)]">
              <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Tâches prioritaires
            </span>
            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
              {pendingCount}
            </span>
          </div>
          <Link href="/tasks" className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)] flex items-center gap-0.5">
            Kanban <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
          {displayedTasks.map((task) => {
            const isDone = task.status === 'done';
            return (
              <div
                key={task.id}
 className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleTaskStatus(task.id)}
                    className={`w-4 h-4 rounded-[3px] flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors ${
                      isDone ? 'bg-[var(--accent)] text-[var(--accent-fg)] anim-check-pop' : 'border border-[var(--border-strong)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </button>
                  <span className={`text-xs truncate font-medium ${isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {task.title}
                  </span>
                </div>
                {getPriorityBadge(task.priority)}
              </div>
            );
          })}
        </div>

        {isAdding ? (
          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuickAdd()}
              placeholder="Nouvelle tâche..."
              autoFocus
 className="flex-1 h-7 rounded-[var(--radius-sm)] px-2.5 text-xs bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={isSubmitting || !newTitle.trim()}
 className="h-7 w-7 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
 className="flex items-center gap-1.5 px-2.5 h-7 text-xs font-medium rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer w-fit transition-colors"
          >
            <Plus className="w-3 h-3" />
            <span>Ajouter</span>
          </button>
        )}
      </div>
    );
  }

  const todoTasks = tasks.filter((t) => t.status === 'todo');
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress');
  const doneTasks = tasks.filter((t) => t.status === 'done');

  return (
    <div className="flex flex-col h-full p-4 select-none gap-3">
      <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center">
            <ListTodo className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Gestion des tâches</h3>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {pendingCount} EN ATTENTE • {doneCount} TERMINÉES
            </span>
          </div>
        </div>
        <Link
          href="/tasks"
 className="h-8 px-3 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center gap-1 transition-colors"
        >
          <span>Ouvrir Kanban</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1 min-h-0">
        {[
          { label: 'À faire', items: todoTasks, tone: 'text-[var(--text-secondary)]', done: false },
          { label: 'En cours', items: inProgressTasks, tone: 'text-[#D97706] dark:text-[#fbbf24]', done: false },
          { label: 'Terminées', items: doneTasks, tone: 'text-[#16A34A] dark:text-[#4ade80]', done: true },
        ].map((col) => (
          <div
            key={col.label}
 className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col min-h-0"
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${col.tone}`}>
                {col.label} ({col.items.length})
              </span>
            </div>
            <div className="space-y-1.5 overflow-y-auto flex-1 pr-0.5">
              {col.items.slice(0, 6).map((t) => (
                <div
                  key={t.id}
                  onClick={() => toggleTaskStatus(t.id)}
 className={`p-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 cursor-pointer ${
                    col.done ? 'opacity-70' : ''
                  }`}
                >
                  <span className={`text-xs font-medium truncate ${col.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {t.title}
                  </span>
                  {col.done ? <Check className="w-3.5 h-3.5 text-[#16A34A] flex-shrink-0" /> : getPriorityBadge(t.priority)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TodoListWidget;
