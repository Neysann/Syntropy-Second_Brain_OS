'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { LayoutGrid, RotateCcw, Plus, Check, Save, Palette } from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import {
  ClockWidgetSettings,
  DashboardAppearance,
  DashboardCardStyle,
  DashboardWidgetConfig,
  DEFAULT_DASHBOARD_APPEARANCE,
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
import AppearanceModal from '@/components/dashboard/AppearanceModal';
import { DashButton } from '@/components/dashboard/controls';

const STORAGE_KEY = 'syntropy_dashboard_widgets_v1_17';
const APPEARANCE_STORAGE_KEY = 'syntropy_dashboard_appearance_v1';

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
  const [appearance, setAppearance] = useState<DashboardAppearance>(DEFAULT_DASHBOARD_APPEARANCE);
  const [isEditing, setIsEditing] = useState(false);
  const [showGridLines, setShowGridLines] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isStandbyOpen, setIsStandbyOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [saveToast, setSaveToast] = useState(false);
  const [activeSettingsConfig, setActiveSettingsConfig] = useState<DashboardWidgetConfig | null>(null);
  const lastSyncedJsonRef = useRef<string>('');
  const lastSyncedAppearanceRef = useRef<string>('');
  const localHydratedRef = useRef<boolean>(false);

  const serializeForFirestore = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj)) as T;

  // 1. Chargement initial instantané depuis le cache local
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
      const savedAppearance = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (savedAppearance) {
        const parsedApp = JSON.parse(savedAppearance) as Partial<DashboardAppearance>;
        const merged = { ...DEFAULT_DASHBOARD_APPEARANCE, ...parsedApp };
        setAppearance(merged);
        lastSyncedAppearanceRef.current = JSON.stringify(merged);
      }
    } catch (e) {
      console.warn('Erreur chargement dashboard local', e);
    } finally {
      localHydratedRef.current = true;
    }
  }, []);

  // 2. Synchronisation temps réel Firestore (disposition + apparence EmberDeck)
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const ref = doc(db, 'users', user.uid, 'settings', 'dashboard');

    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { widgets?: unknown; appearance?: Partial<DashboardAppearance> };
          if (Array.isArray(data.widgets) && data.widgets.length > 0) {
            const clean = serializeForFirestore(data.widgets as DashboardWidgetConfig[]);
            const sig = JSON.stringify(clean);
            if (sig !== lastSyncedJsonRef.current) {
              lastSyncedJsonRef.current = sig;
              setWidgets(clean);
              try {
                localStorage.setItem(STORAGE_KEY, sig);
              } catch {
                // ignore
              }
            }
          }
          if (data.appearance && typeof data.appearance === 'object') {
            const merged = { ...DEFAULT_DASHBOARD_APPEARANCE, ...data.appearance };
            const appSig = JSON.stringify(merged);
            if (appSig !== lastSyncedAppearanceRef.current) {
              lastSyncedAppearanceRef.current = appSig;
              setAppearance(merged);
              try {
                localStorage.setItem(APPEARANCE_STORAGE_KEY, appSig);
              } catch {
                // ignore
              }
            }
          }
        } else if (localHydratedRef.current) {
          let initial = DEFAULT_DASHBOARD_LAYOUT;
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) initial = parsed as DashboardWidgetConfig[];
            }
          } catch {
            // keep default
          }
          const clean = serializeForFirestore(initial);
          lastSyncedJsonRef.current = JSON.stringify(clean);
          setDoc(
            ref,
            { widgets: clean, appearance: DEFAULT_DASHBOARD_APPEARANCE, updatedAt: new Date().toISOString() },
            { merge: true }
          ).catch((err) => console.warn("Impossible d'initialiser le dashboard cloud :", err));
        }
      },
      (err) => console.warn('Erreur écoute dashboard Firestore :', err)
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
      } catch {
        // ignore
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

  const persistAppearance = useCallback(
    (next: DashboardAppearance) => {
      const clean = serializeForFirestore(next);
      const sig = JSON.stringify(clean);
      lastSyncedAppearanceRef.current = sig;
      setAppearance(clean);
      try {
        localStorage.setItem(APPEARANCE_STORAGE_KEY, sig);
      } catch {
        // ignore
      }
      if (user && isFirebaseConfigured && db) {
        const ref = doc(db, 'users', user.uid, 'settings', 'dashboard');
        setDoc(ref, { appearance: clean, updatedAt: new Date().toISOString() }, { merge: true }).catch((err) => {
          console.warn('Erreur synchronisation apparence dashboard :', err);
        });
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
    persistWidgets(widgets.map((w) => (w.id === id ? { ...w, size, customSize: undefined } : w)));
  };

  const handleReorderWidgets = (startIndex: number, endIndex: number) => {
    const updated = [...widgets];
    const [moved] = updated.splice(startIndex, 1);
    updated.splice(endIndex, 0, moved);
    persistWidgets(updated.map((item, idx) => ({ ...item, order: idx })));
  };

  const handleUpdateWidgetSettings = (
    id: string,
    newSettings: Record<string, any>,
    meta?: { size?: WidgetSize; cardStyle?: DashboardCardStyle | 'inherit' }
  ) => {
    persistWidgets(
      widgets.map((w) => {
        if (w.id !== id) return w;
        return {
          ...w,
          size: meta?.size ?? w.size,
          customSize: meta?.size ? undefined : w.customSize,
          cardStyle: meta?.cardStyle ?? w.cardStyle,
          settings: { ...(w.settings || {}), ...newSettings },
        };
      }),
      true
    );
  };

  const activeWidgetIds = useMemo(() => widgets.map((w) => w.widgetId), [widgets]);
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
        appearance={appearance}
        isEditing={isEditing}
        weatherSettings={primaryWeatherSettings}
        onToggleEdit={() => setIsEditing((v) => !v)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        onOpenStandby={() => setIsStandbyOpen(true)}
        onOpenAppearance={() => setIsAppearanceOpen(true)}
      />

      {isEditing && (
        <div className="flex-shrink-0 rounded-full px-3.5 py-2 bg-[var(--bg-surface)] border border-[var(--accent-border)] flex flex-wrap items-center justify-between gap-2 anim-fade-up">
          <div className="flex items-center gap-2 text-xs pl-1">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            <span className="font-semibold text-[var(--text-primary)]">Mode édition</span>
            <span className="font-mono text-[11px] text-[var(--text-muted)] hidden md:inline">
              • {widgets.length} widget(s)
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <DashButton
              size="xs"
              variant={showGridLines ? 'primary' : 'secondary'}
              onClick={() => setShowGridLines((v) => !v)}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Repères</span>
            </DashButton>

            <DashButton size="xs" variant="secondary" onClick={() => setIsAppearanceOpen(true)}>
              <Palette className="w-3 h-3" />
              <span>Apparence</span>
            </DashButton>

            <DashButton size="xs" variant="secondary" onClick={() => setIsLibraryOpen(true)}>
              <Plus className="w-3 h-3" />
              <span>Ajouter</span>
            </DashButton>

            <DashButton size="xs" variant="ghost" onClick={handleReset} title="Rétablir la disposition par défaut">
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Réinitialiser</span>
            </DashButton>

            <DashButton size="xs" variant="primary" onClick={handleSave}>
              {saveToast ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
              <span>{saveToast ? 'Enregistré' : 'Enregistrer'}</span>
            </DashButton>
          </div>
        </div>
      )}

      {!isEditing && saveToast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-full bg-[var(--bg-surface)] border border-[var(--accent-border)] shadow-lg text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 anim-fade-up">
          <Check className="w-3.5 h-3.5 text-[var(--color-status-success)]" />
          <span>Tableau de bord synchronisé</span>
        </div>
      )}

      <DashboardGrid
        widgets={widgets}
        appearance={appearance}
        isEditing={isEditing}
        showGridLines={showGridLines}
        onRemoveWidget={handleRemoveWidget}
        onUpdateWidgetSize={handleUpdateWidgetSize}
        onReorderWidgets={handleReorderWidgets}
        onOpenWidgetSettings={(config) => setActiveSettingsConfig(config)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
      />

      <WidgetLibraryModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        activeWidgetIds={activeWidgetIds}
        onAddWidget={handleAddWidget}
      />

      <AppearanceModal
        isOpen={isAppearanceOpen}
        onClose={() => setIsAppearanceOpen(false)}
        appearance={appearance}
        onChange={persistAppearance}
      />

      <StandbyOverlay
        isOpen={isStandbyOpen}
        onClose={() => setIsStandbyOpen(false)}
        weatherSettings={primaryWeatherSettings}
        primaryTimezone={primaryClockSettings?.primaryTimezone}
      />

      <WidgetSettingsModal
        isOpen={!!activeSettingsConfig}
        onClose={() => setActiveSettingsConfig(null)}
        config={activeSettingsConfig}
        onSaveSettings={handleUpdateWidgetSettings}
      />
    </div>
  );
}
