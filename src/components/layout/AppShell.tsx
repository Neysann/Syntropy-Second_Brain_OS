'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  Calendar as CalendarIcon,
  Search,
  Sun,
  Moon,
  Cloud,
  HardDrive,
  User as UserIcon,
  Settings as SettingsIcon,
  MoreHorizontal,
  Flame,
  Wallet,
  Library,
  Bot,
  X,
} from 'lucide-react';
import Sidebar from './Sidebar';
import CommandPaletteModal from './CommandPaletteModal';
import AuthModal from '../modals/AuthModal';
import WhatsNewModal from '../modals/WhatsNewModal';
import { useTheme } from '@/context/ThemeContext';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useDailyLife } from '@/context/DailyLifeContext';
import { useReading } from '@/context/ReadingContext';
import { SyntropyMark, SyntropyDivider } from '@/components/ui';
import { useAnimatedPresence } from '@/lib/core/usePresence';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { shouldRender: shouldRenderMore, isClosing: isMoreClosing } = useAnimatedPresence(isMoreOpen, 170);

  const { theme, toggleTheme } = useTheme();
  const { isFirebaseConnected, stats } = useData();
  const { user, isLoading } = useAuth();
  const { settings } = useSettings();
  const { currentStreak, budgetStats } = useDailyLife();
  const { books: readingBooks } = useReading();
  const readingInProgress = readingBooks.filter((b) => b.status === 'reading').length;

  const pathname = usePathname();
  const router = useRouter();

  // Écouteur universel clavier (Ctrl+K / Cmd+K)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    const handleOpen = () => setIsSearchOpen(true);
    const handleClose = () => setIsSearchOpen(false);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-command-palette', handleOpen);
    window.addEventListener('close-command-palette', handleClose);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-command-palette', handleOpen);
      window.removeEventListener('close-command-palette', handleClose);
    };
  }, []);

  // Actions déclenchées depuis le System Tray Desktop
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const electron = (window as { electronAPI?: { onTrayAction?: (cb: (a: { type: string }) => void) => () => void } }).electronAPI;
    if (!electron?.onTrayAction) return;

    const cleanup = electron.onTrayAction((action) => {
      if (action.type === 'view-tasks') router.push('/tasks');
      else if (action.type === 'toggle-pomodoro') window.dispatchEvent(new CustomEvent('toggle-pomodoro'));
    });
    return () => {
      if (cleanup) cleanup();
    };
  }, [router]);

  const hasRedirectedRef = React.useRef(false);
  React.useEffect(() => {
    if (typeof window === 'undefined' || hasRedirectedRef.current) return;
    if (pathname === '/' && settings.startupView && settings.startupView !== '/') {
      const hasVisited = sessionStorage.getItem('syntropy_session_started');
      if (!hasVisited) {
        sessionStorage.setItem('syntropy_session_started', 'true');
        hasRedirectedRef.current = true;
        router.push(settings.startupView);
      }
    }
  }, [pathname, settings.startupView, router]);

  // Fenêtre autonome de capture rapide (Alt+Espace)
  if (pathname === '/quick-capture') {
    return <>{children}</>;
  }

  const normalizePath = (p: string) => {
    if (!p) return '/';
    const trimmed = p.replace(/\/+$/, '');
    return trimmed === '' ? '/' : trimmed;
  };

  const isActivePath = (href: string) => normalizePath(pathname) === normalizePath(href.split('?')[0]);

  const totalNotes = stats.totalNotesCount ?? stats.notesCount ?? 0;

  const mobileNavItems = [
    { name: 'Accueil', href: '/', icon: LayoutDashboard, badge: null as number | null },
    { name: 'Tâches', href: '/tasks', icon: CheckSquare, badge: stats.pendingTasksCount > 0 ? stats.pendingTasksCount : null },
    { name: 'Notes', href: '/notes', icon: BookOpen, badge: totalNotes > 0 ? totalNotes : null },
    { name: 'Calendrier', href: '/calendar', icon: CalendarIcon, badge: null as number | null },
  ];

  const moreMenuItems = [
    { name: 'Habitudes', href: '/habits', icon: Flame, meta: currentStreak > 0 ? `${currentStreak}j` : undefined, toneClass: 'text-[var(--tone-amber-text)]' },
    { name: 'Budget', href: '/budget', icon: Wallet, meta: budgetStats ? `${budgetStats.percentUsed}%` : undefined, toneClass: 'text-[var(--tone-teal-text)]' },
    { name: 'Lectures', href: '/reading', icon: Library, meta: readingInProgress > 0 ? `${readingInProgress}` : undefined, toneClass: 'text-[var(--tone-coral-text)]' },
    { name: 'E.V.R.I.S.', href: '/evris', icon: Bot, meta: 'IA', toneClass: 'text-[var(--accent-text)]' },
    { name: 'Paramètres', href: '/settings', icon: SettingsIcon, toneClass: 'text-[var(--text-muted)]' },
  ];

  const isMoreRouteActive = moreMenuItems.some((item) => isActivePath(item.href));

  // 1. Chargement initial de l'authentification
  if (isLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] flex-col gap-5 select-none">
        <SyntropyMark size="lg" pulse />
        <div className="flex flex-col items-center gap-2 w-48">
          <span className="font-bold text-base tracking-tight">Syntropy OS</span>
          <SyntropyDivider className="w-full" />
          <span className="label-caps flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
            Ouverture de votre espace...
          </span>
        </div>
      </div>
    );
  }

  // 2. Authentification obligatoire
  if (!user) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] relative overflow-hidden select-none">
        <AuthModal isOpen={true} canDismiss={false} />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-transparent text-[var(--text-primary)] relative z-[1]">
      {/* Sidebar Desktop / Tablette */}
      <Sidebar onOpenSearch={() => setIsSearchOpen(true)} onOpenAuth={() => setIsAuthModalOpen(true)} />

      {/* Conteneur principal */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Header mobile (< md) */}
        <header className="flex md:hidden items-center justify-between h-14 px-3 sm:px-4 border-b border-[var(--border-default)] bg-[var(--bg-surface)] flex-shrink-0 z-20 select-none">
          <Link href="/" className="flex items-center gap-2 anim-press">
            <SyntropyMark size="sm" />
            <span className="font-bold text-sm tracking-tight text-[var(--text-primary)] flex items-center gap-1.5">
              Syntropy
              <span className="font-mono text-[10px] font-medium px-1 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] leading-none">
                OS
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            {settings.showSyncStatusBadge && (
              <div
                className={`flex items-center gap-1 px-2 h-7 rounded-[var(--radius-sm)] border font-mono text-[10px] ${
                  isFirebaseConnected
                    ? 'bg-[#16A34A]/10 text-[#16A34A] dark:text-[#4ade80] border-[#16A34A]/30'
                    : 'bg-[#D97706]/10 text-[#D97706] dark:text-[#fbbf24] border-[#D97706]/30'
                }`}
                title={isFirebaseConnected ? 'Connecté à Cloud Firestore' : 'Mode Local'}
              >
                {isFirebaseConnected ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                <span className="hidden sm:inline">{isFirebaseConnected ? 'Cloud' : 'Local'}</span>
              </div>
            )}

            <button
              type="button"
              data-search-trigger="true"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Recherche rapide"
              className="h-8 w-8 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Changer de thème"
              className="h-8 w-8 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/settings?tab=profile"
              title={user.displayName || user.email || 'Mon compte'}
              className="h-8 w-8 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] flex items-center justify-center overflow-hidden"
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </Link>
          </div>
        </header>

        {/* Zone de contenu principale avec transition de page & filet accent */}
        <div className="relative flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          <span
            key={`sweep-${pathname}`}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-[var(--accent)] z-30 anim-nav-sweep"
          />
          <main className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden relative flex flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] md:pb-0">
            <div key={pathname} className="flex-1 min-h-0 min-w-0 flex flex-col anim-page-enter">
              {children}
            </div>
          </main>
        </div>

        {/* Tiroir « Plus » mobile avec animation d'ouverture & de sortie */}
        {shouldRenderMore && (
          <div
            className={`md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] ${
              isMoreClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
            }`}
            onClick={() => setIsMoreOpen(false)}
          >
            <div
              className={`absolute bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-3 right-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 ${
                isMoreClosing ? 'anim-drawer-down' : 'anim-drawer-up'
              }`}
              style={{ boxShadow: 'var(--shadow-modal)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-2 py-1.5 mb-1 border-b border-[var(--border-default)]">
                <span className="label-caps">Autres modules</span>
                <button
                  type="button"
                  onClick={() => setIsMoreOpen(false)}
                  aria-label="Fermer le menu"
                  className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {moreMenuItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActivePath(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMoreOpen(false)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[var(--radius-md)] border text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className={`w-4 h-4 flex-shrink-0 ${item.toneClass}`} />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {item.meta && (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">{item.meta}</span>
                      )}
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-[var(--text-muted)]" /> : <Moon className="w-4 h-4 text-[var(--text-muted)]" />}
                  <span>{theme === 'dark' ? 'Mode clair' : 'Mode sombre'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Barre de navigation basse mobile (< md) — 5 onglets équilibrés */}
        <nav className="flex md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] items-center justify-around select-none">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex-1 max-w-[76px] flex flex-col items-center justify-center py-1 rounded-[var(--radius-md)] transition-colors relative ${
                  isActive
                    ? 'text-[var(--accent-text)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge !== null && item.badge > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[15px] h-3.5 px-1 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] font-mono text-[8px] font-bold flex items-center justify-center">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-0.5 truncate max-w-full tracking-tight">{item.name}</span>
                {isActive && <span className="w-5 h-[2px] rounded-full bg-[var(--accent)] absolute -top-1.5" />}
              </Link>
            );
          })}

          {/* 5e onglet : Plus */}
          <button
            type="button"
            onClick={() => setIsMoreOpen((v) => !v)}
            aria-label="Afficher les autres modules"
            className={`flex-1 max-w-[76px] flex flex-col items-center justify-center py-1 rounded-[var(--radius-md)] transition-colors relative cursor-pointer ${
              isMoreOpen || isMoreRouteActive
                ? 'text-[var(--accent-text)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 tracking-tight">Plus</span>
            {(isMoreOpen || isMoreRouteActive) && (
              <span className="w-5 h-[2px] rounded-full bg-[var(--accent)] absolute -top-1.5" />
            )}
          </button>
        </nav>
      </div>

      {/* Palette universelle Ctrl+K */}
      <CommandPaletteModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Modale d'authentification */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} canDismiss={true} />

      {/* Pop-up Nouveautés de version */}
      <WhatsNewModal />
    </div>
  );
};

export default AppShell;
