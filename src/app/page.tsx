'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { LayoutGrid, RotateCcw, Plus, Check, Save } from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import {
  ClockWidgetSettings,
  DashboardWidgetConfig,
  DEFAULT_DASHBOARD_LAYOUT,
  WeatherWidgetSettings,
  WidgetId,
  WidgetSize,
} from '@/types/dashboard';
import DashboardHero from '@/components/dashboard/DashboardHero';
import DashboardGrid from '@/components/dashboard/DashboardGrid';
import WidgetLibraryModal from '@/components/dashboard/WidgetLibraryModal';
import StandbyOverlay from '@/components/dashboard/StandbyOverlay';
import WidgetSettingsModal from '@/components/dashboard/WidgetSettingsModal';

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
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isStandbyOpen, setIsStandbyOpen] = useState(false);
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
            console.warn("Impossible d'initialiser le dashboard cloud :", err);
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
    const newConfig: DashboardWidgetConfig = {
      id: `w-${widgetId}-${Date.now()}`,
      widgetId,
      size,
      order: widgets.length,
    };
    persistWidgets([...widgets, newConfig], true);
  };

  const handleRemoveWidget = (id: string) => {
    persistWidgets(widgets.filter((w) => w.id !== id));
  };

  const handleUpdateWidgetSize = (id: string, size: WidgetSize) => {
    persistWidgets(
      widgets.map((w) => (w.id === id ? { ...w, size, customSize: undefined } : w))
    );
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

  const activeWidgetIds = useMemo(() => widgets.map((w) => w.widgetId), [widgets]);

  // Reprendre la ville / fuseau configurés dans les widgets Météo & Horloge pour le Hero et le mode Veille
  const primaryWeatherSettings = useMemo(
    () => widgets.find((w) => w.widgetId === 'weather')?.settings as WeatherWidgetSettings | undefined,
    [widgets]
  );
  const primaryClockSettings = useMemo(
    () => widgets.find((w) => w.widgetId === 'clock')?.settings as ClockWidgetSettings | undefined,
    [widgets]
  );

  return (
    <div className="w-full h-full flex flex-col p-3.5 sm:p-5 lg:p-6 gap-3.5 sm:gap-4 overflow-x-hidden">
      <DashboardHero
        greeting={greeting}
        userFirstName={userFirstName}
        todayFormatted={todayFormatted}
        widgetCount={widgets.length}
        isEditing={isEditing}
        weatherSettings={primaryWeatherSettings}
        onToggleEdit={() => setIsEditing((v) => !v)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onOpenStandby={() => setIsStandbyOpen(true)}
      />

      {/* Barre contextuelle d'édition (affichée uniquement en mode édition) */}
      {isEditing && (
        <div className="flex-shrink-0 rounded-[16px] px-3.5 py-2 bg-[var(--bg-surface)] border border-[var(--accent-border)] flex flex-wrap items-center justify-between gap-2 anim-fade-up">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            <span className="font-semibold text-[var(--text-primary)]">Mode édition</span>
            <span className="font-mono text-[11px] text-[var(--text-muted)] hidden sm:inline">
              • {widgets.length} widget(s) • glisser pour réorganiser
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setShowGridLines((v) => !v)}
              className={`h-8 px-2.5 rounded-full border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                showGridLines
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Repères</span>
            </button>

            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="h-8 px-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] text-[11px] font-medium text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[var(--accent-text)]" />
              <span>Ajouter</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-8 px-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
              title="Rétablir la disposition par défaut"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Réinitialiser</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="h-8 px-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {saveToast ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
              <span>{saveToast ? 'Enregistré' : 'Enregistrer'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Feedback discret hors mode édition */}
      {!isEditing && saveToast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-full bg-[var(--bg-surface)] border border-[var(--accent-border)] shadow-lg text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 anim-fade-up">
          <Check className="w-3.5 h-3.5 text-emerald-500" />
          <span>Tableau de bord synchronisé</span>
        </div>
      )}

      {/* Grille Bento responsive */}
      <DashboardGrid
        widgets={widgets}
        isEditing={isEditing}
        showGridLines={showGridLines}
        onRemoveWidget={handleRemoveWidget}
        onUpdateWidgetSize={handleUpdateWidgetSize}
        onReorderWidgets={handleReorderWidgets}
        onOpenWidgetSettings={(config) => setActiveSettingsConfig(config)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
      />

      {/* Bibliothèque de widgets 2 colonnes façon EmberDeck */}
      <WidgetLibraryModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        activeWidgetIds={activeWidgetIds}
        onAddWidget={handleAddWidget}
      />

      {/* Mode Veille plein écran façon EmberDeck Standby */}
      <StandbyOverlay
        isOpen={isStandbyOpen}
        onClose={() => setIsStandbyOpen(false)}
        weatherSettings={primaryWeatherSettings}
        primaryTimezone={primaryClockSettings?.primaryTimezone}
      />

      {/* Modale d'options par widget */}
      <WidgetSettingsModal
        isOpen={!!activeSettingsConfig}
        onClose={() => setActiveSettingsConfig(null)}
        config={activeSettingsConfig}
        onSaveSettings={handleUpdateWidgetSettings}
      />
    </div>
  );
}
