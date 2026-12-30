'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Search,
  Plus,
  Calendar,
  Clock,
  CloudSun,
  FileText,
  CheckSquare,
  FolderGit2,
  Target,
  Quote,
  Timer,
  Music,
  Rss,
  Newspaper,
  Sparkles,
  Image as ImageIcon,
  Flame,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { WIDGET_CATALOG, WidgetId, WidgetMeta, WidgetSize } from '@/types/dashboard';
import { useAnimatedPresence } from '@/lib/core/usePresence';

interface WidgetLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeWidgetIds: WidgetId[];
  onAddWidget: (widgetId: WidgetId, size: WidgetSize) => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Calendar,
  Clock,
  CloudSun,
  FileText,
  CheckSquare,
  FolderGit2,
  Target,
  Quote,
  Timer,
  Music,
  Rss,
  Newspaper,
  Sparkles,
  Image: ImageIcon,
  Flame,
  CheckCircle2,
  Wallet,
};

type CategoryFilter = 'all' | WidgetMeta['category'];

const CATEGORIES: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'information', label: 'Information' },
  { id: 'productivity', label: 'Productivité' },
  { id: 'focus', label: 'Focus & Audio' },
  { id: 'lifestyle', label: 'Style de vie' },
];

const SIZE_OPTIONS: { id: WidgetSize; label: string; footprint: string; cols: number; rows: number }[] = [
  { id: 'small', label: 'Petit', footprint: '1 × 1', cols: 1, rows: 1 },
  { id: 'medium', label: 'Moyen', footprint: '2 × 1', cols: 2, rows: 1 },
  { id: 'large', label: 'Grand', footprint: '2 × 2', cols: 2, rows: 2 },
  { id: 'full', label: 'Large', footprint: '4 × 1', cols: 4, rows: 1 },
];

const WidgetPreviewArt: React.FC<{ widgetId: WidgetId; large?: boolean }> = ({ widgetId, large }) => {
  const heightCls = large ? 'h-36 sm:h-40' : 'h-16';
  switch (widgetId) {
    case 'clock':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] relative overflow-hidden flex flex-col items-center justify-center`}
        >
          <svg
            viewBox="0 0 240 80"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-1/2 opacity-20 text-[var(--tone-amber)] fill-current"
          >
            <path d="M0,80 L0,45 C45,20 95,60 150,32 C195,12 220,40 240,28 L240,80 Z" />
          </svg>
          <span className={`relative font-bold font-mono tabular-nums text-[var(--text-primary)] ${large ? 'text-4xl' : 'text-lg'}`}>
            14:47
          </span>
          {large && <span className="relative text-xs text-[var(--text-muted)] mt-1">Mercredi 30 décembre</span>}
        </div>
      );
    case 'weather':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] px-3.5 flex flex-col justify-center gap-2`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudSun className={`${large ? 'w-9 h-9' : 'w-6 h-6'} text-[var(--tone-amber-text)]`} />
              <span className={`font-bold font-mono tabular-nums text-[var(--text-primary)] ${large ? 'text-3xl' : 'text-base'}`}>
                14°
              </span>
            </div>
            <div className="text-right text-[10px] text-[var(--text-muted)]">
              <span className="block font-medium text-[var(--text-secondary)]">Paris</span>
              <span>↑16° ↓9°</span>
            </div>
          </div>
          {large && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
              {[0.2, 0.35, 0.15].map((start, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 text-[10px] text-[var(--text-muted)]">{['Auj.', 'Jeu', 'Ven'][idx]}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-subtle)] relative overflow-hidden">
                    <div
                      className="h-full rounded-full absolute"
                      style={{
                        left: `${start * 100}%`,
                        width: `${(0.45 - idx * 0.05) * 100}%`,
                        background: 'linear-gradient(90deg, var(--tone-teal), var(--tone-amber), var(--tone-coral))',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    case 'calendar':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex flex-col justify-center gap-1.5`}
        >
          <div className="rounded-[10px] bg-[var(--tone-coral-soft)] border border-[var(--tone-coral-border)] px-2.5 py-1.5">
            <span className="text-[9px] font-mono text-[var(--tone-coral-text)] font-semibold block">Dans 42 min • 15:30</span>
            <span className={`${large ? 'text-xs' : 'text-[10px]'} font-semibold text-[var(--text-primary)] block truncate`}>
              Point projet
            </span>
          </div>
          {large && (
            <>
              <div className="h-6 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                <span className="text-[10px] text-[var(--text-secondary)]">Demain • 10:00 — Revue sprint</span>
              </div>
              <div className="h-6 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] text-[var(--text-secondary)]">Ven • 14:00 — Atelier UX</span>
              </div>
            </>
          )}
        </div>
      );
    case 'audio_player':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex items-center gap-2.5`}
        >
          <div
            className={`${large ? 'w-20 h-20' : 'w-10 h-10'} rounded-[10px] bg-[var(--tone-coral-soft)] border border-[var(--tone-coral-border)] flex items-center justify-center flex-shrink-0`}
            style={{ background: 'radial-gradient(circle at 50% 60%, var(--tone-amber), var(--tone-coral) 62%, var(--bg-canvas))' }}
          >
            <Music className={`${large ? 'w-7 h-7' : 'w-4 h-4'} text-white`} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="w-4/5 h-2 rounded-full bg-[var(--text-primary)]/80" />
            <div className="w-1/2 h-1.5 rounded-full bg-[var(--text-muted)]/40" />
            <div className="flex items-end gap-0.5 h-3 pt-1">
              {[40, 85, 55, 95, 65, 35, 75].map((pct, idx) => (
                <span
                  key={idx}
                  className="w-1 rounded-full bg-[var(--tone-coral)]"
                  style={{ height: `${pct}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    case 'news':
    case 'rss_feed':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex flex-col justify-center gap-1.5`}
        >
          {(large ? [1, 2, 3] : [1, 2]).map((row) => (
            <div
              key={row}
              className="rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-1.5 flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] flex-shrink-0" />
              <div className="flex-1 space-y-1">
                <div className="w-full h-1.5 rounded-full bg-[var(--text-secondary)]/50" />
                {large && <div className="w-2/3 h-1 rounded-full bg-[var(--text-muted)]/30" />}
              </div>
            </div>
          ))}
        </div>
      );
    case 'daily_quote':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-3 flex flex-col items-center justify-center text-center relative overflow-hidden`}
        >
          <div
            className="absolute inset-0 opacity-40"
            style={{ background: 'radial-gradient(circle at bottom, var(--accent-soft), transparent 70%)' }}
          />
          <Quote className={`relative ${large ? 'w-5 h-5 mb-2' : 'w-3.5 h-3.5 mb-1'} text-[var(--accent-text)]`} />
          <p className={`relative italic text-[var(--text-secondary)] ${large ? 'text-xs max-w-[200px]' : 'text-[9px]'}`}>
            « La simplicité est la sophistication suprême. »
          </p>
        </div>
      );
    case 'tasks':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex flex-col justify-center gap-1.5`}
        >
          {(large ? [true, false, false] : [true, false]).map((done, i) => (
            <div key={i} className="flex items-center gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-[5px] flex items-center justify-center text-[8px] flex-shrink-0 ${
                  done
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-surface)]'
                }`}
              >
                {done ? '✓' : ''}
              </span>
              <div className={`h-1.5 rounded-full flex-1 ${done ? 'bg-[var(--text-muted)]/30' : 'bg-[var(--text-secondary)]/50'}`} />
            </div>
          ))}
        </div>
      );
    case 'projects_overview':
    case 'project_progress':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] px-3 flex flex-col justify-center gap-2`}
        >
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-[var(--text-secondary)]">Progression</span>
            <span className="text-[var(--accent-text)] font-bold">75%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div className="w-3/4 h-full rounded-full bg-[var(--accent)]" />
          </div>
        </div>
      );
    case 'focus_timer':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex items-center justify-center gap-2.5`}
        >
          <Timer className={`${large ? 'w-7 h-7' : 'w-4 h-4'} text-[var(--accent-text)]`} />
          <span className={`font-mono font-bold tabular-nums text-[var(--text-primary)] ${large ? 'text-3xl' : 'text-base'}`}>
            25:00
          </span>
        </div>
      );
    case 'streak_duo':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] px-3 flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-1.5">
            <Flame className={`${large ? 'w-8 h-8' : 'w-5 h-5'} text-[var(--tone-amber-text)]`} />
            <span className={`font-mono font-bold text-[var(--text-primary)] ${large ? 'text-2xl' : 'text-sm'}`}>12j</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <span key={n} className="w-2 h-2 rounded-[2px] bg-[var(--accent)]/80" />
            ))}
          </div>
        </div>
      );
    case 'habits_sprint':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex flex-col justify-center gap-2`}
        >
          <div className="flex justify-between text-[9px] font-mono text-[var(--text-muted)]">
            <span>Sprint 10j</span>
            <span className="text-[var(--accent-text)] font-bold">J4/10</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={`h-2 rounded-full ${n <= 3 ? 'bg-[var(--accent)]' : 'bg-[var(--bg-subtle)]'}`} />
            ))}
          </div>
        </div>
      );
    case 'budget_mini':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] px-3 flex items-center justify-between`}
        >
          <Wallet className={`${large ? 'w-8 h-8' : 'w-5 h-5'} text-[var(--tone-teal-text)]`} />
          <div className="text-right">
            <span className={`font-mono font-bold text-[var(--tone-teal-text)] block ${large ? 'text-2xl' : 'text-xs'}`}>+1 450 €</span>
            <span className="text-[9px] text-[var(--text-muted)]">Solde net</span>
          </div>
        </div>
      );
    case 'quick_notes':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 flex flex-col justify-center gap-1.5`}
        >
          <div className="w-2/3 h-1.5 rounded-full bg-[var(--accent)]/60" />
          <div className="w-full h-1.5 rounded-full bg-[var(--text-muted)]/35" />
          <div className="w-4/5 h-1.5 rounded-full bg-[var(--text-muted)]/35" />
        </div>
      );
    case 'interactive':
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] p-2.5 grid grid-cols-4 gap-1 items-center`}
        >
          {['7', '8', '9', '+', '4', '5', '6', '='].map((k) => (
            <span
              key={k}
              className="h-5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[9px] font-mono flex items-center justify-center text-[var(--text-secondary)]"
            >
              {k}
            </span>
          ))}
        </div>
      );
    default:
      return (
        <div
          className={`w-full ${heightCls} rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex items-center justify-center`}
        >
          <Sparkles className={`${large ? 'w-8 h-8' : 'w-5 h-5'} text-[var(--accent-text)]`} />
        </div>
      );
  }
};

export const WidgetLibraryModal: React.FC<WidgetLibraryModalProps> = ({
  isOpen,
  onClose,
  activeWidgetIds,
  onAddWidget,
}) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 160);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<WidgetId>(WIDGET_CATALOG[0].id);
  const [selectedSize, setSelectedSize] = useState<WidgetSize>(WIDGET_CATALOG[0].defaultSize);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return WIDGET_CATALOG.filter((w) => {
      const matchCat = category === 'all' || w.category === category;
      const matchQuery = !q || w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [search, category]);

  const countById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of activeWidgetIds) {
      map[id] = (map[id] || 0) + 1;
    }
    return map;
  }, [activeWidgetIds]);

  const selectedWidget = useMemo(
    () => WIDGET_CATALOG.find((w) => w.id === selectedId) || WIDGET_CATALOG[0],
    [selectedId]
  );

  const handleSelectCard = (widget: WidgetMeta) => {
    setSelectedId(widget.id);
    setSelectedSize(widget.defaultSize);
  };

  const handleConfirmAdd = () => {
    onAddWidget(selectedWidget.id, selectedSize);
    onClose();
  };

  if (!shouldRender) return null;

  const SelectedIcon = ICON_MAP[selectedWidget.iconName] || Sparkles;

  return (
    <div
      className={`fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 ${
        isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bibliothèque de widgets"
        className={`w-full max-w-5xl max-h-[88vh] rounded-[24px] bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-hidden flex flex-col ${
          isClosing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[var(--accent-text)]" />
              Ajouter un widget
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {activeWidgetIds.length} widget(s) actif(s) • aucune limite de nombre
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corps 2 colonnes façon EmberDeck */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Colonne gauche : recherche, catégories, grille d'aperçus */}
          <div className="flex-1 min-h-0 flex flex-col border-b md:border-b-0 md:border-r border-[var(--border-default)] overflow-hidden">
            <div className="p-4 space-y-3 border-b border-[var(--border-default)]">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un widget..."
                  className="w-full h-10 pl-10 pr-3 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] focus:border-[var(--accent-border)] focus:outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-default)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 content-start">
              {filteredCatalog.map((widget) => {
                const Icon = ICON_MAP[widget.iconName] || Sparkles;
                const isSelected = widget.id === selectedWidget.id;
                const activeCount = countById[widget.id] || 0;
                return (
                  <button
                    key={widget.id}
                    type="button"
                    onClick={() => handleSelectCard(widget)}
                    className={`text-left p-2.5 rounded-[18px] border transition-all flex flex-col gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-default)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <WidgetPreviewArt widgetId={widget.id} />
                    <div className="flex items-center justify-between gap-1.5 px-0.5">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Icon className="w-3.5 h-3.5 text-[var(--accent-text)] flex-shrink-0" />
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                          {widget.name}
                        </span>
                      </span>
                      {activeCount > 0 && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] flex-shrink-0">
                          ×{activeCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {filteredCatalog.length === 0 && (
                <div className="col-span-full py-12 text-center text-xs text-[var(--text-muted)]">
                  Aucun widget ne correspond à « {search} ».
                </div>
              )}
            </div>
          </div>

          {/* Colonne droite : Aperçu agrandi + choix de la taille + Ajout */}
          <div className="w-full md:w-[320px] lg:w-[350px] flex-shrink-0 p-4 sm:p-5 flex flex-col justify-between gap-4 bg-[var(--bg-surface)]">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center flex-shrink-0">
                  <SelectedIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{selectedWidget.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-0.5">
                    {selectedWidget.description}
                  </p>
                </div>
              </div>

              <div className="hidden md:block">
                <WidgetPreviewArt widgetId={selectedWidget.id} large />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="label-caps">Taille du widget</span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {SIZE_OPTIONS.find((s) => s.id === selectedSize)?.footprint} cellules
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SIZE_OPTIONS.map((opt) => {
                    const active = selectedSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedSize(opt.id)}
                        className={`p-2.5 rounded-[14px] border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-semibold block leading-tight">{opt.label}</span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">{opt.footprint}</span>
                        </div>
                        {/* Mini schéma 4×2 */}
                        <div className="grid grid-cols-4 gap-0.5 w-8 flex-shrink-0">
                          {Array.from({ length: 8 }).map((_, i) => {
                            const col = i % 4;
                            const row = Math.floor(i / 4);
                            const filled = col < opt.cols && row < opt.rows;
                            return (
                              <span
                                key={i}
                                className={`h-1.5 rounded-[1px] ${
                                  filled
                                    ? active
                                      ? 'bg-[var(--accent)]'
                                      : 'bg-[var(--text-secondary)]'
                                    : 'bg-[var(--bg-subtle)]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmAdd}
              className="w-full h-11 rounded-[16px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer anim-press"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter au tableau de bord</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WidgetLibraryModal;
