'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Target, ChevronRight, RefreshCw } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { WidgetSize } from '@/types/dashboard';
import { DashButton, DashIconButton } from '../controls';

interface ProjectProgressWidgetProps {
  size?: WidgetSize;
}

export const ProjectProgressWidget: React.FC<ProjectProgressWidgetProps> = ({ size = 'small' }) => {
  const { projects, tasks } = useData();
  const [selectedProjIndex, setSelectedProjIndex] = useState(0);

  const availableProjects = useMemo(() => projects.filter((p) => p.status !== 'archived'), [projects]);
  const activeProject = availableProjects[selectedProjIndex % Math.max(1, availableProjects.length)];

  const stats = useMemo(() => {
    if (activeProject) {
      const projTasks = tasks.filter((t) => t.projectId === activeProject.id);
      const total = projTasks.length;
      const done = projTasks.filter((t) => t.status === 'done').length;
      const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      return { title: activeProject.title, total, done, percent };
    }
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    return { title: 'Global', total, done, percent };
  }, [activeProject, tasks]);

  const handleNextProject = () => {
    if (availableProjects.length > 1) {
      setSelectedProjIndex((prev) => (prev + 1) % availableProjects.length);
    }
  };

  if (size === 'small') {
    const r = 32;
    const c = 2 * Math.PI * r;
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] truncate">
            <Target className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
            <span className="truncate">{stats.title}</span>
          </span>
          {availableProjects.length > 1 && (
            <DashIconButton size="xs" onClick={handleNextProject} aria-label="Projet suivant">
              <RefreshCw className="w-3 h-3" />
            </DashIconButton>
          )}
        </div>

        <div className="relative flex items-center justify-center my-auto">
          <svg className="w-[88px] h-[88px] -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={r} stroke="var(--bg-subtle)" strokeWidth="5.5" fill="none" />
            <circle
              cx="40"
              cy="40"
              r={r}
              stroke="var(--accent)"
              strokeWidth="5.5"
              strokeDasharray={c}
              strokeDashoffset={c - (stats.percent / 100) * c}
              strokeLinecap="round"
              fill="none"
              className="transition-all duration-700"
            />
          </svg>
          <span className="absolute font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {stats.percent}%
          </span>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>
            {stats.done}/{stats.total} tâches
          </span>
          <Link href="/tasks" className="text-[var(--accent-text)] font-medium hover:underline">
            Voir
          </Link>
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    const projectProgressList = availableProjects.map((p) => {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      const total = pTasks.length;
      const done = pTasks.filter((t) => t.status === 'done').length;
      const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      return { project: p, total, done, percent };
    });

    const totalAll = tasks.length;
    const doneAll = tasks.filter((t) => t.status === 'done').length;
    const globalPercent = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;

    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2 min-w-0">
            <Target className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">Progression projets</h3>
            <span className="font-mono text-[10px] font-semibold text-[var(--accent-text)] tabular-nums">
              {globalPercent}%
            </span>
          </div>
          <Link
            href="/tasks"
            className="h-7 px-3 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1 transition-colors shrink-0"
          >
            <span>Tâches</span>
            <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-0.5 min-h-0">
          {projectProgressList.map(({ project, total, done, percent }) => (
            <div
              key={project.id}
              className="p-3.5 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">{project.title}</span>
                  <span className="font-mono text-xs font-bold text-[var(--accent-text)] tabular-nums">
                    {percent}%
                  </span>
                </div>
                {project.description && (
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">{project.description}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div className="h-full bg-[var(--accent)] rounded-full transition-all duration-500" style={{ width: `${percent}%` }} />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                  <span>{done}/{total} faites</span>
                  <span>{total - done} restantes</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Target className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Progression</span>
        </span>
        {availableProjects.length > 1 && (
          <DashButton variant="ghost" size="xs" onClick={handleNextProject}>
            <span>Suivant</span>
            <RefreshCw className="w-3 h-3" />
          </DashButton>
        )}
      </div>

      <div className="flex items-center gap-4 my-auto">
        <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r={r} stroke="var(--bg-subtle)" strokeWidth="6" fill="none" />
            <circle
              cx="44"
              cy="44"
              r={r}
              stroke="var(--accent)"
              strokeWidth="6"
              strokeDasharray={c}
              strokeDashoffset={c - (stats.percent / 100) * c}
              strokeLinecap="round"
              fill="none"
              className="transition-all duration-700"
            />
          </svg>
          <span className="absolute font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {stats.percent}%
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h4 className="text-sm font-bold text-[var(--text-primary)] truncate">{stats.title}</h4>
          <p className="text-xs font-mono text-[var(--text-muted)]">
            {stats.done} sur {stats.total} tâches terminées
          </p>
          <Link
            href="/tasks"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--accent-text)] hover:underline pt-1"
          >
            <span>Voir détails</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ProjectProgressWidget;
