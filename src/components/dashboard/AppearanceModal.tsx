'use client';

import React, { useEffect } from 'react';
import { X, Palette, Check } from 'lucide-react';
import {
  DashboardAppearance,
  DashboardCardCorners,
  DashboardCardSpacing,
  DashboardCardStyle,
  DEFAULT_DASHBOARD_APPEARANCE,
} from '@/types/dashboard';
import { DashButton, DashIconButton, SegmentedControl } from './controls';
import { useAnimatedPresence } from '@/lib/core/usePresence';

interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  appearance: DashboardAppearance;
  onChange: (next: DashboardAppearance) => void;
}

const CARD_STYLE_OPTIONS: { value: DashboardCardStyle; label: string }[] = [
  { value: 'solid', label: 'Solide' },
  { value: 'glass', label: 'Verre' },
  { value: 'outline', label: 'Contour' },
  { value: 'plain', label: 'Épuré' },
];

const CORNERS_OPTIONS: { value: DashboardCardCorners; label: string }[] = [
  { value: 'square', label: 'Carré' },
  { value: 'slight', label: 'Léger' },
  { value: 'round', label: 'Arrondi' },
  { value: 'pill', label: 'Doux' },
];

const SPACING_OPTIONS: { value: DashboardCardSpacing; label: string }[] = [
  { value: 'tight', label: 'Serré' },
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'Aéré' },
];

export const AppearanceModal: React.FC<AppearanceModalProps> = ({
  isOpen,
  onClose,
  appearance,
  onChange,
}) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 160);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const update = <K extends keyof DashboardAppearance>(key: K, value: DashboardAppearance[K]) => {
    onChange({ ...appearance, [key]: value });
  };

  const previewRadius =
    appearance.cardCorners === 'square'
      ? 'rounded-[6px]'
      : appearance.cardCorners === 'slight'
      ? 'rounded-[12px]'
      : appearance.cardCorners === 'pill'
      ? 'rounded-[26px]'
      : 'rounded-[18px]';

  const previewGap =
    appearance.cardSpacing === 'tight'
      ? 'gap-1.5'
      : appearance.cardSpacing === 'wide'
      ? 'gap-4'
      : 'gap-2.5';

  const previewSurface =
    appearance.cardStyle === 'glass'
      ? 'bg-[var(--bg-surface)]/72 backdrop-blur-md border border-[var(--border-default)]/80'
      : appearance.cardStyle === 'outline'
      ? 'bg-transparent border border-[var(--border-strong)]'
      : appearance.cardStyle === 'plain'
      ? 'bg-transparent border border-transparent'
      : 'bg-[var(--bg-surface)] border border-[var(--border-default)]';

  return (
    <div
      className={`fixed inset-0 z-[85] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 ${
        isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Apparence du tableau de bord"
        className={`w-full max-w-lg rounded-[24px] bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-hidden flex flex-col ${
          isClosing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                Apparence des cartes
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Appliqué en direct • synchronisé sur tous vos appareils
              </p>
            </div>
          </div>
          <DashIconButton bordered onClick={onClose} aria-label="Fermer">
            <X className="w-4 h-4" />
          </DashIconButton>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Aperçu en direct façon EmberDeck */}
          <div
            className={`p-3.5 rounded-[18px] bg-[var(--bg-canvas)] border border-[var(--border-default)] grid grid-cols-3 ${previewGap}`}
            style={{
              backgroundImage:
                'radial-gradient(ellipse 75% 65% at 20% 25%, var(--accent-soft), transparent 70%)',
            }}
          >
            <div className={`col-span-2 h-16 px-3.5 flex flex-col justify-center ${previewRadius} ${previewSurface}`}>
              <span className="text-[10px] font-mono text-[var(--accent-text)] font-semibold">14:47</span>
              <span className="text-xs font-bold text-[var(--text-primary)]">Aperçu des cartes</span>
            </div>
            <div className={`h-16 px-3 flex flex-col justify-center items-center ${previewRadius} ${previewSurface}`}>
              <span className="text-sm font-bold font-mono text-[var(--text-primary)]">18°</span>
              <span className="text-[9px] text-[var(--text-muted)]">Paris</span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="label-caps block">Style de carte</span>
            <SegmentedControl
              fullWidth
              size="md"
              options={CARD_STYLE_OPTIONS}
              value={appearance.cardStyle}
              onChange={(v) => update('cardStyle', v)}
            />
            <p className="text-[11px] text-[var(--text-muted)]">
              Chaque widget peut aussi avoir son propre style dans ses réglages.
            </p>
          </div>

          <div className="space-y-2">
            <span className="label-caps block">Arrondi des coins</span>
            <SegmentedControl
              fullWidth
              size="md"
              options={CORNERS_OPTIONS}
              value={appearance.cardCorners}
              onChange={(v) => update('cardCorners', v)}
            />
          </div>

          <div className="space-y-2">
            <span className="label-caps block">Espacement de la grille</span>
            <SegmentedControl
              fullWidth
              size="md"
              options={SPACING_OPTIONS}
              value={appearance.cardSpacing}
              onChange={(v) => update('cardSpacing', v)}
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-canvas)]/60 flex items-center justify-between gap-2">
          <DashButton
            variant="ghost"
            onClick={() => onChange(DEFAULT_DASHBOARD_APPEARANCE)}
          >
            Par défaut
          </DashButton>
          <DashButton variant="primary" size="md" onClick={onClose}>
            <Check className="w-3.5 h-3.5" />
            <span>Terminer</span>
          </DashButton>
        </div>
      </div>
    </div>
  );
};

export default AppearanceModal;
