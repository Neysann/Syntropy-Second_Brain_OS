'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, X, Palette, ArrowRight, CheckCircle2, Smartphone, Layers } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CURRENT_VERSION } from '@/lib/core/version';

export { CURRENT_VERSION };

export const IS_MAJOR_RELEASE = false;
export const LAST_MAJOR_VERSION = '3.1.0';

interface WhatsNewModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ forceOpen = false, onClose }) => {
  const { user } = useAuth();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleCustomOpen = () => setIsOpen(true);
    window.addEventListener('open-whats-new', handleCustomOpen);
    return () => window.removeEventListener('open-whats-new', handleCustomOpen);
  }, []);

  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
      return;
    }
    if (!IS_MAJOR_RELEASE) return;
    const lastSeenMajor = localStorage.getItem('syntropy_last_seen_major_version');
    if (lastSeenMajor !== LAST_MAJOR_VERSION) {
      const timer = setTimeout(() => setIsOpen(true), 500);
      return () => clearTimeout(timer);
    }
  }, [user, forceOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    localStorage.setItem('syntropy_last_seen_major_version', LAST_MAJOR_VERSION);
    localStorage.setItem('syntropy_last_seen_version', CURRENT_VERSION);
    setIsOpen(false);
    onClose?.();
  };

  const handleGoToSettings = () => {
    handleClose();
    router.push('/settings?tab=appearance');
  };

  const highlights = [
    {
      icon: Layers,
      title: 'Nouvelle interface Professional',
      desc: 'Refonte complète sur l’ensemble des pages et widgets : typographies Poppins et IBM Plex Mono, surfaces nettes, coins 4px/8px et meilleure lisibilité.',
    },
    {
      icon: Palette,
      title: 'Couleur d’accent personnalisable',
      desc: 'Mode sombre par défaut (+ mode clair) et 6 accents au choix dont Indigo #726EFF par défaut, réglables en direct dans Paramètres → Apparence.',
    },
    {
      icon: Smartphone,
      title: 'Navigation mobile complète',
      desc: 'Nouvelle barre basse à 5 onglets avec tiroir « Plus » donnant accès direct à Habitudes, Budget, Lectures, E.V.R.I.S. et Paramètres.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[var(--border-default)] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="label-caps flex items-center gap-1.5 text-[var(--accent-text)]">
              <Sparkles className="w-3.5 h-3.5" />
              Mise à jour majeure · v{CURRENT_VERSION}
            </span>
            <h2 className="text-xl font-bold tracking-tight">Quoi de neuf sur Syntropy ?</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Une interface plus nette, rapide et cohérente sur Web et Desktop.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fermer"
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-canvas)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>Syntropy OS v{CURRENT_VERSION}</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleGoToSettings}
              className="flex-1 sm:flex-none h-9 px-3.5 rounded-[var(--radius-md)] text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Apparence</span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 sm:flex-none h-9 px-4 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Découvrir</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatsNewModal;
