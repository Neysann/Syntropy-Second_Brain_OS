'use client';

import React, { useState } from 'react';
import {
  GripVertical,
  X,
  Maximize2,
  Minimize2,
  ArrowLeft,
  ArrowRight,
  Settings,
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
}

export const DashboardGrid: React.FC<DashboardGridProps> = ({
  widgets,
  isEditing,
  showGridLines,
  onRemoveWidget,
  onUpdateWidgetSize,
  onReorderWidgets,
  onOpenWidgetSettings,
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

  const getSizeClasses = (config: DashboardWidgetConfig) => {
    if (config.customSize?.cols === 4) return 'col-span-1 sm:col-span-2 lg:col-span-4 row-span-1';
    if (config.customSize?.cols === 3) return 'col-span-1 sm:col-span-2 lg:col-span-3 row-span-1';
    if (config.customSize?.cols === 2) return 'col-span-1 sm:col-span-1 lg:col-span-2 row-span-1';

    switch (config.size) {
      case 'full':
        return 'col-span-1 sm:col-span-2 lg:col-span-4 row-span-1';
      case 'large':
        return 'col-span-1 sm:col-span-2 lg:col-span-2 row-span-2';
      case 'medium':
        return 'col-span-1 sm:col-span-2 lg:col-span-2 row-span-1';
      case 'small':
      default:
        return 'col-span-1 sm:col-span-1 lg:col-span-1 row-span-1';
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

  const toggleSize = (config: DashboardWidgetConfig) => {
    const cycle: WidgetSize[] = ['small', 'medium', 'large', 'full'];
    const currentIdx = cycle.indexOf(config.size);
    onUpdateWidgetSize(config.id, cycle[(currentIdx + 1) % cycle.length] || 'small');
  };

  return (
    <div
 className={`relative w-full flex-1 h-full overflow-hidden ${showGridLines ? 'dashboard-grid-pattern' : ''}`}
      style={
        showGridLines
          ? {
              backgroundImage: 'radial-gradient(var(--border-strong) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }
          : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full h-full auto-rows-[204px] overflow-y-auto pb-6 anim-stagger">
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
 className={`relative surface-card transition-colors flex flex-col overflow-hidden ${getSizeClasses(config)} ${
                isEditing
                  ? 'border-[var(--accent-border)] ring-1 ring-[var(--accent-soft)]'
                  : 'hover:border-[var(--border-strong)]'
              } ${isDraggingThis ? 'opacity-35 border-dashed border-[var(--accent)]' : ''}`}
            >
              {isInsertBefore && !isDraggingThis && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--accent)] z-30" />
              )}
              {isInsertAfter && !isDraggingThis && (
                <div className="absolute right-0 top-0 bottom-0 w-1 bg-[var(--accent)] z-30" />
              )}

              {isEditing && (
                <div className="absolute top-2 right-2 z-20 flex items-center gap-0.5 p-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-sm">
                  <button
                    type="button"
                    onClick={() => handleMoveWidget(index, 'left')}
                    disabled={index === 0}
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    title="Déplacer vers la gauche"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveWidget(index, 'right')}
                    disabled={index === widgets.length - 1}
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    title="Déplacer vers la droite"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <div
 className="p-1 cursor-grab active:cursor-grabbing text-[var(--accent-text)]"
                    title="Glisser-déposer pour réorganiser"
                  >
                    <GripVertical className="w-3 h-3" />
                  </div>
                  {onOpenWidgetSettings && (
                    <button
                      type="button"
                      onClick={() => onOpenWidgetSettings(config)}
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      title="Personnaliser ce widget"
                    >
                      <Settings className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleSize(config)}
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    title={`Changer la taille (actuelle : ${config.size})`}
                  >
                    {config.size === 'small' ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveWidget(config.id)}
 className="p-1 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                    title="Supprimer ce widget"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              <div className={`flex-1 w-full h-full overflow-hidden ${isEditing ? 'pointer-events-none select-none' : ''}`}>
                {renderWidgetContent(config)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DashboardGrid;
