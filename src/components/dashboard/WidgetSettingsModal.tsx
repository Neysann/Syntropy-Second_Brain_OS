'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Settings,
  MapPin,
  Plus,
  Trash2,
  Sliders,
  Check,
} from 'lucide-react';
import {
  DashboardCardStyle,
  DashboardWidgetConfig,
  WIDGET_CATALOG,
  WidgetSize,
} from '@/types/dashboard';
import { CitySearchModal } from './CitySearchModal';
import { CityResult } from '@/lib/integrations/geocoding';
import { DashButton, DashIconButton, SegmentedControl, ToggleSwitch } from './controls';
import { useAnimatedPresence } from '@/lib/core/usePresence';

interface WidgetSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config?: DashboardWidgetConfig | null;
  widgetConfig?: DashboardWidgetConfig | null;
  onSaveSettings: (
    widgetId: string,
    settings: Record<string, any>,
    meta?: { size?: WidgetSize; cardStyle?: DashboardCardStyle | 'inherit' }
  ) => void;
}

const SIZE_OPTIONS: { value: WidgetSize; label: string }[] = [
  { value: 'small', label: '1×1' },
  { value: 'medium', label: '2×1' },
  { value: 'large', label: '2×2' },
  { value: 'full', label: '4×1' },
];

const CARD_STYLE_OPTIONS: { value: DashboardCardStyle | 'inherit'; label: string }[] = [
  { value: 'inherit', label: 'Global' },
  { value: 'solid', label: 'Solide' },
  { value: 'glass', label: 'Verre' },
  { value: 'outline', label: 'Contour' },
  { value: 'plain', label: 'Épuré' },
];

export const WidgetSettingsModal: React.FC<WidgetSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  widgetConfig,
  onSaveSettings,
}) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 160);
  const lastConfigRef = React.useRef<DashboardWidgetConfig | null>(null);
  const incomingConfig = config || widgetConfig;
  if (incomingConfig) lastConfigRef.current = incomingConfig;
  const activeConfig = incomingConfig || lastConfigRef.current;
  const [settings, setSettings] = useState<Record<string, any>>(() => activeConfig?.settings || {});
  const [selectedSize, setSelectedSize] = useState<WidgetSize>(() => activeConfig?.size || 'small');
  const [selectedCardStyle, setSelectedCardStyle] = useState<DashboardCardStyle | 'inherit'>(
    () => activeConfig?.cardStyle || 'inherit'
  );
  const [isCitySearchOpen, setIsCitySearchOpen] = useState(false);
  const [citySearchTarget, setCitySearchTarget] = useState<'weather' | 'clock_primary' | 'clock_secondary'>('weather');
  const [secondaryEditIndex, setSecondaryEditIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeConfig) {
      setSettings(activeConfig.settings || {});
      setSelectedSize(activeConfig.size);
      setSelectedCardStyle(activeConfig.cardStyle || 'inherit');
    }
  }, [activeConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCitySearchOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isCitySearchOpen, onClose]);

  const updateField = (key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    if (activeConfig) {
      onSaveSettings(activeConfig.id, settings, {
        size: selectedSize,
        cardStyle: selectedCardStyle,
      });
    }
    onClose();
  };

  const handleCitySelected = (city: CityResult) => {
    if (citySearchTarget === 'weather') {
      setSettings((prev) => ({
        ...prev,
        city: `${city.name}, ${city.country}`,
        latitude: city.latitude,
        longitude: city.longitude,
        timezone: city.timezone,
        flag: city.flag,
      }));
    } else if (citySearchTarget === 'clock_primary') {
      setSettings((prev) => ({
        ...prev,
        primaryCityName: city.name,
        primaryTimezone: city.timezone,
        primaryFlag: city.flag,
      }));
    } else if (citySearchTarget === 'clock_secondary') {
      const currentList = settings.secondaryCities || [
        { name: 'Tokyo', country: 'Japon', timezone: 'Asia/Tokyo', flag: '🇯🇵' },
        { name: 'New York', country: 'États-Unis', timezone: 'America/New_York', flag: '🇺🇸' },
        { name: 'San Francisco', country: 'États-Unis', timezone: 'America/Los_Angeles', flag: '🇺🇸' },
      ];
      const updated = [...currentList];
      const newCity = {
        name: city.name,
        country: city.country,
        timezone: city.timezone,
        flag: city.flag,
      };
      if (secondaryEditIndex !== null && secondaryEditIndex >= 0 && secondaryEditIndex < updated.length) {
        updated[secondaryEditIndex] = newCity;
      } else {
        updated.push(newCity);
      }
      setSettings((prev) => ({ ...prev, secondaryCities: updated }));
    }
  };

  const renderWeatherSettings = () => {
    const currentCity = settings.city || 'Paris, France';
    const tempUnit = settings.temperatureUnit || 'celsius';
    const windUnit = settings.windSpeedUnit || 'kmh';
    // Clés alignées avec WeatherWidget.tsx (avec rétrocompatibilité showDetails/showHourly)
    const showWind = settings.showWind ?? settings.showDetails ?? true;
    const showHumidity = settings.showHumidity ?? settings.showDetails ?? true;
    const showHourlyForecast = settings.showHourlyForecast ?? settings.showHourly ?? true;

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Ville sélectionnée</span>
          <div className="flex items-center justify-between gap-3 p-3 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xl shrink-0">{settings.flag || '🇫🇷'}</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">{currentCity}</p>
                <p className="text-[10px] text-[var(--text-muted)] font-mono truncate">
                  {settings.timezone || 'Europe/Paris'}
                </p>
              </div>
            </div>
            <DashButton
              variant="primary"
              onClick={() => {
                setCitySearchTarget('weather');
                setIsCitySearchOpen(true);
              }}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Changer</span>
            </DashButton>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="label-caps block">Température</span>
            <SegmentedControl
              fullWidth
              size="md"
              options={[
                { value: 'celsius', label: '°C' },
                { value: 'fahrenheit', label: '°F' },
              ]}
              value={tempUnit}
              onChange={(v) => updateField('temperatureUnit', v)}
            />
          </div>
          <div className="space-y-1.5">
            <span className="label-caps block">Vent</span>
            <SegmentedControl
              fullWidth
              size="md"
              options={[
                { value: 'kmh', label: 'km/h' },
                { value: 'mph', label: 'mph' },
              ]}
              value={windUnit}
              onChange={(v) => updateField('windSpeedUnit', v)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <span className="label-caps block">Affichage</span>
          <ToggleSwitch
            label="Prévisions heure par heure"
            description="Bande des 5 prochaines heures (format moyen/grand)"
            checked={showHourlyForecast}
            onChange={(v) => {
              updateField('showHourlyForecast', v);
              updateField('showHourly', v);
            }}
          />
          <ToggleSwitch
            label="Vitesse du vent"
            checked={showWind}
            onChange={(v) => updateField('showWind', v)}
          />
          <ToggleSwitch
            label="Humidité"
            checked={showHumidity}
            onChange={(v) => updateField('showHumidity', v)}
          />
        </div>
      </div>
    );
  };

  const renderClockSettings = () => {
    const mode = settings.mode || 'digital';
    const showSeconds = settings.showSeconds ?? false;
    const timeFormat = settings.timeFormat || '24h';
    const showWeek = settings.showWeekNumber ?? true;
    const secondaryCities = settings.secondaryCities || [
      { name: 'Tokyo', country: 'Japon', timezone: 'Asia/Tokyo', flag: '🇯🇵' },
      { name: 'New York', country: 'États-Unis', timezone: 'America/New_York', flag: '🇺🇸' },
      { name: 'San Francisco', country: 'États-Unis', timezone: 'America/Los_Angeles', flag: '🇺🇸' },
    ];

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Style du cadran</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 'digital', label: 'Numérique' },
              { value: 'analog', label: 'Analogique' },
              { value: 'dual', label: 'Double fuseau' },
            ]}
            value={mode}
            onChange={(v) => updateField('mode', v)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="label-caps block">Fuseau principal</span>
          <div className="flex items-center justify-between gap-2 p-3 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg shrink-0">{settings.primaryFlag || '🏠'}</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {settings.primaryCityName || 'Heure locale'}
                </p>
                <p className="text-[10px] text-[var(--text-muted)] font-mono truncate">
                  {settings.primaryTimezone || 'Europe/Paris'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {settings.primaryCityName && (
                <DashButton
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    updateField('primaryCityName', undefined);
                    updateField('primaryTimezone', undefined);
                    updateField('primaryFlag', undefined);
                  }}
                >
                  Défaut
                </DashButton>
              )}
              <DashButton
                variant="primary"
                onClick={() => {
                  setCitySearchTarget('clock_primary');
                  setIsCitySearchOpen(true);
                }}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Changer</span>
              </DashButton>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="label-caps">Villes secondaires</span>
            {secondaryCities.length < 5 && (
              <DashButton
                variant="ghost"
                size="xs"
                onClick={() => {
                  setSecondaryEditIndex(null);
                  setCitySearchTarget('clock_secondary');
                  setIsCitySearchOpen(true);
                }}
              >
                <Plus className="w-3 h-3" />
                <span>Ajouter</span>
              </DashButton>
            )}
          </div>
          <div className="space-y-1.5">
            {secondaryCities.map((city: any, idx: number) => (
              <div
                key={`${city.name}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span>{city.flag || '🌐'}</span>
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{city.name}</span>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono truncate hidden sm:inline">
                    {city.timezone}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <DashIconButton
                    size="xs"
                    onClick={() => {
                      setSecondaryEditIndex(idx);
                      setCitySearchTarget('clock_secondary');
                      setIsCitySearchOpen(true);
                    }}
                    title="Modifier cette ville"
                  >
                    <Sliders className="w-3 h-3" />
                  </DashIconButton>
                  {secondaryCities.length > 1 && (
                    <DashIconButton
                      size="xs"
                      tone="danger"
                      onClick={() => {
                        updateField(
                          'secondaryCities',
                          secondaryCities.filter((_: any, i: number) => i !== idx)
                        );
                      }}
                      title="Retirer cette ville"
                    >
                      <Trash2 className="w-3 h-3" />
                    </DashIconButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="label-caps block">Format</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: '24h', label: '24 heures' },
              { value: '12h', label: '12h (AM/PM)' },
            ]}
            value={timeFormat}
            onChange={(v) => updateField('timeFormat', v)}
          />
          <ToggleSwitch
            label="Afficher les secondes"
            checked={showSeconds}
            onChange={(v) => updateField('showSeconds', v)}
          />
          <ToggleSwitch
            label="Afficher le numéro de semaine"
            checked={showWeek}
            onChange={(v) => updateField('showWeekNumber', v)}
          />
        </div>
      </div>
    );
  };

  const renderFocusTimerSettings = () => {
    const focusDuration = settings.focusDuration || 25;
    const breakDuration = settings.breakDuration || 5;
    // Clé alignée avec FocusTimerWidget.tsx (`soundAlert`)
    const soundAlert = settings.soundAlert ?? settings.soundEnabled ?? true;

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Durée de concentration</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 15, label: '15 min' },
              { value: 25, label: '25 min' },
              { value: 45, label: '45 min' },
              { value: 60, label: '60 min' },
            ]}
            value={focusDuration}
            onChange={(v) => updateField('focusDuration', v)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="label-caps block">Durée de la pause</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 5, label: '5 min' },
              { value: 10, label: '10 min' },
              { value: 15, label: '15 min' },
            ]}
            value={breakDuration}
            onChange={(v) => updateField('breakDuration', v)}
          />
        </div>

        <ToggleSwitch
          label="Signal sonore de fin de cycle"
          description="Joue un bip discret à la fin du focus ou de la pause"
          checked={soundAlert}
          onChange={(v) => {
            updateField('soundAlert', v);
            updateField('soundEnabled', v);
          }}
        />
      </div>
    );
  };

  const renderQuickNotesSettings = () => {
    const cardColor = settings.cardColor || settings.themeColor || 'accent';
    const fontSize = settings.fontSize || 'medium';
    const defaultTag = settings.defaultTag || 'mémo';

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Teinte des mémos</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 'accent', label: 'Accent' },
              { value: 'neutral', label: 'Neutre' },
              { value: 'amber', label: 'Ambre' },
              { value: 'emerald', label: 'Vert' },
              { value: 'rose', label: 'Rose' },
            ]}
            value={cardColor === 'purple' ? 'accent' : cardColor === 'dark' ? 'neutral' : cardColor}
            onChange={(v) => {
              updateField('cardColor', v);
              updateField('themeColor', v);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <span className="label-caps block">Taille du texte</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 'small', label: 'Petite' },
              { value: 'medium', label: 'Normale' },
              { value: 'large', label: 'Grande' },
            ]}
            value={fontSize}
            onChange={(v) => updateField('fontSize', v)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="label-caps block" htmlFor="quicknotes-default-tag">
            Tag par défaut
          </label>
          <input
            id="quicknotes-default-tag"
            type="text"
            value={defaultTag}
            onChange={(e) => updateField('defaultTag', e.target.value.replace(/^#/, ''))}
            placeholder="mémo"
            className="w-full h-10 px-3.5 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] focus:border-[var(--accent-border)] focus:outline-none text-xs text-[var(--text-primary)]"
          />
        </div>
      </div>
    );
  };

  const renderTodoListSettings = () => {
    const filter = settings.filter || 'all';
    const hideCompleted = settings.hideCompleted === true;
    const maxItems = settings.maxItems || 5;

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Filtre des tâches</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 'all', label: 'Toutes' },
              { value: 'high', label: 'Haute+' },
              { value: 'urgent', label: 'Urgentes' },
            ]}
            value={filter}
            onChange={(v) => updateField('filter', v)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="label-caps block">Nombre maximal affiché</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 3, label: '3' },
              { value: 5, label: '5' },
              { value: 8, label: '8' },
              { value: 12, label: '12' },
            ]}
            value={maxItems}
            onChange={(v) => updateField('maxItems', v)}
          />
        </div>

        <ToggleSwitch
          label="Masquer les tâches terminées"
          checked={hideCompleted}
          onChange={(v) => updateField('hideCompleted', v)}
        />
      </div>
    );
  };

  const renderAudioPlayerSettings = () => {
    const defaultService = settings.defaultService || 'zen';
    const defaultZenSound = settings.defaultZenSound || 'alpha';

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="label-caps block">Source par défaut</span>
          <SegmentedControl
            fullWidth
            size="md"
            options={[
              { value: 'zen', label: 'Zen' },
              { value: 'spotify', label: 'Spotify' },
              { value: 'youtube', label: 'YouTube' },
              { value: 'deezer', label: 'Deezer' },
            ]}
            value={defaultService}
            onChange={(v) => updateField('defaultService', v)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="label-caps block">Ambiance Zen favorite</span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'alpha', name: 'Ondes Alpha' },
              { id: 'rain', name: 'Pluie douce' },
              { id: 'waves', name: 'Vagues océan' },
              { id: 'cafe', name: 'Café cosy' },
              { id: 'fire', name: 'Feu crépitant' },
              { id: 'birds', name: 'Forêt & oiseaux' },
            ].map((sound) => {
              const active = defaultZenSound === sound.id;
              return (
                <button
                  key={sound.id}
                  type="button"
                  onClick={() => updateField('defaultZenSound', sound.id)}
                  className={`h-9 px-3 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {sound.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  if (!shouldRender || !activeConfig) return null;

  const catalogMeta = WIDGET_CATALOG.find((w) => w.id === activeConfig.widgetId);
  const hasSpecificSettings = [
    'weather',
    'clock',
    'focus_timer',
    'quick_notes',
    'tasks',
    'audio_player',
  ].includes(activeConfig.widgetId);

  return (
    <>
      <div
        className={`fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-[2px] ${
          isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
        }`}
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Réglages ${catalogMeta?.name || 'du widget'}`}
          className={`relative w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[24px] overflow-hidden flex flex-col max-h-[90vh] ${
            isClosing ? 'anim-modal-out' : 'anim-modal-in'
          }`}
          style={{ boxShadow: 'var(--shadow-modal)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-default)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)] shrink-0">
                <Settings className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                  {catalogMeta?.name || 'Widget'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Taille, style de carte et préférences
                </p>
              </div>
            </div>
            <DashIconButton bordered onClick={onClose} aria-label="Fermer">
              <X className="w-4 h-4" />
            </DashIconButton>
          </div>

          {/* Contenu */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Section commune EmberDeck pour TOUS les widgets */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <span className="label-caps block">Taille</span>
                <SegmentedControl
                  fullWidth
                  size="md"
                  options={SIZE_OPTIONS}
                  value={selectedSize}
                  onChange={setSelectedSize}
                />
              </div>

              <div className="space-y-1.5">
                <span className="label-caps block">Style de cette carte</span>
                <SegmentedControl
                  fullWidth
                  size="sm"
                  options={CARD_STYLE_OPTIONS}
                  value={selectedCardStyle}
                  onChange={setSelectedCardStyle}
                />
              </div>
            </div>

            {hasSpecificSettings && (
              <div className="pt-4 border-t border-[var(--border-default)]">
                {activeConfig.widgetId === 'weather' && renderWeatherSettings()}
                {activeConfig.widgetId === 'clock' && renderClockSettings()}
                {activeConfig.widgetId === 'focus_timer' && renderFocusTimerSettings()}
                {activeConfig.widgetId === 'quick_notes' && renderQuickNotesSettings()}
                {activeConfig.widgetId === 'tasks' && renderTodoListSettings()}
                {activeConfig.widgetId === 'audio_player' && renderAudioPlayerSettings()}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-canvas)]/60">
            <DashButton variant="ghost" size="md" onClick={onClose}>
              Annuler
            </DashButton>
            <DashButton variant="primary" size="md" onClick={handleSave}>
              <Check className="w-3.5 h-3.5" />
              <span>Enregistrer</span>
            </DashButton>
          </div>
        </div>
      </div>

      <CitySearchModal
        isOpen={isCitySearchOpen}
        onClose={() => setIsCitySearchOpen(false)}
        onSelectCity={handleCitySelected}
        title={
          citySearchTarget === 'weather'
            ? 'Choisir la ville météo'
            : citySearchTarget === 'clock_primary'
            ? 'Choisir le fuseau principal'
            : 'Ajouter / modifier une ville mondiale'
        }
        currentCityName={
          citySearchTarget === 'weather'
            ? settings.city
            : citySearchTarget === 'clock_primary'
            ? settings.primaryCityName
            : undefined
        }
      />
    </>
  );
};

export default WidgetSettingsModal;
