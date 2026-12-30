'use client';

import React, { useState, useLayoutEffect, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  Calendar as CalendarIcon,
  Search,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  User as UserIcon,
  LogOut,
  Settings as SettingsIcon,
  Flame,
  Wallet,
  Bot,
  Library,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { useDailyLife } from '@/context/DailyLifeContext';
import { useReading } from '@/context/ReadingContext';
import { SyntropyMark } from '@/components/ui';

interface SidebarProps {
  onOpenSearch: () => void;
  onOpenAuth: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenSearch, onOpenAuth }) => {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { stats } = useData();
  const { user, logout } = useAuth();
  const { currentStreak, budgetStats } = useDailyLife();
  const { books: readingBooks } = useReading();
  const readingInProgress = readingBooks.filter((b) => b.status === 'reading').length;

  const navContainerRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [activePill, setActivePill] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 0,
    ready: false,
  });

  const normalizePath = (p: string) => {
    if (!p) return '/';
    const trimmed = p.replace(/\/+$/, '');
    return trimmed === '' ? '/' : trimmed;
  };

  const isLinkActive = (href: string) => {
    const [path] = href.split('?');
    return normalizePath(pathname) === normalizePath(path);
  };

  const navLinks = [
    { name: 'Tableau de bord', href: '/', icon: LayoutDashboard, badge: null as string | number | null, tone: 'accent' as const },
    {
      name: 'Projets & Tâches',
      href: '/tasks',
      icon: CheckSquare,
      badge: stats.pendingTasksCount > 0 ? stats.pendingTasksCount : null,
      tone: 'accent' as const,
    },
    {
      name: 'Notes',
      href: '/notes',
      icon: BookOpen,
      badge: (stats.totalNotesCount ?? stats.notesCount ?? 0) > 0 ? (stats.totalNotesCount ?? stats.notesCount) : null,
      tone: 'teal' as const,
    },
    { name: 'Calendrier', href: '/calendar', icon: CalendarIcon, badge: null as string | number | null, tone: 'coral' as const },
  ];

  const dailyLifeLinks = [
    { name: 'Habitudes', href: '/habits', icon: Flame, badge: currentStreak > 0 ? `${currentStreak}j` : null, tone: 'amber' as const },
    { name: 'Budget', href: '/budget', icon: Wallet, badge: budgetStats ? `${budgetStats.percentUsed}%` : null, tone: 'teal' as const },
    { name: 'Lectures', href: '/reading', icon: Library, badge: readingInProgress > 0 ? readingInProgress : null, tone: 'coral' as const },
  ];

  const useIsoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
  useIsoLayout(() => {
    const container = navContainerRef.current;
    const activeEntry = [...navLinks, ...dailyLifeLinks].find((l) => isLinkActive(l.href));
    const el = activeEntry ? linkRefs.current[activeEntry.href] : null;
    if (!container || !el) {
      setActivePill((p) => (p.ready ? { ...p, ready: false } : p));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const top = eRect.top - cRect.top + container.scrollTop;
    const height = eRect.height;
    setActivePill((prev) =>
      prev.ready && prev.top === top && prev.height === height ? prev : { top, height, ready: true }
    );
  }, [pathname, collapsed]);

  const toneBadgeClasses = {
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]',
    coral: 'bg-[var(--tone-coral-soft)] text-[var(--tone-coral-text)] border-[var(--tone-coral-border)]',
    teal: 'bg-[var(--tone-teal-soft)] text-[var(--tone-teal-text)] border-[var(--tone-teal-border)]',
    amber: 'bg-[var(--tone-amber-soft)] text-[var(--tone-amber-text)] border-[var(--tone-amber-border)]',
  } as const;

  const toneIconClasses = {
    accent: 'text-[var(--accent-text)]',
    coral: 'text-[var(--tone-coral-text)]',
    teal: 'text-[var(--tone-teal-text)]',
    amber: 'text-[var(--tone-amber-text)]',
  } as const;

  const renderNavItem = (link: {
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: string | number | null;
    tone: 'accent' | 'coral' | 'teal' | 'amber';
  }) => {
    const Icon = link.icon;
    const isActive = isLinkActive(link.href);

    return (
      <Link
        key={link.href}
        ref={(el) => {
          linkRefs.current[link.href] = el;
        }}
        href={link.href}
        title={collapsed ? link.name : undefined}
        className={`relative z-10 flex items-center anim-press ${
          collapsed ? 'justify-center h-9 w-9 mx-auto' : 'gap-2.5 px-3 h-9'
        } rounded-[var(--radius-md)] text-sm cursor-pointer group ${
          isActive
            ? activePill.ready
              ? 'text-[var(--text-primary)] font-semibold'
              : 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/80 font-medium'
        }`}
      >
        <Icon
          className={`w-4 h-4 flex-shrink-0 transition-transform duration-150 group-hover:scale-110 ${
            isActive ? toneIconClasses[link.tone] : `${toneIconClasses[link.tone]} opacity-75 group-hover:opacity-100`
          }`}
        />
        {!collapsed && <span className="truncate flex-1">{link.name}</span>}
        {!collapsed && link.badge !== null && (
          <span
            className={`font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-[var(--radius-sm)] border ${
              isActive
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                : toneBadgeClasses[link.tone]
            }`}
          >
            {link.badge}
          </span>
        )}
        {collapsed && link.badge !== null && (
          <span
            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor:
                link.tone === 'coral'
                  ? 'var(--tone-coral)'
                  : link.tone === 'teal'
                  ? 'var(--tone-teal)'
                  : link.tone === 'amber'
                  ? 'var(--tone-amber)'
                  : 'var(--accent)',
            }}
          />
        )}
      </Link>
    );
  };

  return (
    <aside
      className={`hidden md:flex relative flex-col h-screen border-r border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-[width] duration-200 ease-out z-30 flex-shrink-0 select-none ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {/* En-tête & Logo */}
      <div
        className={`flex items-center h-14 border-b border-[var(--border-default)] flex-shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden group cursor-pointer anim-press">
          <SyntropyMark size="sm" />
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-[var(--text-primary)]">Syntropy</span>
                <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] leading-none">
                  OS
                </span>
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)] tracking-wider uppercase truncate">
                Workspace
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Recherche rapide */}
      <div className="p-3 border-b border-[var(--border-default)]">
        <button
          type="button"
          data-search-trigger="true"
          onClick={onOpenSearch}
          title="Palette de commandes & Recherche (Ctrl+K)"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center h-9' : 'gap-2 px-3 h-9'
          } rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors text-xs cursor-pointer`}
        >
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />
          {!collapsed && (
            <div className="flex items-center justify-between w-full min-w-0">
              <span className="truncate font-medium">Rechercher...</span>
              <kbd className="kbd-chip flex-shrink-0">⌘K</kbd>
            </div>
          )}
        </button>
      </div>

      {/* Navigation avec indicateur actif glissant */}
      <div ref={navContainerRef} className="relative flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {activePill.ready && activePill.height > 0 && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-[var(--radius-md)] bg-[var(--accent-soft)] ${
              collapsed ? 'left-1/2 -translate-x-1/2 w-9' : 'left-2.5 right-2.5'
            }`}
            style={{
              top: 0,
              height: `${activePill.height}px`,
              transform: collapsed
                ? `translate3d(-50%, ${activePill.top}px, 0)`
                : `translate3d(0, ${activePill.top}px, 0)`,
              transition: 'transform 220ms var(--ease-out-expo), height 220ms var(--ease-out-expo)',
            }}
          >
            {!collapsed && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-[2px] bg-[var(--accent)]" />
            )}
          </span>
        )}
        <div className="space-y-0.5 relative">
          {!collapsed && <div className="label-caps px-3 pb-1.5">Espace de travail</div>}
          {navLinks.map(renderNavItem)}
        </div>

        <div className="space-y-0.5 pt-3 border-t border-[var(--border-default)] relative">
          {!collapsed && <div className="label-caps px-3 pb-1.5">Quotidien</div>}
          {dailyLifeLinks.map(renderNavItem)}
        </div>
      </div>

      {/* Pied de barre latérale */}
      <div className="p-2.5 border-t border-[var(--border-default)] space-y-2 flex-shrink-0">
        {/* Assistant IA — E.V.R.I.S. */}
        <Link
          href="/evris"
          title="E.V.R.I.S. — Assistant IA"
          className={`flex items-center ${
            collapsed ? 'justify-center h-9 w-9 mx-auto' : 'justify-between px-3 h-9'
          } rounded-[var(--radius-md)] border text-xs font-semibold transition-colors cursor-pointer ${
            isLinkActive('/evris')
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-default)] hover:border-[var(--accent-border)]'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Bot className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span className="font-mono tracking-wide truncate">E.V.R.I.S.</span>}
          </span>
          {!collapsed && (
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[var(--radius-sm)] leading-none ${
                isLinkActive('/evris')
                  ? 'bg-black/15 text-[var(--accent-fg)]'
                  : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
              }`}
            >
              IA
            </span>
          )}
        </Link>

        {/* Profil / Connexion */}
        {user ? (
          collapsed ? (
            <Link
              href="/settings?tab=profile"
              title={user.displayName || user.email || 'Mon compte'}
              className="w-9 h-9 mx-auto rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] flex items-center justify-center hover:border-[var(--border-strong)] transition-colors overflow-hidden"
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'Avatar'} className="w-full h-full object-cover" />
              ) : (
                <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </Link>
          ) : (
            <div className="flex items-center justify-between gap-2 p-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <Link
                href="/settings?tab=profile"
                className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-85 transition-opacity"
                title="Accéder aux réglages du compte"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Avatar'}
                    className="w-7 h-7 rounded-[var(--radius-sm)] object-cover flex-shrink-0 border border-[var(--border-default)]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] font-mono font-bold text-xs flex items-center justify-center flex-shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {user.displayName || 'Utilisateur'}
                    </span>
                    {user.isAdmin && (
                      <span className="font-mono text-[9px] font-semibold px-1 py-0.5 rounded-[var(--radius-sm)] bg-[#D97706]/15 text-[#D97706] dark:text-[#fbbf24] border border-[#D97706]/30 leading-none flex-shrink-0">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] truncate">{user.email || 'Connecté'}</span>
                </div>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Se déconnecter"
                aria-label="Se déconnecter"
                className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer flex-shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className={`w-full h-9 rounded-[var(--radius-md)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer`}
          >
            <UserIcon className="w-3.5 h-3.5 flex-shrink-0" />
            {!collapsed && <span>Connexion</span>}
          </button>
        )}

        {/* Barre d'actions : Paramètres, Thème, Réduire */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/settings"
              title="Paramètres"
              className={`w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center transition-colors cursor-pointer ${
                isLinkActive('/settings')
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Agrandir la barre latérale"
              aria-label="Agrandir la barre latérale"
              className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Link
              href="/settings"
              className={`flex-1 h-8 px-2.5 rounded-[var(--radius-md)] flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                isLinkActive('/settings')
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <SettingsIcon className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Paramètres</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label="Changer de thème"
              className="h-8 w-8 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Réduire la barre latérale"
              aria-label="Réduire la barre latérale"
              className="h-8 w-8 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
