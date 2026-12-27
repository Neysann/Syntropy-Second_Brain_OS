'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  AppSettings,
  ThemeSetting,
  ThemeMode,
  AccentColor,
  DarkBgStyle,
  NeonIntensity,
  TypographyStyle,
  DisplayDensity,
  DefaultEditorMode,
  AutoSaveDelay,
  StartupView,
  FirstDayOfWeek,
  TaskPriority,
} from '@/types';
import { useAuth } from './AuthContext';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/core/firebase';

export const DEFAULT_SETTINGS: AppSettings = {
  uiStyle: 'syntropy',
  theme: 'dark',
  accentColor: 'purple',
  previousAccentColor: 'purple',
  darkBgStyle: 'zinc',
  neonIntensity: 'vibrant',
  typography: 'sans',
  density: 'comfortable',

  defaultEditorMode: 'write',
  defaultInkPaperColor: 'dark',
  showWordCount: true,
  autoSaveDelay: 2000,
  showBacklinks: true,

  startupView: '/',
  firstDayOfWeek: 'monday',
  hideEmptyParaCategories: false,
  defaultTaskPriority: 'medium',

  showSyncStatusBadge: true,

  greetingName: '',
  showQuotesWidget: false,

  surfaceTransparency: 35,
  reduceTransparency: false,
};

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
  const [isLoaded, setIsLoaded] = useState(false);
  const { user } = useAuth();

  // 1. Détection du thème système
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };

    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // 2. Chargement initial depuis LocalStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSettings((prev) => ({ ...prev, ...parsed }));
      } else {
        // Migration depuis second_brain_theme si existant
        const oldTheme = localStorage.getItem('second_brain_theme');
        if (oldTheme === 'light' || oldTheme === 'dark') {
          setSettings((prev) => ({ ...prev, theme: oldTheme }));
        }
        const oldNeon = localStorage.getItem('syntropy_neon_intensity');
        if (oldNeon === 'vibrant' || oldNeon === 'subtle' || oldNeon === 'none') {
          setSettings((prev) => ({ ...prev, neonIntensity: oldNeon }));
        }
      }
    } catch (e) {
      console.warn('Erreur lors du chargement des paramètres locaux:', e);
    } finally {
      setIsLoaded(true);
    }

    const applyExternalSettingsJson = (raw: string | null) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        setSettings((prev) => {
          const next = { ...prev, ...parsed };
          if (JSON.stringify(prev) === JSON.stringify(next)) {
            return prev;
          }
          return next;
        });
      } catch {}
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        applyExternalSettingsJson(e.newValue);
      }
    };
    const refreshFromLocal = () => {
      try {
        applyExternalSettingsJson(localStorage.getItem(STORAGE_KEY));
      } catch {}
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('syntropy-sync-settings', refreshFromLocal);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('syntropy-sync-settings', refreshFromLocal);
    };
  }, []);

  // 3. Synchronisation cloud avec Firebase (si l'utilisateur est connecté)
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    const firestore = db;

    const loadCloudSettings = async () => {
      try {
        const ref = doc(firestore, 'users', user.uid, 'settings', 'general');
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const cloudData = snap.data() as Partial<AppSettings>;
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

  // 4. Calcul du thème effectif ('light' ou 'dark')
  const effectiveTheme: ThemeMode = useMemo(() => {
    if (settings.theme === 'auto') {
      return systemIsDark ? 'dark' : 'light';
    }
    return settings.theme;
  }, [settings.theme, systemIsDark]);

  // 5. Application des attributs DOM dynamiques
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;

    // A. Thème (dark / light)
    root.classList.remove('dark', 'light');
    body.classList.remove('dark', 'light');
    root.removeAttribute('data-theme');
    body.removeAttribute('data-theme');

    if (effectiveTheme === 'dark') {
      root.classList.add('dark');
      body.classList.add('dark');
      root.style.colorScheme = 'dark';
      root.setAttribute('data-color-mode', 'dark');
      root.setAttribute('data-theme', 'dark');
      body.setAttribute('data-theme', 'dark');
    } else {
      root.classList.add('light');
      body.classList.add('light');
      root.style.colorScheme = 'light';
      root.setAttribute('data-color-mode', 'light');
      root.setAttribute('data-theme', 'light');
      body.setAttribute('data-theme', 'light');
    }

    // B. Couleur d'accentuation (Verrouillée sur Cyberpunk Jaune/Bleu si Cyberpunk, ou Rouge si Nothing OS)
    const isCyberpunkActive = settings.uiStyle === 'cyberpunk';
    const isNothingActive = settings.uiStyle === 'nothing';
    const rawAccent = isCyberpunkActive ? 'cyberpunk' : (isNothingActive ? 'red' : (settings.accentColor || 'purple'));
    const accent = rawAccent === 'rose' ? 'red' : rawAccent;
    root.setAttribute('data-accent', accent);
    body.setAttribute('data-accent', accent);

    // C. Style de fond sombre (OLED vs Zinc)
    const isOled = effectiveTheme === 'dark' && settings.darkBgStyle === 'oled';
    if (isOled) {
      root.setAttribute('data-dark-bg', 'oled');
      body.setAttribute('data-dark-bg', 'oled');
      root.classList.add('oled');
      body.classList.add('oled');
    } else {
      root.setAttribute('data-dark-bg', 'zinc');
      body.setAttribute('data-dark-bg', 'zinc');
      root.classList.remove('oled');
      body.classList.remove('oled');
    }

    // D. Typographie
    const font = settings.typography || 'sans';
    root.setAttribute('data-font', font);
    body.setAttribute('data-font', font);

    // E. Densité d'affichage
    const density = settings.density || 'comfortable';
    root.setAttribute('data-density', density);
    body.setAttribute('data-density', density);

    // F. Intensité de l'effet néon & Luminescence (vibrant / subtle / none)
    const neon = settings.neonIntensity || 'vibrant';
    root.setAttribute('data-neon', neon);
    body.setAttribute('data-neon', neon);
    root.classList.remove('neon-vibrant', 'neon-subtle', 'neon-none');
    body.classList.remove('neon-vibrant', 'neon-subtle', 'neon-none');
    root.classList.add(`neon-${neon}`);
    body.classList.add(`neon-${neon}`);

    // G. Transparence des surfaces (Liquid Glass - V2.6)
    const rawTransparency = typeof settings.surfaceTransparency === 'number' ? settings.surfaceTransparency : 35;
    const isReduced = Boolean(settings.reduceTransparency);

    // Si « Réduire les effets de transparence » est activé, surfaces opaques (0%) et flou désactivé (0px)
    const effectiveTransparency = isReduced ? 0 : Math.max(0, Math.min(45, rawTransparency));
    const effectiveBlur = isReduced ? 0 : Math.round((effectiveTransparency / 45) * 20);

    root.style.setProperty('--glass-transparency', `${effectiveTransparency}%`);
    root.style.setProperty('--glass-blur', `${effectiveBlur}px`);
    root.style.setProperty('--glass-blur-raw', `${effectiveBlur}`);

    const alpha = isReduced ? 1 : Math.max(0.45, 1 - (effectiveTransparency / 100));
    const cardAlpha = isReduced ? 1 : Math.max(0.55, 1 - (effectiveTransparency * 0.75 / 100));

    if (effectiveTheme === 'dark') {
      const isOled = settings.darkBgStyle === 'oled';
      const baseRgb = isOled ? '0, 0, 0' : '18, 18, 24';
      const cardRgb = isOled ? '10, 10, 12' : '24, 24, 27';
      root.style.setProperty('--glass-surface-bg', `rgba(${baseRgb}, ${alpha})`);
      root.style.setProperty('--glass-card-bg', `rgba(${cardRgb}, ${cardAlpha})`);
      root.style.setProperty('--glass-border', `rgba(255, 255, 255, ${0.08 + (effectiveTransparency / 100) * 0.08})`);
    } else {
      root.style.setProperty('--glass-surface-bg', `rgba(255, 255, 255, ${alpha})`);
      root.style.setProperty('--glass-card-bg', `rgba(255, 255, 255, ${cardAlpha})`);
      root.style.setProperty('--glass-border', `rgba(0, 0, 0, ${0.06 + (effectiveTransparency / 100) * 0.04})`);
    }

    const accentRgbMap: Record<string, string> = {
      purple: '139, 92, 246',
      aether: '99, 102, 241',
      cyan: '6, 182, 212',
      emerald: '16, 185, 129',
      amber: '245, 158, 11',
      red: '224, 49, 72',
      rose: '224, 49, 72',
      mix: '139, 92, 246',
      monochrome: '228, 228, 231',
      cyberpunk: '252, 238, 10',
    };
    const accentRgb = accentRgbMap[accent] || '139, 92, 246';
    root.style.setProperty('--accent-rgb', accentRgb);
    if (isCyberpunkActive) {
      root.style.setProperty('--accent-secondary-rgb', '0, 240, 255');
    }
    root.style.setProperty('--glass-accent-border', `rgba(${accentRgb}, ${0.12 + (effectiveTransparency / 100) * 0.15})`);

    // H. Direction Artistique / Style d'Interface (Syntropy Liquid Glass, Nothing OS, Cyberpunk HUD)
    const uiStyle = settings.uiStyle || 'syntropy';
    root.setAttribute('data-ui-style', uiStyle);
    body.setAttribute('data-ui-style', uiStyle);

    if (uiStyle === 'nothing') {
      root.classList.add('nothing-os-mode');
      body.classList.add('nothing-os-mode');
      root.style.setProperty('--nothing-red', '#D71920');
      root.style.setProperty('--nothing-red-rgb', '215, 25, 32');
    } else {
      root.classList.remove('nothing-os-mode');
      body.classList.remove('nothing-os-mode');
    }

    if (uiStyle === 'cyberpunk') {
      root.classList.add('cyberpunk-mode');
      body.classList.add('cyberpunk-mode');
      root.style.setProperty('--cyber-yellow', '#FCEE0A');
      root.style.setProperty('--cyber-yellow-rgb', '252, 238, 10');
      root.style.setProperty('--cyber-cyan', '#00F0FF');
      root.style.setProperty('--cyber-cyan-rgb', '0, 240, 255');
      root.style.setProperty('--cyber-bg', '#070a14');
      root.style.setProperty('--accent-rgb', '252, 238, 10');
    } else {
      root.classList.remove('cyberpunk-mode');
      body.classList.remove('cyberpunk-mode');
    }
  }, [
    effectiveTheme,
    settings.uiStyle,
    settings.accentColor,
    settings.darkBgStyle,
    settings.neonIntensity,
    settings.typography,
    settings.density,
    settings.surfaceTransparency,
    settings.reduceTransparency,
  ]);

  // Ref pour le debounce de la sauvegarde Firestore
  const firestoreTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (firestoreTimeoutRef.current) {
        clearTimeout(firestoreTimeoutRef.current);
      }
    };
  }, []);

  // 6. Sauvegarde des modifications
  const persistSettings = useCallback(
    (newSettings: AppSettings, debounceCloud: boolean = true) => {
      setSettings(newSettings);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
        localStorage.setItem('syntropy_ui_style', newSettings.uiStyle || 'syntropy');
        localStorage.setItem('second_brain_theme', newSettings.theme === 'auto' ? (systemIsDark ? 'dark' : 'light') : newSettings.theme);
        localStorage.setItem('syntropy_dark_bg_style', newSettings.darkBgStyle || 'zinc');
        localStorage.setItem('syntropy_neon_intensity', newSettings.neonIntensity || 'vibrant');
        if (newSettings.surfaceTransparency !== undefined) {
          localStorage.setItem('syntropy_surface_transparency', String(newSettings.surfaceTransparency));
        }
        if (newSettings.reduceTransparency !== undefined) {
          localStorage.setItem('syntropy_reduce_transparency', String(newSettings.reduceTransparency));
        }

        // Sauvegarde Cloud Firestore avec temporisation (debounce) pour éviter d'envoyer une requête à chaque frame du slider
        if (user && isFirebaseConfigured && db) {
          if (firestoreTimeoutRef.current) {
            clearTimeout(firestoreTimeoutRef.current);
          }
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
      // 1. Style UI : activation ou désactivation de Nothing OS vs Syntropy vs Cyberpunk
      if (key === 'uiStyle') {
        const isActivatingCyberpunk = value === 'cyberpunk';
        const isActivatingNothing = value === 'nothing';
        const isActivatingSyntropy = value === 'syntropy';

        if (isActivatingCyberpunk) {
          const prevAccent =
            settings.accentColor !== 'red' && settings.accentColor !== 'rose' && settings.accentColor !== 'cyberpunk'
              ? settings.accentColor
              : (settings.previousAccentColor || 'purple');

          persistSettings(
            {
              ...settings,
              uiStyle: 'cyberpunk',
              theme: 'dark',
              accentColor: 'cyberpunk',
              previousAccentColor: prevAccent,
            },
            debounceCloud
          );
          return;
        } else if (isActivatingNothing) {
          const prevAccent =
            settings.accentColor !== 'red' && settings.accentColor !== 'rose' && settings.accentColor !== 'cyberpunk'
              ? settings.accentColor
              : (settings.previousAccentColor || 'purple');

          persistSettings(
            {
              ...settings,
              uiStyle: 'nothing',
              accentColor: 'red',
              previousAccentColor: prevAccent,
            },
            debounceCloud
          );
          return;
        } else if (isActivatingSyntropy) {
          const restoredAccent = settings.previousAccentColor || 'purple';
          persistSettings(
            {
              ...settings,
              uiStyle: 'syntropy',
              accentColor: restoredAccent,
            },
            debounceCloud
          );
          return;
        }
      }

      // 2. Blocage strict de la couleur d'accentuation quand Cyberpunk ou Nothing OS est actif
      if (key === 'accentColor') {
        if (settings.uiStyle === 'cyberpunk' || settings.uiStyle === 'nothing') {
          return;
        }
      }

      // 3. Bascule vers thème clair : quitte Cyberpunk ou Nothing OS et restaure la couleur précédente
      if (key === 'theme' && value === 'light') {
        if (settings.uiStyle === 'cyberpunk' || settings.uiStyle === 'nothing') {
          const restoredAccent = settings.previousAccentColor || 'purple';
          persistSettings(
            {
              ...settings,
              theme: 'light',
              uiStyle: 'syntropy',
              accentColor: restoredAccent,
            },
            debounceCloud
          );
          return;
        }
      }

      persistSettings(
        {
          ...settings,
          [key]: value,
        },
        debounceCloud !== undefined ? debounceCloud : key === 'surfaceTransparency'
      );
    },
    [settings, persistSettings]
  );

  const updateMultipleSettings = useCallback(
    (partial: Partial<AppSettings>, debounceCloud?: boolean) => {
      let next = { ...settings, ...partial };

      if (partial.uiStyle === 'cyberpunk') {
        const prevAccent =
          settings.accentColor !== 'red' && settings.accentColor !== 'rose' && settings.accentColor !== 'cyberpunk'
            ? settings.accentColor
            : (settings.previousAccentColor || 'purple');
        next.uiStyle = 'cyberpunk';
        next.theme = 'dark';
        next.accentColor = 'cyberpunk';
        next.previousAccentColor = prevAccent;
      } else if (partial.uiStyle === 'nothing') {
        const prevAccent =
          settings.accentColor !== 'red' && settings.accentColor !== 'rose' && settings.accentColor !== 'cyberpunk'
            ? settings.accentColor
            : (settings.previousAccentColor || 'purple');
        next.uiStyle = 'nothing';
        next.accentColor = 'red';
        next.previousAccentColor = prevAccent;
      } else if (partial.uiStyle === 'syntropy') {
        next.uiStyle = 'syntropy';
        next.accentColor = settings.previousAccentColor || 'purple';
      }

      persistSettings(
        next,
        debounceCloud !== undefined ? debounceCloud : partial.surfaceTransparency !== undefined
      );
    },
    [settings, persistSettings]
  );

  const resetSettings = useCallback(() => {
    persistSettings(DEFAULT_SETTINGS);
  }, [persistSettings]);

  const toggleTheme = useCallback(() => {
    const cycle: ThemeSetting[] = ['dark', 'light'];
    const currentIndex = cycle.indexOf(effectiveTheme as ThemeSetting);
    const nextTheme = cycle[(currentIndex + 1) % cycle.length] || 'dark';
    updateSetting('theme', nextTheme);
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
    throw new Error('useSettings doit être utilisé à l\'intérieur d\'un SettingsProvider');
  }
  return context;
};
