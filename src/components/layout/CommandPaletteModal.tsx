'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  CheckSquare,
  FolderGit2,
  BookOpen,
  Flame,
  Wallet,
  Calendar as CalendarIcon,
  Settings as SettingsIcon,
  Plus,
  PenTool,
  Sun,
  Moon,
  Maximize2,
  Sparkles,
  LayoutDashboard,
  CornerDownLeft,
  Library,
  Bot,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { useDailyLife } from '@/context/DailyLifeContext';
import { useTheme } from '@/context/ThemeContext';
import { CURRENT_VERSION } from '@/lib/core/version';
import { EmptyState } from '@/components/ui';
import { useAnimatedPresence } from '@/lib/core/usePresence';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type CategoryFilter = 'all' | 'actions' | 'navigation' | 'notes' | 'tasks' | 'calendar' | 'habits';

interface PaletteItem {
  id: string;
  category: CategoryFilter;
  title: string;
  subtitle?: string;
  tags?: string[];
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ isOpen, onClose }) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 160);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const { tasks, projects, notes, events } = useData();
  const { habits } = useDailyLife();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setActiveCategory('all');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeCategory]);

  const toggleFullscreen = () => {
    if (typeof document !== 'undefined') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  const allItems: PaletteItem[] = useMemo(() => {
    const list: PaletteItem[] = [
      // Actions rapides
      {
        id: 'act-new-note',
        category: 'actions',
        title: 'Nouvelle note',
        subtitle: 'Créer un document vierge dans la bibliothèque',
        badge: 'Action',
        icon: Plus,
        onSelect: () => {
          router.push('/notes?action=new');
          onClose();
        },
      },
      {
        id: 'act-new-ink',
        category: 'actions',
        title: 'Nouvelle note manuscrite',
        subtitle: 'Ouvrir le carnet stylet interactif',
        badge: 'Ink',
        icon: PenTool,
        onSelect: () => {
          router.push('/notes?action=new-ink');
          onClose();
        },
      },
      {
        id: 'act-new-task',
        category: 'actions',
        title: 'Nouvelle tâche',
        subtitle: 'Ajouter une tâche au tableau Kanban',
        badge: 'Action',
        icon: CheckSquare,
        onSelect: () => {
          router.push('/tasks?action=new');
          onClose();
        },
      },
      {
        id: 'act-new-event',
        category: 'actions',
        title: 'Nouvel événement',
        subtitle: 'Planifier un rendez-vous ou une échéance',
        badge: 'Agenda',
        icon: CalendarIcon,
        onSelect: () => {
          router.push('/calendar?action=new');
          onClose();
        },
      },
      {
        id: 'act-new-habit',
        category: 'actions',
        title: 'Nouvelle habitude',
        subtitle: 'Créer un rituel quotidien',
        badge: 'Rituel',
        icon: Flame,
        onSelect: () => {
          router.push('/habits?action=new');
          onClose();
        },
      },
      {
        id: 'act-toggle-theme',
        category: 'actions',
        title: theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre',
        subtitle: `Thème actuel : ${theme === 'dark' ? 'Sombre' : 'Clair'}`,
        badge: 'Thème',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'act-fullscreen',
        category: 'actions',
        title: 'Basculer plein écran',
        subtitle: 'Affichage focus sans distraction',
        badge: 'Affichage',
        icon: Maximize2,
        onSelect: toggleFullscreen,
      },
      {
        id: 'act-whats-new',
        category: 'actions',
        title: `Nouveautés Syntropy v${CURRENT_VERSION}`,
        subtitle: 'Consulter les dernières évolutions majeures',
        badge: 'Système',
        icon: Sparkles,
        onSelect: () => {
          window.dispatchEvent(new CustomEvent('open-whats-new'));
          onClose();
        },
      },
      // Navigation
      {
        id: 'nav-dashboard',
        category: 'navigation',
        title: 'Tableau de bord',
        subtitle: 'Grille de widgets personnalisable',
        badge: 'Module',
        icon: LayoutDashboard,
        onSelect: () => {
          router.push('/');
          onClose();
        },
      },
      {
        id: 'nav-tasks',
        category: 'navigation',
        title: 'Projets & Tâches',
        subtitle: 'Priorités, projets et Kanban',
        badge: 'Module',
        icon: CheckSquare,
        onSelect: () => {
          router.push('/tasks');
          onClose();
        },
      },
      {
        id: 'nav-notes',
        category: 'navigation',
        title: 'Notes',
        subtitle: 'Bibliothèque, Docs WYSIWYG, Ink et LaTeX',
        badge: 'Module',
        icon: BookOpen,
        onSelect: () => {
          router.push('/notes');
          onClose();
        },
      },
      {
        id: 'nav-calendar',
        category: 'navigation',
        title: 'Calendrier',
        subtitle: 'Vue mensuelle, agenda et flux iCal',
        badge: 'Module',
        icon: CalendarIcon,
        onSelect: () => {
          router.push('/calendar');
          onClose();
        },
      },
      {
        id: 'nav-habits',
        category: 'navigation',
        title: 'Habitudes',
        subtitle: 'Rituels quotidiens et séries actives',
        badge: 'Module',
        icon: Flame,
        onSelect: () => {
          router.push('/habits');
          onClose();
        },
      },
      {
        id: 'nav-budget',
        category: 'navigation',
        title: 'Budget',
        subtitle: 'Revenus, dépenses et solde mensuel',
        badge: 'Module',
        icon: Wallet,
        onSelect: () => {
          router.push('/budget');
          onClose();
        },
      },
      {
        id: 'nav-reading',
        category: 'navigation',
        title: 'Lectures',
        subtitle: 'Bibliothèque de livres, mangas et romans web',
        badge: 'Module',
        icon: Library,
        onSelect: () => {
          router.push('/reading');
          onClose();
        },
      },
      {
        id: 'nav-evris',
        category: 'navigation',
        title: 'E.V.R.I.S.',
        subtitle: 'Assistant IA local',
        badge: 'IA',
        icon: Bot,
        onSelect: () => {
          router.push('/evris');
          onClose();
        },
      },
      {
        id: 'nav-settings',
        category: 'navigation',
        title: 'Paramètres',
        subtitle: 'Apparence, accent, éditeur, productivité et Desktop',
        badge: 'Config',
        icon: SettingsIcon,
        onSelect: () => {
          router.push('/settings');
          onClose();
        },
      },
    ];

    notes.forEach((note) => {
      const excerpt = (note.content || '').replace(/[#*`_>\[\]]/g, ' ').slice(0, 90);
      const isInk = note.format === 'ink';
      list.push({
        id: `note-${note.id}`,
        category: 'notes',
        title: note.title || 'Note sans titre',
        subtitle: excerpt || 'Document Syntropy',
        tags: note.tags || [],
        badge: isInk ? 'Ink' : 'Note',
        icon: isInk ? PenTool : BookOpen,
        onSelect: () => {
          router.push(`/notes?id=${note.id}`);
          onClose();
        },
      });
    });

    tasks.forEach((task) => {
      const statusLabel = task.status === 'done' ? 'Terminée' : task.status === 'in_progress' ? 'En cours' : 'À faire';
      list.push({
        id: `task-${task.id}`,
        category: 'tasks',
        title: task.title,
        subtitle: task.description || `Priorité ${task.priority || 'medium'} • ${task.category || 'project'}`,
        tags: task.tags || [],
        badge: statusLabel,
        icon: CheckSquare,
        onSelect: () => {
          router.push('/tasks');
          onClose();
        },
      });
    });

    projects.forEach((proj) => {
      list.push({
        id: `proj-${proj.id}`,
        category: 'tasks',
        title: proj.title,
        subtitle: proj.description || `Projet (${proj.category || 'project'})`,
        tags: proj.tags || [],
        badge: 'Projet',
        icon: FolderGit2,
        onSelect: () => {
          router.push(`/tasks?category=${proj.category}`);
          onClose();
        },
      });
    });

    events.forEach((ev) => {
      list.push({
        id: `event-${ev.id}`,
        category: 'calendar',
        title: ev.title,
        subtitle: `${ev.startDate}${ev.description ? ` • ${ev.description}` : ''}`,
        badge: 'Agenda',
        icon: CalendarIcon,
        onSelect: () => {
          router.push('/calendar');
          onClose();
        },
      });
    });

    habits.forEach((habit) => {
      list.push({
        id: `habit-${habit.id}`,
        category: 'habits',
        title: `${habit.icon ? `${habit.icon} ` : ''}${habit.name}`,
        subtitle: habit.goalDescription || `Sprint ${habit.targetDays || 10} jours`,
        badge: 'Habitude',
        icon: Flame,
        onSelect: () => {
          router.push('/habits');
          onClose();
        },
      });
    });

    return list;
  }, [tasks, projects, notes, events, habits, theme, toggleTheme, router, onClose]);

  const filteredItems = useMemo(() => {
    const q = query.toLowerCase().trim();
    return allItems.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false) ||
        (item.badge?.toLowerCase().includes(q) ?? false) ||
        (item.tags?.some((t) => t.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [allItems, query, activeCategory]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length === 0 ? 0 : (prev - 1 + filteredItems.length) % filteredItems.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        filteredItems[selectedIndex]?.onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  if (!shouldRender) return null;

  const categoriesTabs: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: 'Tout' },
    { id: 'actions', label: 'Actions' },
    { id: 'navigation', label: 'Navigation' },
    { id: 'notes', label: 'Notes' },
    { id: 'tasks', label: 'Tâches' },
    { id: 'calendar', label: 'Calendrier' },
    { id: 'habits', label: 'Habitudes' },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-black/65 backdrop-blur-[2px] select-none ${
        isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Palette de commandes"
        className={`w-full max-w-2xl rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col max-h-[80vh] ${
          isClosing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barre de saisie */}
        <div className="flex items-center px-4 h-14 border-b border-[var(--border-default)] gap-3 flex-shrink-0">
          <Search className="w-4 h-4 text-[var(--accent-text)] flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une note, tâche, module ou action..."
            className="w-full bg-transparent border-none outline-none focus-visible:outline-none text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Effacer"
              className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button type="button" onClick={onClose} className="kbd-chip hidden sm:inline-flex cursor-pointer">
            ESC
          </button>
        </div>

        {/* Filtres par catégorie */}
        <div className="flex items-center gap-1 px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-canvas)] overflow-x-auto scrollbar-none flex-shrink-0">
          {categoriesTabs.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 h-7 rounded-[var(--radius-sm)] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Résultats */}
        <div className="overflow-y-auto p-2 space-y-0.5 flex-1">
          {filteredItems.length === 0 ? (
            <EmptyState
              variant="search"
              title={`Rien trouvé pour « ${query} »`}
              description="Essaie un autre mot-clé ou change de filtre."
            />
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  onClick={item.onSelect}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full text-left px-3 py-2.5 rounded-[var(--radius-md)] border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                      : 'border-transparent hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-[var(--radius-sm)] border flex items-center justify-center flex-shrink-0 ${
                        isSelected
                          ? 'bg-[var(--accent)] border-transparent text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">{item.title}</span>
                        {item.badge && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] flex-shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.subtitle && (
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{item.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {item.tags && item.tags.length > 0 && (
                      <div className="hidden sm:flex items-center gap-1">
                        {item.tags.slice(0, 2).map((tag) => (
                          <span key={tag} className="font-mono text-[10px] text-[var(--text-muted)]">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] font-mono text-[10px]">
                        <CornerDownLeft className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Pied de page raccourcis */}
        <div className="px-4 h-10 border-t border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between text-xs text-[var(--text-muted)] flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="kbd-chip">↑</kbd>
              <kbd className="kbd-chip">↓</kbd>
              <span className="hidden sm:inline text-[11px]">Naviguer</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd-chip">↵</kbd>
              <span className="hidden sm:inline text-[11px]">Ouvrir</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd-chip">ESC</kbd>
              <span className="hidden sm:inline text-[11px]">Fermer</span>
            </span>
          </div>
          <span className="font-mono text-[11px]">
            {filteredItems.length} résultat{filteredItems.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>
    </div>
  );
};

export default CommandPaletteModal;
