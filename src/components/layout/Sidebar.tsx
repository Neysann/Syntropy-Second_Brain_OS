'use client';

import React, { useState, useMemo } from 'react';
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
  FolderGit2,
  Layers,
  Archive,
  Compass,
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
import { useSettings } from '@/context/SettingsContext';
import { useDailyLife } from '@/context/DailyLifeContext';
import { useReading } from '@/context/ReadingContext';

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
  const { settings } = useSettings();
  const { currentStreak, budgetStats } = useDailyLife();
  const { books: readingBooks } = useReading();
  const readingInProgress = readingBooks.filter((b) => b.status === 'reading').length;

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
    { name: 'Tableau de bord', href: '/', icon: LayoutDashboard, badge: null as string | number | null },
    {
      name: 'Projets & Tâches',
      href: '/tasks',
      icon: CheckSquare,
      badge: stats.pendingTasksCount > 0 ? stats.pendingTasksCount : null,
    },
    {
      name: 'Notes',
      href: '/notes',
      icon: BookOpen,
      badge: (stats.totalNotesCount ?? stats.notesCount ?? 0) > 0 ? (stats.totalNotesCount ?? stats.notesCount) : null,
    },
    { name: 'Calendrier', href: '/calendar', icon: CalendarIcon, badge: null as string | number | null },
  ];

  const dailyLifeLinks = [
    { name: 'Habitudes', href: '/habits', icon: Flame, badge: currentStreak > 0 ? `${currentStreak}j` : null },
    { name: 'Budget', href: '/budget', icon: Wallet, badge: budgetStats ? `${budgetStats.percentUsed}%` : null },
    { name: 'Lectures', href: '/reading', icon: Library, badge: readingInProgress > 0 ? readingInProgress : null },
  ];

  const paraLinks = useMemo(() => {
    const list = [
      { name: 'Projets', category: 'project', icon: FolderGit2, count: stats.projectsCount },
      { name: 'Domaines', category: 'area', icon: Layers, count: stats.areasCount },
      { name: 'Ressources', category: 'resource', icon: Compass, count: stats.resourcesCount },
      { name: 'Archives', category: 'archive', icon: Archive, count: stats.archivesCount },
    ];
    return settings.hideEmptyParaCategories ? list.filter((item) => item.count > 0) : list;
  }, [stats, settings.hideEmptyParaCategories]);

  const renderNavItem = (link: { name: string; href: string; icon: React.ComponentType<{ className?: string }>; badge: string | number | null }) => {
    const Icon = link.icon;
    const isActive = isLinkActive(link.href);

    return (
      <Link
        key={link.href}
        href={link.href}
        title={collapsed ? link.name : undefined}
        className={`relative flex items-center ${
          collapsed ? 'justify-center h-9 w-9 mx-auto' : 'gap-2.5 px-3 h-9'
        } rounded-[var(--radius-md)] text-sm transition-colors cursor-pointer group ${
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-medium'
        }`}
      >
        {isActive && !collapsed && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-[2px] bg-[var(--accent)]"
          />
        )}
        <Icon
          className={`w-4 h-4 flex-shrink-0 transition-colors ${
            isActive ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
          }`}
        />
        {!collapsed && <span className="truncate flex-1">{link.name}</span>}
        {!collapsed && link.badge !== null && (
          <span
            className={`font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-[var(--radius-sm)] border ${
              isActive
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]'
            }`}
          >
            {link.badge}
          </span>
        )}
        {collapsed && link.badge !== null && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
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
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden group cursor-pointer">
          <div className="w-8 h-8 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-default)] bg-[var(--bg-canvas)] flex-shrink-0 flex items-center justify-center">
            <img src="/logo.png" alt="Syntropy Logo" className="w-full h-full object-cover" />
          </div>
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

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div className="space-y-0.5">
          {!collapsed && <div className="label-caps px-3 pb-1.5">Espace de travail</div>}
          {navLinks.map(renderNavItem)}
        </div>

        <div className="space-y-0.5 pt-3 border-t border-[var(--border-default)]">
          {!collapsed && <div className="label-caps px-3 pb-1.5">Quotidien</div>}
          {dailyLifeLinks.map(renderNavItem)}
        </div>

        {!collapsed && (
          <div className="space-y-0.5 pt-3 border-t border-[var(--border-default)]">
            <div className="label-caps px-3 pb-1.5">Méthode PARA</div>
            {paraLinks.map((para) => {
              const Icon = para.icon;
              return (
                <Link
                  key={para.category}
                  href={`/tasks?category=${para.category}`}
                  className="flex items-center justify-between px-3 h-8 rounded-[var(--radius-md)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />
                    <span className="truncate">{para.name}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">{para.count}</span>
                </Link>
              );
            })}
          </div>
        )}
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
