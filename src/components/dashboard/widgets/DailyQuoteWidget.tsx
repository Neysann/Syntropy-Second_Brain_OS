'use client';

import React, { useState } from 'react';
import { Quote, RefreshCw, Copy, Check, BookmarkPlus } from 'lucide-react';
import { WidgetSize } from '@/types/dashboard';
import { useData } from '@/context/DataContext';

const QUOTES = [
  {
    text: 'Un petit progrès chaque jour mène à de grands résultats.',
    author: 'James Clear',
    tag: 'Habitudes',
    question: "Quelle micro-action peux-tu accomplir aujourd'hui sans effort ?",
  },
  {
    text: 'La simplicité est la sophistication suprême.',
    author: 'Léonard de Vinci',
    tag: 'Clarté',
    question: "Que peux-tu retirer de ta liste pour garder l'essentiel ?",
  },
  {
    text: "L'esprit n'est pas un vase à remplir, mais un feu à allumer.",
    author: 'Plutarque',
    tag: 'Curiosité',
    question: "Quel sujet mériterait 20 minutes d'exploration aujourd'hui ?",
  },
  {
    text: 'Ce que nous faisons aujourd’hui façonne ce que nous serons demain.',
    author: 'Marc Aurèle',
    tag: 'Stoïcisme',
    question: 'Tes choix des 2 dernières heures reflètent-ils tes priorités ?',
  },
  {
    text: "Le chaos enfante l'ordre quand la vision est claire.",
    author: 'Syntropy',
    tag: 'Organisation',
    question: 'Où peux-tu ramener de la simplicité dans tes projets ?',
  },
];

interface DailyQuoteWidgetProps {
  size?: WidgetSize;
  isEditing?: boolean;
}

export const DailyQuoteWidget: React.FC<DailyQuoteWidgetProps> = ({ size = 'medium', isEditing }) => {
  const { addNote } = useData();
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const current = QUOTES[quoteIndex];

  const nextQuote = () => {
    setQuoteIndex((prev) => (prev + 1) % QUOTES.length);
    setCopied(false);
    setSaved(false);
  };

  const handleCopy = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(`"${current.text}" — ${current.author}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSaveToNotes = async () => {
    await addNote({
      title: `[Citation] ${current.author}`,
      content: `> "${current.text}"\n\n— **${current.author}**\n\nThème : *${current.tag}*\nQuestion de réflexion : *${current.question}*`,
      category: 'resource',
      tags: ['Citation', 'Inspiration'],
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const Backdrop = () => (
    <>
      <div
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 100%, var(--tone-amber-soft), transparent 70%)',
        }}
      />
      <svg
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-16 opacity-[0.12] text-[var(--tone-amber)] fill-current"
      >
        <path d="M0,100 L0,68 C75,38 140,78 215,46 C285,20 345,62 400,42 L400,100 Z" />
      </svg>
    </>
  );

  if (size === 'small') {
    return (
      <div className="relative flex flex-col h-full justify-between p-4 select-none overflow-hidden">
        <Backdrop />
        <div className="relative flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Quote className="w-3.5 h-3.5 text-[var(--tone-amber-text)]" />
            <span>Citation</span>
          </span>
          <button
            type="button"
            onClick={nextQuote}
            aria-label="Autre citation"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>

        <p key={quoteIndex} className="relative my-auto text-xs font-medium text-[var(--text-primary)] leading-relaxed line-clamp-4 anim-fade-up">
          « {current.text} »
        </p>

        <div className="relative flex items-center justify-between">
          <span className="text-[10px] font-mono text-[var(--tone-amber-text)] font-medium truncate">
            {current.author}
          </span>
          <span className="text-[9px] font-mono text-[var(--text-muted)]">
            {quoteIndex + 1}/{QUOTES.length}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col h-full justify-between p-4 sm:p-5 select-none overflow-hidden gap-2">
      <Backdrop />

      <div className="relative flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          <Quote className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Citation du jour</span>
          <span className="text-[10px] font-mono text-[var(--text-muted)] hidden sm:inline">• {current.tag}</span>
        </span>
        <div className="flex items-center gap-1">
          {!isEditing && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copier la citation"
                className="w-7 h-7 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleSaveToNotes}
                aria-label="Enregistrer dans les notes"
                className="w-7 h-7 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors cursor-pointer"
              >
                {saved ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={nextQuote}
                aria-label="Citation suivante"
                className="w-7 h-7 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      <div key={quoteIndex} className="relative my-auto max-w-2xl mx-auto text-center px-2 anim-fade-up">
        <p className={`${size === 'large' || size === 'full' ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'} font-medium text-[var(--text-primary)] leading-relaxed`}>
          « {current.text} »
        </p>
        <p className="text-xs font-mono text-[var(--tone-amber-text)] font-medium mt-2">— {current.author}</p>
        {(size === 'large' || size === 'full') && (
          <p className="text-xs text-[var(--text-secondary)] mt-4 pt-3 border-t border-[var(--border-default)]">
            {current.question}
          </p>
        )}
      </div>

      <div className="relative flex items-center justify-center gap-1.5">
        {QUOTES.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setQuoteIndex(i)}
            aria-label={`Citation ${i + 1}`}
            className={`h-1 rounded-full transition-all cursor-pointer ${
              i === quoteIndex ? 'w-5 bg-[var(--tone-amber)]' : 'w-1.5 bg-[var(--border-strong)]'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default DailyQuoteWidget;
