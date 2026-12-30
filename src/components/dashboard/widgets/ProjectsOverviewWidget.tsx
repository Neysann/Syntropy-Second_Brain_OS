'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { FolderGit2, ChevronRight } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { WidgetSize } from '@/types/dashboard';

interface ProjectsOverviewWidgetProps {
  size?: WidgetSize;
}

export const ProjectsOverviewWidget: React.FC<ProjectsOverviewWidgetProps> = ({ size = 'medium' }) => {
  const { projects, tasks } = useData();

  const displayProjects = useMemo(() => {
    return projects.map((p, idx) => {
      const projTasks = tasks.filter((t) => t.projectId === p.id);
      const total = projTasks.length;
      const done = projTasks.filter((t) => t.status === 'done').length;
      const inProgress = projTasks.filter((t) => t.status === 'in_progress').length;
      const todo = projTasks.filter((t) => t.status === 'todo').length;
      const progress = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      return {
        ...p,
        title: p.title || `Projet #${idx + 1}`,
        subtitle: p.description || (total > 0 ? `${total} tâches` : 'Aucune tâche'),
        total,
        done,
        inProgress,
        todo,
        progress,
      };
    });
  }, [projects, tasks]);

  const averageProgress = useMemo(() => {
    if (displayProjects.length === 0) return 0;
    return Math.round(displayProjects.reduce((acc, p) => acc + p.progress, 0) / displayProjects.length);
  }, [displayProjects]);

  if (size === 'small') {
    const first = displayProjects[0];
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <FolderGit2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Projets</span>
          </span>
          <Link href="/tasks" aria-label="Ouvrir les projets" className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="my-auto">
          <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)] leading-none">
            {averageProgress}%
          </div>
          <p className="text-xs font-medium text-[var(--text-secondary)] truncate mt-1.5">
            {first?.title || 'Aucun projet'}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-300" style={{ width: `${averageProgress}%` }} />
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>{projects.length} projet(s)</span>
            <span>{tasks.length} tâches</span>
          </div>
        </div>
      </div>
    );
  }

  if (size === 'medium') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <FolderGit2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Projets</span>
            <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">
              • {projects.length} actifs
            </span>
          </span>
          <Link
            href="/tasks"
            className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-0.5 transition-colors"
          >
            <span>Voir tous</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {displayProjects.length === 0 ? (
          <div className="flex-1 flex items-center justify-center rounded-[14px] bg-[var(--bg-canvas)] border border-dashed border-[var(--border-default)] text-xs text-[var(--text-muted)]">
            Aucun projet en cours
          </div>
        ) : (
          <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5">
            {displayProjects.slice(0, 3).map((proj) => (
              <Link
                key={proj.id}
                href="/tasks"
                className="p-3 rounded-[14px] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)] truncate">{proj.title}</span>
                  <span className="font-mono text-[11px] font-bold text-[var(--accent-text)] tabular-nums">
                    {proj.progress}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-300" style={{ width: `${proj.progress}%` }} />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                  <span>{proj.done}/{proj.total} faites</span>
                  <span>{proj.inProgress} en cours</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4 select-none gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2">
          <FolderGit2 className="w-4 h-4 text-[var(--accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Projets</h3>
          <span className="font-mono text-[10px] font-semibold text-[var(--accent-text)] tabular-nums">
            {averageProgress}% global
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
        {displayProjects.map((proj) => (
          <Link
            key={proj.id}
            href="/tasks"
            className="p-3.5 rounded-[16px] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex flex-col justify-between gap-3 transition-colors"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)] truncate">{proj.title}</span>
                <span className="font-mono text-[11px] font-bold text-[var(--accent-text)] tabular-nums">
                  {proj.progress}%
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">{proj.subtitle}</p>
            </div>
            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-300" style={{ width: `${proj.progress}%` }} />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                <span>{proj.done} faites</span>
                <span>{proj.inProgress} en cours</span>
                <span>{proj.todo} à faire</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default ProjectsOverviewWidget;
