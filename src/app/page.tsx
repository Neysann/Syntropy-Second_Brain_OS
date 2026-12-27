'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { SlidersHorizontal, Search } from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import {
  DashboardWidgetConfig,
  DEFAULT_DASHBOARD_LAYOUT,
  WidgetId,
  WidgetSize,
} from '@/types/dashboard';
import DashboardGrid from '@/components/dashboard/DashboardGrid';
import WidgetDrawer from '@/components/dashboard/WidgetDrawer';
import WidgetSettingsModal from '@/components/dashboard/WidgetSettingsModal';
import { Button, PageHeader } from '@/components/ui';

const MAX_WIDGETS = 10;
const STORAGE_KEY = 'syntropy_dashboard_widgets_v1_17';

export default function DashboardPage() {
  const { user } = useAuth();
  const { settings } = useSettings();

  const userFirstName =
    settings.greetingName?.trim() ||
    (user?.displayName ? user.displayName.split(' ')[0] : 'Utilisateur');

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Bonjour';
    if (hour >= 12 && hour < 18) return 'Bon après-midi';
    if (hour >= 18 && hour < 23) return 'Bonsoir';
    return 'Bonne nuit';
  }, []);

  const todayFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  }, []);

  const [widgets, setWidgets] = useState<DashboardWidgetConfig[]>(DEFAULT_DASHBOARD_LAYOUT);
  const [isEditing, setIsEditing] = useState(false);
  const [showGridLines, setShowGridLines] = useState(false);
  const [selectedDrawerSize, setSelectedDrawerSize] = useState<WidgetSize>('small');
  const [saveToast, setSaveToast] = useState(false);
  const [activeSettingsConfig, setActiveSettingsConfig] = useState<DashboardWidgetConfig | null>(null);
  const lastSyncedJsonRef = useRef<string>('');
  const localHydratedRef = useRef<boolean>(false);

  const serializeForFirestore = (list: DashboardWidgetConfig[]): DashboardWidgetConfig[] =>
    JSON.parse(JSON.stringify(list)) as DashboardWidgetConfig[];

  // 1. Chargement initial instantané depuis le cache local (hors-ligne / anti-clignotement)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWidgets(parsed);
          lastSyncedJsonRef.current = JSON.stringify(parsed);
        }
      }
    } catch (e) {
      console.warn('Erreur chargement widgets dashboard', e);
    } finally {
      localHydratedRef.current = true;
    }
  }, []);

  // 2. Synchronisation temps réel multi-appareils via Firestore (navigateurs, .exe, .apk)
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const ref = doc(db, 'users', user.uid, 'settings', 'dashboard');

    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { widgets?: unknown };
          if (Array.isArray(data.widgets) && data.widgets.length > 0) {
            const clean = serializeForFirestore(data.widgets as DashboardWidgetConfig[]);
            const sig = JSON.stringify(clean);
            if (sig === lastSyncedJsonRef.current) return;
            lastSyncedJsonRef.current = sig;
            setWidgets(clean);
            try {
              localStorage.setItem(STORAGE_KEY, sig);
            } catch {
              // ignore storage errors
            }
          }
        } else if (localHydratedRef.current) {
          // Première synchronisation : envoyer la disposition locale actuelle vers Firestore
          let initial = DEFAULT_DASHBOARD_LAYOUT;
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) {
                initial = parsed as DashboardWidgetConfig[];
              }
            }
          } catch {
            // keep default
          }
          const clean = serializeForFirestore(initial);
          lastSyncedJsonRef.current = JSON.stringify(clean);
          setDoc(ref, { widgets: clean, updatedAt: new Date().toISOString() }, { merge: true }).catch((err) => {
            console.warn('Impossible d’initialiser le dashboard cloud :', err);
          });
        }
      },
      (err) => {
        console.warn('Erreur écoute dashboard Firestore :', err);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const persistWidgets = useCallback(
    (next: DashboardWidgetConfig[], showFeedback = false) => {
      const clean = serializeForFirestore(next);
      const sig = JSON.stringify(clean);
      lastSyncedJsonRef.current = sig;
      setWidgets(clean);
      try {
        localStorage.setItem(STORAGE_KEY, sig);
      } catch (e) {
        console.warn('Erreur sauvegarde locale widgets', e);
      }
      if (user && isFirebaseConfigured && db) {
        const ref = doc(db, 'users', user.uid, 'settings', 'dashboard');
        setDoc(ref, { widgets: clean, updatedAt: new Date().toISOString() }, { merge: true }).catch((err) => {
          console.warn('Erreur synchronisation cloud widgets :', err);
        });
      }
      if (showFeedback) {
        setSaveToast(true);
        setTimeout(() => setSaveToast(false), 1800);
      }
    },
    [user]
  );

  const handleSave = () => {
    persistWidgets(widgets, true);
    setIsEditing(false);
  };

  const handleReset = () => {
    persistWidgets(DEFAULT_DASHBOARD_LAYOUT, true);
  };

  const handleAddWidget = (widgetId: WidgetId, size: WidgetSize) => {
    if (widgets.length >= MAX_WIDGETS) return;
    const newConfig: DashboardWidgetConfig = {
      id: `w-${widgetId}-${Date.now()}`,
      widgetId,
      size,
      order: widgets.length,
    };
    persistWidgets([...widgets, newConfig]);
  };

  const handleRemoveWidget = (id: string) => {
    persistWidgets(widgets.filter((w) => w.id !== id));
  };

  const handleUpdateWidgetSize = (id: string, size: WidgetSize) => {
    persistWidgets(widgets.map((w) => (w.id === id ? { ...w, size } : w)));
  };

  const handleReorderWidgets = (startIndex: number, endIndex: number) => {
    const updated = [...widgets];
    const [moved] = updated.splice(startIndex, 1);
    updated.splice(endIndex, 0, moved);
    persistWidgets(updated.map((item, idx) => ({ ...item, order: idx })));
  };

  const handleUpdateWidgetSettings = (id: string, newSettings: Record<string, any>) => {
    persistWidgets(
      widgets.map((w) => (w.id === id ? { ...w, settings: { ...(w.settings || {}), ...newSettings } } : w)),
      true
    );
  };

  const activeWidgetIds = widgets.map((w) => w.widgetId);

  return (
    <div className="w-full h-full flex flex-col p-4 sm:p-6 gap-4 overflow-x-hidden">
      <PageHeader
        className="flex-shrink-0"
        eyebrow={
          <>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span>Tableau de bord • {todayFormatted}</span>
          </>
        }
        title={
          <>
            {greeting},{' '}
            <span className="text-[var(--accent-text)]">{userFirstName}</span>
          </>
        }
        description="Content de te retrouver — tout est à sa place pour avancer sereinement."
        actions={
          <>
            <button
              type="button"
              data-search-trigger="true"
              onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
              className="h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-2 transition-colors cursor-pointer"
              title="Ouvrir la palette universelle (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span className="hidden sm:inline">Rechercher...</span>
              <kbd className="kbd-chip">⌘K</kbd>
            </button>

            <div className="h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">{widgets.length}</span>
              <span>/ {MAX_WIDGETS}</span>
            </div>

            <Button
              variant={isEditing ? 'primary' : 'secondary'}
              size="md"
              onClick={() => setIsEditing(!isEditing)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isEditing ? "Terminer l'édition" : 'Personnaliser'}</span>
            </Button>
          </>
        }
      />

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <div
          className={`flex-1 min-h-0 flex flex-col overflow-hidden transition-[padding] duration-200 ${
            isEditing ? 'pr-0 lg:pr-[380px] xl:pr-[420px]' : ''
          }`}
        >
          <DashboardGrid
            widgets={widgets}
            isEditing={isEditing}
            showGridLines={showGridLines}
            onRemoveWidget={handleRemoveWidget}
            onUpdateWidgetSize={handleUpdateWidgetSize}
            onReorderWidgets={handleReorderWidgets}
            onOpenWidgetSettings={(config) => setActiveSettingsConfig(config)}
          />
        </div>

        <WidgetDrawer
          isOpen={isEditing}
          onClose={() => setIsEditing(false)}
          activeWidgetIds={activeWidgetIds}
          onAddWidget={handleAddWidget}
          selectedSize={selectedDrawerSize}
          onSelectSize={setSelectedDrawerSize}
          maxWidgets={MAX_WIDGETS}
          showGridLines={showGridLines}
          onToggleGridLines={() => setShowGridLines(!showGridLines)}
          onReset={handleReset}
          onSave={handleSave}
          saveToast={saveToast}
        />
      </div>

      <WidgetSettingsModal
        isOpen={!!activeSettingsConfig}
        onClose={() => setActiveSettingsConfig(null)}
        config={activeSettingsConfig}
        onSaveSettings={handleUpdateWidgetSettings}
      />
    </div>
  );
}
