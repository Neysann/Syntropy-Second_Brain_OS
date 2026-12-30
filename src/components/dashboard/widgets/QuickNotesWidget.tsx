'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { FileText, Plus, ExternalLink, Trash2, Search } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { QuickNotesWidgetSettings, WidgetSize } from '@/types/dashboard';
import { DashButton, DashIconButton } from '../controls';

interface QuickNotesWidgetProps {
  size?: WidgetSize;
  settings?: QuickNotesWidgetSettings;
  onOpenSettings?: () => void;
}

export const QuickNotesWidget: React.FC<QuickNotesWidgetProps> = ({
  size = 'small',
  settings,
}) => {
  const { notes, addNote, deleteNote } = useData();
  const [isInputOpen, setIsInputOpen] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const rawColor = settings?.cardColor || settings?.themeColor || 'accent';
  const fontSize = settings?.fontSize || 'medium';
  const defaultTag = settings?.defaultTag || 'mémo';

  const colorStyles = useMemo(() => {
    switch (rawColor) {
      case 'amber':
        return {
          tint: 'bg-amber-500/10 border-amber-500/25',
          dot: 'bg-amber-500',
        };
      case 'emerald':
        return {
          tint: 'bg-emerald-500/10 border-emerald-500/25',
          dot: 'bg-emerald-500',
        };
      case 'rose':
      case 'cyan':
        return {
          tint: 'bg-rose-500/10 border-rose-500/25',
          dot: 'bg-rose-500',
        };
      case 'neutral':
      case 'dark':
        return {
          tint: 'bg-[var(--bg-canvas)] border-[var(--border-default)]',
          dot: 'bg-[var(--text-muted)]',
        };
      case 'accent':
      case 'purple':
      default:
        return {
          tint: 'bg-[var(--accent-soft)] border-[var(--accent-border)]',
          dot: 'bg-[var(--accent)]',
        };
    }
  }, [rawColor]);

  const textSizeClass =
    fontSize === 'small' || (fontSize as string) === 'sm'
      ? 'text-[11px]'
      : fontSize === 'large' || (fontSize as string) === 'lg'
      ? 'text-[13px]'
      : 'text-xs';

  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)),
    [notes]
  );

  const handleAddQuickNote = async () => {
    if (!newNoteText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addNote({
        title: newNoteText.trim(),
        content: '',
        category: 'resource',
        tags: [defaultTag, 'inbox'],
      });
      setNewNoteText('');
      setIsInputOpen(false);
    } catch (err) {
      console.error("Erreur lors de l'ajout du mémo:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (size === 'small') {
    const latestNote = sortedNotes[0];
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <FileText className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Mémo</span>
          </span>
          <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">{notes.length}</span>
        </div>

        <div className="my-auto">
          {isInputOpen ? (
            <div className="space-y-1.5">
              <input
                type="text"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddQuickNote()}
                placeholder="Écrire un mémo..."
                autoFocus
                className="w-full h-8 px-2.5 rounded-[10px] bg-[var(--bg-canvas)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <div className="flex items-center justify-end gap-1">
                <DashButton variant="ghost" size="xs" onClick={() => setIsInputOpen(false)}>
                  Annuler
                </DashButton>
                <DashButton
                  variant="primary"
                  size="xs"
                  onClick={handleAddQuickNote}
                  disabled={!newNoteText.trim() || isSubmitting}
                >
                  Ajouter
                </DashButton>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsInputOpen(true)}
              className={`w-full text-left p-3 rounded-[14px] border ${colorStyles.tint} transition-colors cursor-pointer`}
            >
              <p className={`${textSizeClass} font-semibold text-[var(--text-primary)] line-clamp-3 leading-snug`}>
                {latestNote?.title || 'Aucun mémo. Appuie pour écrire.'}
              </p>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <Link href="/notes" className="hover:text-[var(--text-primary)] flex items-center gap-0.5">
            Notes <ExternalLink className="w-2.5 h-2.5" />
          </Link>
          <button
            type="button"
            onClick={() => setIsInputOpen(true)}
            className="text-[var(--accent-text)] font-medium hover:underline cursor-pointer"
          >
            Écrire
          </button>
        </div>
      </div>
    );
  }

  if (size === 'large' || size === 'full') {
    const filteredNotes = sortedNotes.filter((n) =>
      searchQuery.trim() ? n.title.toLowerCase().includes(searchQuery.toLowerCase()) : true
    );

    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
          <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <FileText className="w-4 h-4 text-[var(--accent-text)]" />
            <span>Notes rapides</span>
            <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">{notes.length}</span>
          </span>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Filtrer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-7 pl-7 pr-3 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-36"
              />
            </div>
            <Link
              href="/notes"
              className="h-7 px-3 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1"
            >
              <span>Tout voir</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddQuickNote()}
            placeholder={`Nouveau mémo (#${defaultTag})...`}
            className="flex-1 h-9 px-3.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] focus:border-[var(--accent-border)] focus:outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <DashButton
            variant="primary"
            size="md"
            onClick={handleAddQuickNote}
            disabled={isSubmitting || !newNoteText.trim()}
            className="h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter</span>
          </DashButton>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-y-auto pr-0.5 min-h-0">
          {filteredNotes.slice(0, 6).map((note) => (
            <div
              key={note.id}
              className={`p-3 rounded-[16px] border ${colorStyles.tint} flex flex-col justify-between gap-2 group`}
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mb-1">
                  <span className="truncate">#{note.tags?.[0] || defaultTag}</span>
                  <DashIconButton
                    size="xs"
                    tone="danger"
                    onClick={() => deleteNote(note.id)}
                    aria-label="Supprimer le mémo"
                    className="w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </DashIconButton>
                </div>
                <Link
                  href="/notes"
                  className={`${textSizeClass} font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] line-clamp-2 transition-colors`}
                >
                  {note.title || 'Note sans titre'}
                </Link>
              </div>
              <span className="font-mono text-[9px] text-[var(--text-muted)] text-right">
                {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) : ''}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <FileText className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Notes rapides</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">({notes.length})</span>
        </span>
        <Link
          href="/notes"
          className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors"
        >
          <span>Ouvrir</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
        {sortedNotes.length === 0 ? (
          <div className={`h-full flex items-center justify-center rounded-[14px] border ${colorStyles.tint} text-xs text-[var(--text-muted)] px-3 text-center`}>
            Ajoute une idée express ci-dessous.
          </div>
        ) : (
          sortedNotes.slice(0, 4).map((note) => (
            <div
              key={note.id}
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[12px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] group transition-colors"
            >
              <Link href="/notes" className="flex items-center gap-2 min-w-0 flex-1">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${colorStyles.dot}`} />
                <span className={`${textSizeClass} font-medium text-[var(--text-primary)] truncate`}>
                  {note.title || 'Note sans titre'}
                </span>
              </Link>
              <DashIconButton
                size="xs"
                tone="danger"
                onClick={() => deleteNote(note.id)}
                aria-label="Supprimer le mémo"
                className="w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 className="w-3 h-3" />
              </DashIconButton>
            </div>
          ))
        )}
      </div>

      {isInputOpen ? (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddQuickNote()}
            placeholder={`Nouveau mémo (#${defaultTag})...`}
            autoFocus
            className="flex-1 h-8 px-3 rounded-full bg-[var(--bg-canvas)] border border-[var(--accent-border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <DashIconButton
            tone="accent"
            onClick={handleAddQuickNote}
            disabled={isSubmitting || !newNoteText.trim()}
            aria-label="Enregistrer le mémo"
          >
            <Plus className="w-3.5 h-3.5" />
          </DashIconButton>
        </div>
      ) : (
        <DashButton variant="secondary" onClick={() => setIsInputOpen(true)} className="w-full">
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter un mémo</span>
        </DashButton>
      )}
    </div>
  );
};

export default QuickNotesWidget;
