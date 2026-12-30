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
import { DashboardAppearance, DashboardWidgetConfig, WidgetSize } from '@/types/dashboard';
import {
  DashIconButton,
  getCardRadiusClass,
  getCardSurfaceClass,
  getEffectiveCardStyle,
  getGridGapClass,
} from './controls';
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
  appearance: DashboardAppearance;
  isEditing: boolean;
  showGridLines: boolean;
  onRemoveWidget: (id: string) => void;
  onUpdateWidgetSize: (id: string, size: WidgetSize) => void;
  onReorderWidgets: (startIndex: number, endIndex: number) => void;
  onOpenWidgetSettings?: (config: DashboardWidgetConfig) => void;
  onOpenLibrary?: () => void;
}

const SIZE_SHORT_LABEL: Record<WidgetSize, string> = {
  small: '1×1',
  medium: '2×1',
  large: '2×2',
  full: '4×1',
};

export const DashboardGrid: React.FC<DashboardGridProps> = ({
  widgets,
  appearance,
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

  const radiusCls = getCardRadiusClass(appearance.cardCorners);
  const gapCls = getGridGapClass(appearance.cardSpacing);

  return (
    <div
      className={`relative w-full flex-1 min-h-0 overflow-hidden ${radiusCls}`}
      style={
        showGridLines
          ? {
              backgroundImage: 'radial-gradient(var(--border-strong) 1.25px, transparent 1.25px)',
              backgroundSize: '22px 22px',
            }
          : undefined
      }
    >
      <div
        className={`grid grid-cols-2 lg:grid-cols-4 grid-flow-dense ${gapCls} w-full h-full auto-rows-[176px] sm:auto-rows-[198px] lg:auto-rows-[208px] overflow-y-auto pb-8 pr-0.5 anim-stagger`}
      >
        {widgets.map((config, index) => {
          const isDraggingThis = draggedIndex === index;
          const isOverThis = dragOverInfo?.index === index;
          const isInsertBefore = isOverThis && dragOverInfo?.position === 'before';
          const isInsertAfter = isOverThis && dragOverInfo?.position === 'after';
          const effectiveStyle = getEffectiveCardStyle(appearance, config.cardStyle);
          const surfaceCls = getCardSurfaceClass(effectiveStyle);

          return (
            <div
              key={config.id}
              draggable={isEditing}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              className={`relative ${radiusCls} ${surfaceCls} transition-[transform,box-shadow,border-color,opacity] duration-200 ease-out flex flex-col overflow-hidden ${getSizeClasses(
                config
              )} ${
                isEditing
                  ? 'ring-1 ring-[var(--accent-border)] border-[var(--accent-border)]'
                  : effectiveStyle !== 'plain'
                  ? 'anim-card hover:border-[var(--border-strong)]'
                  : ''
              } ${isDraggingThis ? 'opacity-35 border-dashed border-[var(--accent)] scale-[0.97]' : ''}`}
              style={effectiveStyle === 'solid' ? { boxShadow: 'var(--shadow-sm)' } : undefined}
            >
              {isInsertBefore && !isDraggingThis && (
                <div className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-[var(--accent)] z-30" />
              )}
              {isInsertAfter && !isDraggingThis && (
                <div className="absolute right-0 top-3 bottom-3 w-1 rounded-full bg-[var(--accent)] z-30" />
              )}

              {/* Barre de contrôle compacte façon EmberDeck en mode édition (jamais surchargée sur 1×1) */}
              {isEditing && (
                <div className="absolute inset-x-0 top-0 z-20 p-2 flex items-center justify-between gap-1 bg-gradient-to-b from-[var(--bg-surface)]/92 via-[var(--bg-surface)]/70 to-transparent">
                  <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-xs">
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing text-[var(--accent-text)]"
                      title="Glisser pour déplacer"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
                    <DashIconButton
                      size="xs"
                      onClick={() => handleMoveWidget(index, 'left')}
                      disabled={index === 0}
                      aria-label="Déplacer avant"
                      className="w-6 h-6"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </DashIconButton>
                    <DashIconButton
                      size="xs"
                      onClick={() => handleMoveWidget(index, 'right')}
                      disabled={index === widgets.length - 1}
                      aria-label="Déplacer après"
                      className="w-6 h-6"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </DashIconButton>
                  </div>

                  <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-xs">
                    <button
                      type="button"
                      onClick={() => cycleSize(config)}
                      className="h-6 px-2 rounded-full font-mono text-[10px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                      title="Changer la taille (1×1 → 2×1 → 2×2 → 4×1)"
                    >
                      {SIZE_SHORT_LABEL[config.size]}
                    </button>
                    {onOpenWidgetSettings && (
                      <DashIconButton
                        size="xs"
                        onClick={() => onOpenWidgetSettings(config)}
                        aria-label="Réglages du widget"
                        className="w-6 h-6"
                      >
                        <Settings className="w-3 h-3" />
                      </DashIconButton>
                    )}
                    <DashIconButton
                      size="xs"
                      tone="danger"
                      onClick={() => onRemoveWidget(config.id)}
                      aria-label="Supprimer le widget"
                      className="w-6 h-6"
                    >
                      <X className="w-3 h-3" />
                    </DashIconButton>
                  </div>
                </div>
              )}

              <div className={`flex-1 w-full h-full overflow-hidden ${isEditing ? 'pointer-events-none select-none opacity-65' : ''}`}>
                {renderWidgetContent(config)}
              </div>
            </div>
          );
        })}

        {isEditing && onOpenLibrary && (
          <button
            type="button"
            onClick={onOpenLibrary}
            className={`col-span-1 row-span-1 ${radiusCls} border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)]/35 hover:bg-[var(--accent-soft)] flex flex-col items-center justify-center gap-2 text-[var(--accent-text)] transition-colors cursor-pointer`}
          >
            <span className="w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--accent-border)] flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold">Ajouter</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DashboardGrid;
