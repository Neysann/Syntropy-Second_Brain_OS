'use client';

import React, { useState } from 'react';
import { RefreshCw, Smile, Copy, Check } from 'lucide-react';
import { WidgetSize } from '@/types/dashboard';
import { DashButton, DashIconButton } from '../controls';

const MEMES = [
  {
    title: 'Quand ton code compile du premier coup',
    emoji: '🧙‍♂️',
    quote: 'Je ne sais pas pourquoi ça marche, ne touchez à rien.',
    tag: 'Dev',
  },
  {
    title: 'Vendredi 17h : push en prod',
    emoji: '🚀',
    quote: 'Le week-end sera calme… ou sur les chapeaux de roues.',
    tag: 'Prod',
  },
  {
    title: 'Organiser sa vie avec Syntropy',
    emoji: '🧠',
    quote: 'Le chaos se transforme en clarté absolue.',
    tag: 'Focus',
  },
  {
    title: 'Fixer un bug à 2h du matin',
    emoji: '☕',
    quote: "J'ai supprimé une ligne et le serveur répond en suédois.",
    tag: 'Nocturne',
  },
  {
    title: 'Réunion qui aurait pu être un e-mail',
    emoji: '😴',
    quote: 'Réunis pour fixer la date de la prochaine réunion.',
    tag: 'Bureau',
  },
  {
    title: "Quand l'IA comprend du premier coup",
    emoji: '🤝',
    quote: 'Télépathie ou excellente précision ?',
    tag: 'IA',
  },
];

interface MemeWidgetProps {
  size?: WidgetSize;
}

export const MemeWidget: React.FC<MemeWidgetProps> = ({ size = 'small' }) => {
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const current = MEMES[index];
  const nextMeme = () => setIndex((prev) => (prev + 1) % MEMES.length);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(`${current.emoji} ${current.title} — ${current.quote}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (size === 'small') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Smile className="w-3.5 h-3.5 text-[var(--tone-coral-text)]" />
            <span>Humour</span>
          </span>
          <DashIconButton size="xs" onClick={nextMeme} aria-label="Suivant">
            <RefreshCw className="w-3 h-3" />
          </DashIconButton>
        </div>

        <div key={index} className="my-auto text-center space-y-1.5 anim-fade-up">
          <span className="text-3xl block select-none">{current.emoji}</span>
          <p className="text-xs font-bold text-[var(--text-primary)] line-clamp-2 leading-snug">
            {current.title}
          </p>
        </div>

        <span className="font-mono text-[10px] text-[var(--text-muted)] text-center">
          {index + 1} / {MEMES.length}
        </span>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Smile className="w-4 h-4 text-[var(--tone-coral-text)]" />
            <span>Coin détente</span>
          </span>
          <div className="flex items-center gap-1.5">
            <DashIconButton bordered size="xs" onClick={handleCopy} aria-label="Copier">
              {copied ? <Check className="w-3 h-3 text-[var(--color-status-success)]" /> : <Copy className="w-3 h-3" />}
            </DashIconButton>
            <DashButton variant="primary" size="xs" onClick={nextMeme}>
              <RefreshCw className="w-3 h-3" />
              <span>Autre</span>
            </DashButton>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 my-auto">
          {[0, 1, 2].map((offset) => {
            const m = MEMES[(index + offset) % MEMES.length];
            return (
              <div
                key={m.title}
                className="p-3.5 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex flex-col justify-between text-center gap-2"
              >
                <span className="text-3xl">{m.emoji}</span>
                <div>
                  <span className="font-mono text-[9px] uppercase text-[var(--tone-coral-text)] font-semibold">
                    {m.tag}
                  </span>
                  <h4 className="text-xs font-bold text-[var(--text-primary)] line-clamp-2 mt-0.5">
                    {m.title}
                  </h4>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{m.quote}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Smile className="w-3.5 h-3.5 text-[var(--tone-coral-text)]" />
          <span>Coin détente</span>
        </span>
        <div className="flex items-center gap-1">
          <DashIconButton size="xs" onClick={handleCopy} aria-label="Copier">
            {copied ? <Check className="w-3 h-3 text-[var(--color-status-success)]" /> : <Copy className="w-3 h-3" />}
          </DashIconButton>
          <DashIconButton size="xs" onClick={nextMeme} aria-label="Autre">
            <RefreshCw className="w-3 h-3" />
          </DashIconButton>
        </div>
      </div>

      <div key={index} className="flex items-center gap-4 my-auto anim-fade-up">
        <div className="w-14 h-14 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-default)] flex items-center justify-center text-3xl shrink-0">
          {current.emoji}
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-[var(--text-primary)] line-clamp-1">{current.title}</h4>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">{current.quote}</p>
        </div>
      </div>

      <span className="font-mono text-[10px] text-[var(--text-muted)]">
        {current.tag} • {index + 1}/{MEMES.length}
      </span>
    </div>
  );
};

export default MemeWidget;
