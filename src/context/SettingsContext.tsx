'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { AppSettings, ThemeSetting, ThemeMode, AccentColor, InkWidthPresetsMap, InkEraserWidthsMap, InkStylusPreset, InkPenTool } from '@/types';
import { useAuth } from './AuthContext';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: 'indigo',
  typography: 'sans',
  density: 'comfortable',
  reducedMotion: false,

  defaultInkPaperColor: 'dark',
  showWordCount: true,
  autoSaveDelay: 2000,

  startupView: '/',
  firstDayOfWeek: 'monday',
  defaultTaskPriority: 'medium',

  showSyncStatusBadge: true,

  greetingName: '',
};

const VALID_ACCENTS: AccentColor[] = ['indigo', 'blue', 'emerald', 'rose', 'amber', 'mono'];

export function normalizeAccentColor(raw?: string | null): AccentColor {
  if (!raw) return 'indigo';
  if ((VALID_ACCENTS as string[]).includes(raw)) return raw as AccentColor;
  switch (raw) {
    case 'red':
      return 'rose';
    case 'monochrome':
      return 'mono';
    case 'cyan':
      return 'blue';
    case 'purple':
    case 'aether':
    case 'mix':
    case 'cyberpunk':
    default:
      return 'indigo';
  }
}

function sanitizeWidthNumber(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val * 2) / 2));
}

function sanitizeInkWidthPresets(raw: unknown): InkWidthPresetsMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<InkWidthPresetsMap>;
  return {
    pen: {
      thin: sanitizeWidthNumber(src.pen?.thin, 2, 1, 20),
      medium: sanitizeWidthNumber(src.pen?.medium, 3.5, 1, 20),
      thick: sanitizeWidthNumber(src.pen?.thick, 7, 1, 20),
    },
    fountain: {
      thin: sanitizeWidthNumber(src.fountain?.thin, 3, 1.5, 24),
      medium: sanitizeWidthNumber(src.fountain?.medium, 5.5, 1.5, 24),
      thick: sanitizeWidthNumber(src.fountain?.thick, 10, 1.5, 24),
    },
    highlighter: {
      thin: sanitizeWidthNumber(src.highlighter?.thin, 12, 6, 60),
      medium: sanitizeWidthNumber(src.highlighter?.medium, 20, 6, 60),
      thick: sanitizeWidthNumber(src.highlighter?.thick, 34, 6, 60),
    },
  };
}

function sanitizeInkEraserWidths(raw: unknown): InkEraserWidthsMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<InkEraserWidthsMap>;
  return {
    thin: sanitizeWidthNumber(src.thin, 8, 4, 64),
    medium: sanitizeWidthNumber(src.medium, 16, 4, 64),
    thick: sanitizeWidthNumber(src.thick, 30, 4, 64),
  };
}

const VALID_INK_PEN_TOOLS: InkPenTool[] = ['pen', 'fountain', 'highlighter'];

function sanitizeInkToolPresets(raw: unknown): InkStylusPreset[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: InkStylusPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Partial<InkStylusPreset>;
    if (typeof o.id !== 'string' || !o.id.trim()) continue;
    const tool: InkPenTool = VALID_INK_PEN_TOOLS.includes(o.tool as InkPenTool) ? (o.tool as InkPenTool) : 'pen';
    const color =
      o.color === 'auto' || (typeof o.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(o.color))
        ? o.color
        : 'auto';
    const min = tool === 'highlighter' ? 6 : tool === 'fountain' ? 1.5 : 1;
    const max = tool === 'highlighter' ? 60 : tool === 'fountain' ? 24 : 20;
    const fallback = tool === 'highlighter' ? 20 : tool === 'fountain' ? 5.5 : 2.5;
    out.push({
      id: o.id.slice(0, 60),
      name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 32) : 'Stylet',
      tool,
      color,
      width: sanitizeWidthNumber(o.width, fallback, min, max),
      shapeAssist: Boolean(o.shapeAssist),
    });
    if (out.length >= 24) break;
  }
  return out;
}

function sanitizeSettings(raw: Partial<AppSettings> & Record<string, unknown>): Partial<AppSettings> {
  const {
    // Strip obsolete legacy UI & settings keys
    uiStyle: _uiStyle,
    darkBgStyle: _darkBgStyle,
    neonIntensity: _neonIntensity,
    previousAccentColor: _prevAccent,
    surfaceTransparency: _transparency,
    reduceTransparency: _reduceTransparency,
    defaultEditorMode: _defaultEditorMode,
    showBacklinks: _showBacklinks,
    hideEmptyParaCategories: _hideEmptyParaCategories,
    showQuotesWidget: _showQuotesWidget,
    inkWidthPresets: rawInkWidths,
    inkEraserWidths: rawEraserWidths,
    inkToolPresets: rawToolPresets,
    ...rest
  } = raw;

  const inkWidthPresets = sanitizeInkWidthPresets(rawInkWidths);
  const inkEraserWidths = sanitizeInkEraserWidths(rawEraserWidths);
  const inkToolPresets = sanitizeInkToolPresets(rawToolPresets);

  return {
    ...rest,
    ...(inkWidthPresets ? { inkWidthPresets } : {}),
    ...(inkEraserWidths ? { inkEraserWidths } : {}),
    ...(inkToolPresets ? { inkToolPresets } : {}),
    accentColor: rest.accentColor ? normalizeAccentColor(String(rest.accentColor)) : 'indigo',
    theme: rest.theme === 'light' || rest.theme === 'dark' || rest.theme === 'auto' ? rest.theme : 'dark',
  };
}

interface SettingsContextType {
  settings: AppSettings;
  effectiveTheme: ThemeMode;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K], debounceCloud?: boolean) => void;
  updateMultipleSettings: (partial: Partial<AppSettings>, debounceCloud?: boolean) => void;
  resetSettings: () => void;
  toggleTheme: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const STORAGE_KEY = 'syntropy_app_settings';

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [systemIsDark, setSystemIsDark] = useState<boolean>(true);
  const { user } = useAuth();

  // 1. Détection du thème système
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // 2. Chargement initial depuis LocalStorage (avec migration douce des anciens thèmes)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSettings((prev) => ({ ...prev, ...sanitizeSettings(parsed) }));
      } else {
        const oldTheme = localStorage.getItem('second_brain_theme');
        if (oldTheme === 'light' || oldTheme === 'dark') {
          setSettings((prev) => ({ ...prev, theme: oldTheme }));
        }
      }
    } catch (e) {
      console.warn('Erreur lors du chargement des paramètres locaux:', e);
    }

    const applyExternalSettingsJson = (raw: string | null) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        setSettings((prev) => {
          const next = { ...prev, ...sanitizeSettings(parsed) };
          if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
          return next;
        });
      } catch {
        // ignore invalid JSON
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) applyExternalSettingsJson(e.newValue);
    };
    const refreshFromLocal = () => {
      try {
        applyExternalSettingsJson(localStorage.getItem(STORAGE_KEY));
      } catch {
        // ignore
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('syntropy-sync-settings', refreshFromLocal);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('syntropy-sync-settings', refreshFromLocal);
    };
  }, []);

  // 3. Synchronisation cloud avec Firebase
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const firestore = db;

    const loadCloudSettings = async () => {
      try {
        const ref = doc(firestore, 'users', user.uid, 'settings', 'general');
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const cloudData = sanitizeSettings(snap.data() as Record<string, unknown>);
          setSettings((prev) => {
            const merged = { ...prev, ...cloudData };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      } catch (err) {
        console.warn('Impossible de charger les paramètres depuis Firestore:', err);
      }
    };

    loadCloudSettings();
  }, [user]);

  // 4. Calcul du thème effectif
  const effectiveTheme: ThemeMode = useMemo(() => {
    if (settings.theme === 'auto') return systemIsDark ? 'dark' : 'light';
    return settings.theme;
  }, [settings.theme, systemIsDark]);

  // 5. Application des attributs DOM
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;

    root.classList.remove('dark', 'light');
    body.classList.remove('dark', 'light');

    root.classList.add(effectiveTheme);
    body.classList.add(effectiveTheme);
    root.style.colorScheme = effectiveTheme;
    root.setAttribute('data-color-mode', effectiveTheme);
    root.setAttribute('data-theme', effectiveTheme);
    body.setAttribute('data-theme', effectiveTheme);

    const accent = normalizeAccentColor(settings.accentColor);
    root.setAttribute('data-accent', accent);
    body.setAttribute('data-accent', accent);

    const font = settings.typography || 'sans';
    root.setAttribute('data-font', font);
    body.setAttribute('data-font', font);

    const density = settings.density || 'comfortable';
    root.setAttribute('data-density', density);
    body.setAttribute('data-density', density);

    const reducedMotion = settings.reducedMotion ? 'true' : 'false';
    root.setAttribute('data-reduced-motion', reducedMotion);
    body.setAttribute('data-reduced-motion', reducedMotion);
  }, [effectiveTheme, settings.accentColor, settings.typography, settings.density, settings.reducedMotion]);

  const firestoreTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    return () => {
      if (firestoreTimeoutRef.current) clearTimeout(firestoreTimeoutRef.current);
    };
  }, []);

  // 6. Sauvegarde
  const persistSettings = useCallback(
    (newSettings: AppSettings, debounceCloud: boolean = true) => {
      setSettings(newSettings);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
        localStorage.setItem(
          'second_brain_theme',
          newSettings.theme === 'auto' ? (systemIsDark ? 'dark' : 'light') : newSettings.theme
        );

        if (user && isFirebaseConfigured && db) {
          if (firestoreTimeoutRef.current) clearTimeout(firestoreTimeoutRef.current);
          const firestore = db;
          const saveCloud = async () => {
            try {
              const ref = doc(firestore, 'users', user.uid, 'settings', 'general');
              await setDoc(ref, newSettings, { merge: true });
            } catch (err) {
              console.error('Erreur lors de la sauvegarde des paramètres dans Firestore:', err);
            }
          };

          if (debounceCloud) {
            firestoreTimeoutRef.current = setTimeout(saveCloud, 700);
          } else {
            saveCloud();
          }
        }
      } catch (err) {
        console.error('Erreur lors de la sauvegarde des paramètres:', err);
      }
    },
    [user, systemIsDark]
  );

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K], debounceCloud?: boolean) => {
      const normalizedValue =
        key === 'accentColor' ? (normalizeAccentColor(String(value)) as AppSettings[K]) : value;
      persistSettings({ ...settings, [key]: normalizedValue }, debounceCloud ?? true);
    },
    [settings, persistSettings]
  );

  const updateMultipleSettings = useCallback(
    (partial: Partial<AppSettings>, debounceCloud?: boolean) => {
      const next = { ...settings, ...sanitizeSettings(partial as Record<string, unknown>) };
      persistSettings(next, debounceCloud ?? true);
    },
    [settings, persistSettings]
  );

  const resetSettings = useCallback(() => {
    persistSettings(DEFAULT_SETTINGS, false);
  }, [persistSettings]);

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeSetting = effectiveTheme === 'dark' ? 'light' : 'dark';
    updateSetting('theme', nextTheme, false);
  }, [effectiveTheme, updateSetting]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        effectiveTheme,
        updateSetting,
        updateMultipleSettings,
        resetSettings,
        toggleTheme,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings doit être utilisé à l'intérieur d'un SettingsProvider");
  }
  return context;
};
