'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  X,
  FileText,
  PenTool,
  LayoutTemplate,
  FileCode,
  UploadCloud,
  Folder,
  Tag,
  ArrowRight,
  Check,
} from 'lucide-react';
import type {
  InkBackground,
  InkLayout,
  InkPageOrientation,
  InkPageSize,
  InkPaperColor,
  NoteFolder,
} from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { useSettings } from '@/context/SettingsContext';
import { PAPER_COLORS } from '@/lib/ink/ink';
import { buildFolderTree, flattenFolderTree, getFolderEmoji, isRealFolderId } from '@/lib/notes/folderUtils';

export interface CreateNotePayload {
  format: 'text' | 'ink';
  title: string;
  folderId?: string;
  tags: string[];
  paperColor?: InkPaperColor;
  background?: InkBackground;
  layout?: InkLayout;
  pageSize?: InkPageSize;
  pageOrientation?: InkPageOrientation;
}

interface CreateNoteModalProps {
  isOpen: boolean;
  folders: NoteFolder[];
  defaultFolderId?: string | null;
  onClose: () => void;
  onCreate: (payload: CreateNotePayload) => Promise<void> | void;
  onOpenTemplates: () => void;
  onImportMarkdown: () => void;
  onImportDocuments: () => void;
}

const PAPER_OPTIONS: { id: InkPaperColor; label: string }[] = [
  { id: 'dark', label: 'Sombre' },
  { id: 'white', label: 'Blanc' },
  { id: 'sepia', label: 'Crème' },
  { id: 'slate', label: 'Ardoise' },
];

const PATTERN_OPTIONS: { id: InkBackground; label: string }[] = [
  { id: 'dark', label: 'Uni' },
  { id: 'lined', label: 'Ligné' },
  { id: 'grid', label: 'Quadrillé' },
  { id: 'dots', label: 'Pointillé' },
];

export const CreateNoteModal: React.FC<CreateNoteModalProps> = ({
  isOpen,
  folders,
  defaultFolderId = null,
  onClose,
  onCreate,
  onOpenTemplates,
  onImportMarkdown,
  onImportDocuments,
}) => {
  const { theme } = useTheme();
  const { settings } = useSettings();
  const isDark = theme === 'dark';

  const defaultPaper = (settings.defaultInkPaperColor || 'dark') as InkPaperColor;

  const [format, setFormat] = useState<'text' | 'ink'>('text');
  const [title, setTitle] = useState('');
  const [folderId, setFolderId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [paperColor, setPaperColor] = useState<InkPaperColor>(defaultPaper);
  const [background, setBackground] = useState<InkBackground>('lined');
  const [layout, setLayout] = useState<InkLayout>('pages');
  const [pageSize, setPageSize] = useState<InkPageSize>('a4');
  const [pageOrientation, setPageOrientation] = useState<InkPageOrientation>('portrait');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormat('text');
    setTitle('');
    setTagsInput('');
    setFolderId(isRealFolderId(defaultFolderId) ? defaultFolderId : '');
    setPaperColor((settings.defaultInkPaperColor || 'dark') as InkPaperColor);
    setBackground('lined');
    setLayout('pages');
    setPageSize('a4');
    setPageOrientation('portrait');
  }, [isOpen, defaultFolderId, settings.defaultInkPaperColor]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const folderOptions = useMemo(() => flattenFolderTree(buildFolderTree(folders)), [folders]);

  if (!isOpen) return null;

  const activePaper = PAPER_COLORS[paperColor];

  const getPaperPreviewStyle = (): React.CSSProperties => {
    if (background === 'lined') {
      return {
        backgroundColor: activePaper.bg,
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 15px, ${activePaper.line} 15px, ${activePaper.line} 16px)`,
      };
    }
    if (background === 'grid') {
      return {
        backgroundColor: activePaper.bg,
        backgroundImage: `linear-gradient(to right, ${activePaper.line} 1px, transparent 1px), linear-gradient(to bottom, ${activePaper.line} 1px, transparent 1px)`,
        backgroundSize: '16px 16px',
      };
    }
    if (background === 'dots') {
      return {
        backgroundColor: activePaper.bg,
        backgroundImage: `radial-gradient(${activePaper.dot} 1.2px, transparent 1.2px)`,
        backgroundSize: '14px 14px',
      };
    }
    return { backgroundColor: activePaper.bg };
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const fallbackTitle = format === 'ink' ? 'Note manuscrite' : 'Nouvelle note';
      const defaultTags = format === 'ink' ? ['Manuscrit'] : ['Général'];

      await onCreate({
        format,
        title: title.trim() || fallbackTitle,
        folderId: folderId || undefined,
        tags: parsedTags.length > 0 ? parsedTags : defaultTags,
        paperColor: format === 'ink' ? paperColor : undefined,
        background: format === 'ink' ? background : undefined,
        layout: format === 'ink' ? layout : undefined,
        pageSize: format === 'ink' && layout === 'pages' ? pageSize : undefined,
        pageOrientation: format === 'ink' && layout === 'pages' ? pageOrientation : undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
 className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
 className={`w-full max-w-2xl max-h-[92vh] flex flex-col rounded-[var(--radius-md)] border shadow-2xl overflow-hidden ${
          isDark
            ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        {/* Header */}
        <div
 className={`flex items-center justify-between px-5 py-4 border-b flex-shrink-0 ${
            isDark ? 'border-zinc-800/80' : 'border-zinc-200'
          }`}
        >
          <div>
            <h2 className="text-base font-bold tracking-tight">Nouvelle note</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
              Choisissez un format, un papier ou partez d&apos;un modèle
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
 className={`p-2 rounded-[var(--radius-md)] transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 scrollbar-thin">
          {/* Choix du format */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormat('text')}
 className={`group relative flex items-start gap-3.5 p-4 rounded-[var(--radius-md)] border text-left transition-all cursor-pointer ${
                format === 'text'
                  ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.1))]'
                  : isDark
                  ? 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300'
              }`}
            >
              <div
 className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center flex-shrink-0 transition-colors"
                style={{
                  backgroundColor:
                    format === 'text'
                      ? 'var(--accent-primary, #6366f1)'
                      : isDark
                      ? '#27272a'
                      : '#e4e4e7',
                  color: format === 'text' ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                }}
              >
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Note Texte</span>
                  {format === 'text' && (
                    <span
 className="w-5 h-5 rounded-full flex items-center justify-center text-white"
                      style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className={`text-[11px] mt-1 leading-relaxed ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  Markdown, formules LaTeX, images et blocs manuscrits intégrés.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('ink')}
 className={`group relative flex items-start gap-3.5 p-4 rounded-[var(--radius-md)] border text-left transition-all cursor-pointer ${
                format === 'ink'
                  ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.1))]'
                  : isDark
                  ? 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300'
              }`}
            >
              <div
 className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center flex-shrink-0 transition-colors"
                style={{
                  backgroundColor:
                    format === 'ink'
                      ? 'var(--accent-primary, #6366f1)'
                      : isDark
                      ? '#27272a'
                      : '#e4e4e7',
                  color: format === 'ink' ? '#ffffff' : isDark ? '#d4d4d8' : '#3f3f46',
                }}
              >
                <PenTool className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Note Manuscrite</span>
                  {format === 'ink' && (
                    <span
 className="w-5 h-5 rounded-full flex items-center justify-center text-white"
                      style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className={`text-[11px] mt-1 leading-relaxed ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  Cahier à pages (A4, A5, Letter) ou tableau blanc infini au stylet.
                </p>
              </div>
            </button>
          </div>

          {/* Options Papier pour Note Manuscrite */}
          {format === 'ink' && (
            <div
 className={`rounded-[var(--radius-md)] border p-4 space-y-3 animate-in fade-in duration-150 ${
                isDark ? 'bg-zinc-900/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Disposition
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {([
                        { id: 'pages' as InkLayout, label: 'Pages (Goodnotes)' },
                        { id: 'infinite' as InkLayout, label: 'Tableau infini' },
                      ]).map((opt) => {
                        const selected = layout === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setLayout(opt.id)}
                            className={`px-3 py-1.5 rounded-[var(--radius-md)] border text-xs font-medium transition-all cursor-pointer ${
                              selected
                                ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.12))] text-[var(--accent-text,#818cf8)]'
                                : isDark
                                ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {layout === 'pages' && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <div>
                        <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                          Format
                        </div>
                        <div className="flex items-center gap-1.5">
                          {([
                            { id: 'a4' as InkPageSize, label: 'A4' },
                            { id: 'a5' as InkPageSize, label: 'A5' },
                            { id: 'letter' as InkPageSize, label: 'Letter' },
                          ]).map((sz) => (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() => setPageSize(sz.id)}
                              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer ${
                                pageSize === sz.id
                                  ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.12))] text-[var(--accent-text,#818cf8)]'
                                  : isDark
                                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                          Orientation
                        </div>
                        <div className="flex items-center gap-1.5">
                          {([
                            { id: 'portrait' as InkPageOrientation, label: 'Portrait' },
                            { id: 'landscape' as InkPageOrientation, label: 'Paysage' },
                          ]).map((or) => (
                            <button
                              key={or.id}
                              type="button"
                              onClick={() => setPageOrientation(or.id)}
                              className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer ${
                                pageOrientation === or.id
                                  ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.12))] text-[var(--accent-text,#818cf8)]'
                                  : isDark
                                  ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                                  : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                              }`}
                            >
                              {or.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Couleur du papier
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {PAPER_OPTIONS.map((opt) => {
                        const swatch = PAPER_COLORS[opt.id];
                        const selected = paperColor === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaperColor(opt.id)}
 className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-medium transition-all cursor-pointer ${
                              selected
                                ? 'border-[var(--accent-primary,#6366f1)] ring-1 ring-[var(--accent-primary,#6366f1)]'
                                : isDark
                                ? 'border-zinc-700 hover:border-zinc-600'
                                : 'border-zinc-300 hover:border-zinc-400'
                            }`}
                          >
                            <span
 className="w-4 h-4 rounded-full border border-black/20 flex-shrink-0"
                              style={{ backgroundColor: swatch.bg }}
                            />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Trame
                    </div>
                    <div className="flex items-center gap-2">
                      {PATTERN_OPTIONS.map((pat) => {
                        const selected = background === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() => setBackground(pat.id)}
 className={`px-3 py-1.5 rounded-[var(--radius-md)] border text-xs font-medium transition-all cursor-pointer ${
                              selected
                                ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.12))] text-[var(--accent-text,#818cf8)]'
                                : isDark
                                ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                            }`}
                          >
                            {pat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Mini aperçu de feuille */}
                <div className="flex flex-col items-center justify-center gap-1.5">
                  <div
                    className={`rounded-[var(--radius-sm)] border border-zinc-500/35 shadow-sm flex items-end justify-end p-1.5 transition-all ${
                      layout === 'infinite'
                        ? 'w-full h-24'
                        : pageOrientation === 'landscape'
                        ? 'w-32 h-22'
                        : 'w-20 h-28'
                    }`}
                    style={getPaperPreviewStyle()}
                  >
                    <span
                      className="text-[9px] font-mono font-medium px-1 py-0.5 rounded-[3px]"
                      style={{
                        color: paperColor === 'white' || paperColor === 'sepia' ? '#18181b' : '#f4f4f5',
                        backgroundColor:
                          paperColor === 'white' || paperColor === 'sepia'
                            ? 'rgba(0,0,0,0.06)'
                            : 'rgba(255,255,255,0.08)',
                      }}
                    >
                      {layout === 'infinite' ? '∞' : pageSize.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Titre, Dossier cible et Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Titre (optionnel)
              </label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={format === 'ink' ? 'Ex: Schéma thermodynamique...' : 'Ex: Cours — Chapitre 3...'}
 className={`w-full px-3.5 py-2.5 rounded-[var(--radius-md)] border text-sm outline-none transition-colors ${
                  isDark
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent-primary,#6366f1)]'
                    : 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:border-[var(--accent-primary,#6366f1)]'
                }`}
              />
            </div>

            <div>
              <label className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                <Folder className="w-3.5 h-3.5" />
                Dossier
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
 className={`w-full px-3 py-2.5 rounded-[var(--radius-md)] border text-sm outline-none transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-100 focus:border-[var(--accent-primary,#6366f1)]'
                    : 'bg-white border-zinc-300 text-zinc-900 focus:border-[var(--accent-primary,#6366f1)]'
                }`}
              >
                <option value="">Sans dossier</option>
                {folderOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {'— '.repeat(f.level)}
                    {getFolderEmoji(f.icon) ? `${getFolderEmoji(f.icon)} ` : ''}
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                <Tag className="w-3.5 h-3.5" />
                Tags (séparés par des virgules)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={format === 'ink' ? 'Manuscrit, Schéma' : 'Cours, Révision'}
 className={`w-full px-3.5 py-2.5 rounded-[var(--radius-md)] border text-sm outline-none transition-colors ${
                  isDark
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent-primary,#6366f1)]'
                    : 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:border-[var(--accent-primary,#6366f1)]'
                }`}
              />
            </div>
          </div>

          {/* Alternatives : Modèle / Import */}
          <div className={`pt-4 border-t ${isDark ? 'border-zinc-800/80' : 'border-zinc-200'}`}>
            <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
              Ou partir de…
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTemplates();
                }}
 className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-md)] border text-left text-xs font-semibold transition-colors cursor-pointer ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/80 text-zinc-200'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                }`}
              >
                <LayoutTemplate className="w-4 h-4 text-[var(--accent-text,#818cf8)] flex-shrink-0" />
                <span className="truncate">Un modèle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onImportMarkdown();
                }}
 className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-md)] border text-left text-xs font-semibold transition-colors cursor-pointer ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/80 text-zinc-200'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                }`}
              >
                <FileCode className="w-4 h-4 text-cyan-500 flex-shrink-0" />
                <span className="truncate">Importer .md</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onImportDocuments();
                }}
 className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-md)] border text-left text-xs font-semibold transition-colors cursor-pointer ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/80 text-zinc-200'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800'
                }`}
              >
                <UploadCloud className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span className="truncate">Importer un doc</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
 className={`flex items-center justify-end gap-2 px-5 py-3.5 border-t flex-shrink-0 ${
            isDark ? 'border-zinc-800/80 bg-zinc-900/30' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
 className={`px-4 py-2 rounded-[var(--radius-md)] text-xs font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-300 hover:bg-zinc-800'
                : 'text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
 className="flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-md)] text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-50 shadow-sm"
            style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
          >
            <span>{format === 'ink' ? 'Créer la note manuscrite' : 'Créer la note'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateNoteModal;
