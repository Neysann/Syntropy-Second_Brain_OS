'use client';

import React, { useState } from 'react';
import {
  GripVertical,
  X,
  ArrowLeft,
  ArrowRight,
  Settings,
  Plus,
} from 'lucide-react';
import { DashboardWidgetConfig, WidgetSize } from '@/types/dashboard';
import CalendarWidget from './widgets/CalendarWidget';
import ClockWidget from './widgets/ClockWidget';
import WeatherWidget from './widgets/WeatherWidget';
import QuickNotesWidget from './widgets/QuickNotesWidget';
import TodoListWidget from './widgets/TodoListWidget';
import ProjectsOverviewWidget from './widgets/ProjectsOverviewWidget';
import ProjectProgressWidget from './widgets/ProjectProgressWidget';
import FocusTimerWidget from './widgets/FocusTimerWidget';
import DailyQuoteWidget from './widgets/DailyQuoteWidget';
import AudioPlayerWidget from './widgets/AudioPlayerWidget';
import RssFeedWidget from './widgets/RssFeedWidget';
import NewsWidget from './widgets/NewsWidget';
import InteractiveCalcWidget from './widgets/InteractiveCalcWidget';
import MemeWidget from './widgets/MemeWidget';
import StreakWidget from './widgets/StreakWidget';
import HabitsSprintWidget from './widgets/HabitsSprintWidget';
import BudgetMiniWidget from './widgets/BudgetMiniWidget';

interface DashboardGridProps {
  widgets: DashboardWidgetConfig[];
  isEditing: boolean;
  showGridLines: boolean;
  onRemoveWidget: (id: string) => void;
  onUpdateWidgetSize: (id: string, size: WidgetSize) => void;
  onReorderWidgets: (startIndex: number, endIndex: number) => void;
  onOpenWidgetSettings?: (config: DashboardWidgetConfig) => void;
  onOpenLibrary?: () => void;
}

const SIZE_BADGE_LABEL: Record<WidgetSize, string> = {
  small: 'S · 1×1',
  medium: 'M · 2×1',
  large: 'L · 2×2',
  full: 'XL · 4×1',
};

export const DashboardGrid: React.FC<DashboardGridProps> = ({
  widgets,
  isEditing,
  showGridLines,
  onRemoveWidget,
  onUpdateWidgetSize,
  onReorderWidgets,
  onOpenWidgetSettings,
  onOpenLibrary,
}) => {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverInfo, setDragOverInfo] = useState<{
    index: number;
    position: 'before' | 'after';
  } | null>(null);

  const renderWidgetContent = (config: DashboardWidgetConfig) => {
    const handleOpenSettings = onOpenWidgetSettings
      ? () => onOpenWidgetSettings(config)
      : undefined;

    switch (config.widgetId) {
      case 'calendar':
        return <CalendarWidget size={config.size} />;
      case 'clock':
        return <ClockWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'weather':
        return <WeatherWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'quick_notes':
        return <QuickNotesWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'tasks':
        return <TodoListWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'projects_overview':
        return <ProjectsOverviewWidget size={config.size} />;
      case 'project_progress':
        return <ProjectProgressWidget size={config.size} />;
      case 'focus_timer':
        return <FocusTimerWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'daily_quote':
        return <DailyQuoteWidget size={config.size} isEditing={isEditing} />;
      case 'audio_player':
        return <AudioPlayerWidget size={config.size} settings={config.settings} onOpenSettings={handleOpenSettings} />;
      case 'rss_feed':
        return <RssFeedWidget size={config.size} />;
      case 'news':
        return <NewsWidget size={config.size} />;
      case 'interactive':
        return <InteractiveCalcWidget size={config.size} />;
      case 'meme':
        return <MemeWidget size={config.size} />;
      case 'streak_duo':
        return <StreakWidget size={config.size} />;
      case 'habits_sprint':
        return <HabitsSprintWidget size={config.size} />;
      case 'budget_mini':
        return <BudgetMiniWidget size={config.size} />;
      default:
        return <div className="p-4 text-xs text-[var(--text-muted)]">Widget non reconnu</div>;
    }
  };

  // Grille bento 2 colonnes mobile portrait, 4 colonnes desktop
  const getSizeClasses = (config: DashboardWidgetConfig) => {
    if (config.customSize?.cols === 4) return 'col-span-2 lg:col-span-4 row-span-1';
    if (config.customSize?.cols === 3) return 'col-span-2 lg:col-span-3 row-span-1';
    if (config.customSize?.cols === 2 && config.size === 'small') {
      return 'col-span-2 lg:col-span-2 row-span-1';
    }

    switch (config.size) {
      case 'full':
        return 'col-span-2 lg:col-span-4 row-span-1';
      case 'large':
        return 'col-span-2 lg:col-span-2 row-span-2';
      case 'medium':
        return 'col-span-2 lg:col-span-2 row-span-1';
      case 'small':
      default:
        return 'col-span-1 lg:col-span-1 row-span-1';
    }
  };

  const handleMoveWidget = (index: number, direction: 'left' | 'right') => {
    const target = direction === 'left' ? index - 1 : index + 1;
    if (target >= 0 && target < widgets.length) onReorderWidgets(index, target);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    setDragOverInfo({ index, position: e.clientX < rect.left + rect.width / 2 ? 'before' : 'after' });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null) return;

    let destIndex = targetIndex;
    if (dragOverInfo) {
      if (dragOverInfo.position === 'after' && draggedIndex < targetIndex) destIndex = targetIndex;
      else if (dragOverInfo.position === 'after' && draggedIndex > targetIndex) destIndex = targetIndex + 1;
      else if (dragOverInfo.position === 'before' && draggedIndex < targetIndex) destIndex = targetIndex - 1;
      else if (dragOverInfo.position === 'before' && draggedIndex > targetIndex) destIndex = targetIndex;
    }
    destIndex = Math.max(0, Math.min(widgets.length - 1, destIndex));

    if (draggedIndex !== destIndex) onReorderWidgets(draggedIndex, destIndex);
    setDraggedIndex(null);
    setDragOverInfo(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverInfo(null);
  };

  const cycleSize = (config: DashboardWidgetConfig) => {
    const cycle: WidgetSize[] = ['small', 'medium', 'large', 'full'];
    const currentIdx = cycle.indexOf(config.size);
    onUpdateWidgetSize(config.id, cycle[(currentIdx + 1) % cycle.length] || 'small');
  };

  return (
    <div
      className="relative w-full flex-1 min-h-0 overflow-hidden rounded-[22px]"
      style={
        showGridLines
          ? {
              backgroundImage: 'radial-gradient(var(--border-strong) 1.25px, transparent 1.25px)',
              backgroundSize: '22px 22px',
            }
          : undefined
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 grid-flow-dense gap-3 sm:gap-3.5 w-full h-full auto-rows-[176px] sm:auto-rows-[198px] lg:auto-rows-[208px] overflow-y-auto pb-8 pr-0.5 anim-stagger">
        {widgets.map((config, index) => {
          const isDraggingThis = draggedIndex === index;
          const isOverThis = dragOverInfo?.index === index;
          const isInsertBefore = isOverThis && dragOverInfo?.position === 'before';
          const isInsertAfter = isOverThis && dragOverInfo?.position === 'after';

          return (
            <div
              key={config.id}
              draggable={isEditing}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              className={`relative bg-[var(--bg-surface)] border rounded-[22px] transition-all flex flex-col overflow-hidden ${getSizeClasses(
                config
              )} ${
                isEditing
                  ? 'border-[var(--accent-border)] ring-1 ring-[var(--accent-soft)]'
                  : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
              } ${isDraggingThis ? 'opacity-35 border-dashed border-[var(--accent)] scale-[0.98]' : ''}`}
              style={{ boxShadow: 'var(--shadow-sm)' }}
            >
              {isInsertBefore && !isDraggingThis && (
                <div className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-[var(--accent)] z-30" />
              )}
              {isInsertAfter && !isDraggingThis && (
                <div className="absolute right-0 top-3 bottom-3 w-1 rounded-full bg-[var(--accent)] z-30" />
              )}

              {isEditing && (
                <div className="absolute top-2.5 right-2.5 left-2.5 z-20 flex items-center justify-between gap-1 pointer-events-none">
                  <div
                    className="pointer-events-auto h-7 px-2 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-sm border border-[var(--border-strong)] shadow-sm flex items-center gap-1 cursor-grab active:cursor-grabbing text-[var(--accent-text)]"
                    title="Glisser-déposer pour réorganiser"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                    <button
                      type="button"
                      onClick={() => handleMoveWidget(index, 'left')}
                      disabled={index === 0}
                      aria-label="Déplacer avant"
                      className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveWidget(index, 'right')}
                      disabled={index === widgets.length - 1}
                      aria-label="Déplacer après"
                      className="p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="pointer-events-auto flex items-center gap-1 p-0.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-sm border border-[var(--border-strong)] shadow-sm">
                    <button
                      type="button"
                      onClick={() => cycleSize(config)}
                      className="h-6 px-2 rounded-full font-mono text-[10px] font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                      title="Changer la taille (S → M → L → XL)"
                    >
                      {SIZE_BADGE_LABEL[config.size]}
                    </button>
                    {onOpenWidgetSettings && (
                      <button
                        type="button"
                        onClick={() => onOpenWidgetSettings(config)}
                        aria-label="Options du widget"
                        className="w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] flex items-center justify-center cursor-pointer"
                      >
                        <Settings className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveWidget(config.id)}
                      aria-label="Supprimer ce widget"
                      className="w-6 h-6 rounded-full text-[var(--text-secondary)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              <div className={`flex-1 w-full h-full overflow-hidden ${isEditing ? 'pointer-events-none select-none opacity-85' : ''}`}>
                {renderWidgetContent(config)}
              </div>
            </div>
          );
        })}

        {/* Tuile d'ajout rapide visible en mode édition */}
        {isEditing && onOpenLibrary && (
          <button
            type="button"
            onClick={onOpenLibrary}
            className="col-span-1 row-span-1 rounded-[22px] border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)]/50 hover:bg-[var(--accent-soft)] flex flex-col items-center justify-center gap-2 text-[var(--accent-text)] transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--accent-border)] flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold">Ajouter un widget</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DashboardGrid;
