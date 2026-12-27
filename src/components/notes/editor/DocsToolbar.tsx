'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Highlighter,
  Palette,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  CheckSquare,
  Link2,
  Image as ImageIcon,
  Table as TableIcon,
  Sigma,
  ChevronDown,
  PanelLeft,
  Sun,
  Moon,
  Info,
  BookOpen,
  Sparkles,
  AlertTriangle,
  Plus,
  Trash2,
  Minus,
  Check,
  Unlink,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { CalloutType } from './extensions/CalloutExtension';

interface DocsToolbarProps {
  editor: Editor | null;
  showOutline: boolean;
  onToggleOutline: () => void;
  paperMode: 'dark' | 'light';
  onTogglePaperMode: () => void;
  onInsertImage: () => void;
  /** Incrémenter ce compteur ouvre le popover de lien (ex: raccourci Ctrl+K). */
  linkTrigger?: number;
}

type PopoverKind = 'color' | 'highlight' | 'callout' | 'align' | 'link';

interface OpenPopover {
  kind: PopoverKind;
  x: number;
  y: number;
}

const TEXT_COLORS = [
  { label: 'Défaut', value: '' },
  { label: 'Gris', value: '#71717a' },
  { label: 'Rouge', value: '#dc2626' },
  { label: 'Orange', value: '#ea580c' },
  { label: 'Ambre', value: '#ca8a04' },
  { label: 'Vert', value: '#16a34a' },
  { label: 'Bleu', value: '#2563eb' },
  { label: 'Violet', value: '#7c3aed' },
];

const HIGHLIGHT_COLORS = [
  { label: 'Aucun', value: '' },
  { label: 'Jaune', value: '#fef08a' },
  { label: 'Vert', value: '#bbf7d0' },
  { label: 'Bleu', value: '#bfdbfe' },
  { label: 'Rose', value: '#fbcfe8' },
  { label: 'Violet', value: '#e9d5ff' },
  { label: 'Orange', value: '#fed7aa' },
];

export const DocsToolbar: React.FC<DocsToolbarProps> = ({
  editor,
  showOutline,
  onToggleOutline,
  paperMode,
  onTogglePaperMode,
  onInsertImage,
  linkTrigger = 0,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [popover, setPopover] = useState<OpenPopover | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const toolbarRef = useRef<HTMLDivElement>(null);
  const popoverElRef = useRef<HTMLDivElement>(null);
  const linkBtnRef = useRef<HTMLButtonElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);

  const openPopoverAt = (kind: PopoverKind, anchor: HTMLElement | null, widthPx = 180) => {
    setPopover((prev) => {
      if (prev?.kind === kind) return null;
      const rect = anchor?.getBoundingClientRect();
      const rawX = rect ? rect.left : 24;
      const x = Math.max(8, Math.min(rawX, window.innerWidth - widthPx - 8));
      const y = rect ? rect.bottom + 6 : 100;
      return { kind, x, y };
    });
  };

  // Ouverture du popover de lien via Ctrl+K (remplace window.prompt bloqué dans Electron)
  useEffect(() => {
    if (!linkTrigger || !editor) return;
    setLinkUrl(editor.getAttributes('link').href || '');
    const rect = linkBtnRef.current?.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect ? rect.left : 120, window.innerWidth - 300));
    const y = rect ? rect.bottom + 6 : 110;
    setPopover({ kind: 'link', x, y });
  }, [linkTrigger, editor]);

  useEffect(() => {
    if (popover?.kind === 'link') {
      setTimeout(() => linkInputRef.current?.focus(), 10);
    }
  }, [popover?.kind]);

  useEffect(() => {
    if (!popover) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        toolbarRef.current?.contains(target) ||
        popoverElRef.current?.contains(target)
      ) {
        return;
      }
      setPopover(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null);
    };
    const onScrollOrResize = () => setPopover(null);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [popover]);

  if (!editor) return null;

  const isInTable = editor.isActive('table');
  const preserveFocus = (e: React.MouseEvent) => e.preventDefault();

  const btnBase =
    'p-1.5 rounded-md transition-colors cursor-pointer flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0';
  const btnIdle = isDark
    ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
    : 'text-zinc-700 hover:bg-zinc-200/70 hover:text-zinc-950';
  const btnActive = isDark
    ? 'bg-zinc-700/90 text-white ring-1 ring-zinc-600'
    : 'bg-zinc-200 text-zinc-950 ring-1 ring-zinc-300';

  const divider = (
    <div className={`w-px h-4 mx-1 flex-shrink-0 ${isDark ? 'bg-zinc-800' : 'bg-zinc-300/80'}`} />
  );

  const currentHeading = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
    ? 'h2'
    : editor.isActive('heading', { level: 3 })
    ? 'h3'
    : 'p';

  const handleHeadingChange = (val: string) => {
    if (val === 'p') editor.chain().focus().setParagraph().run();
    else if (val === 'h1') editor.chain().focus().setHeading({ level: 1 }).run();
    else if (val === 'h2') editor.chain().focus().setHeading({ level: 2 }).run();
    else if (val === 'h3') editor.chain().focus().setHeading({ level: 3 }).run();
  };

  const applyLink = (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = linkUrl.trim();
    if (!raw) {
      editor.chain().focus().unsetLink().run();
    } else {
      const normalized = /^(https?:|mailto:|\/|#)/i.test(raw) ? raw : `https://${raw}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
    }
    setPopover(null);
  };

  const insertCallout = (calloutType: CalloutType) => {
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'callout',
        attrs: { calloutType },
        content: [{ type: 'paragraph' }],
      })
      .run();
    setPopover(null);
  };

  const activeTextColor = (editor.getAttributes('textStyle').color as string) || '';
  const activeHighlight = (editor.getAttributes('highlight').color as string) || '';

  return (
    <div ref={toolbarRef} className="no-print flex-shrink-0 relative z-30">
      {/* Barre principale 1 ligne sobre façon Word / Google Docs */}
      <div
        className={`flex items-center gap-0.5 px-3 py-1.5 border-b overflow-x-auto scrollbar-none ${
          isDark
            ? 'bg-zinc-950/95 border-zinc-800/80'
            : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        {/* Plan du document */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={onToggleOutline}
          className={`${btnBase} ${showOutline ? btnActive : btnIdle}`}
          title="Afficher / masquer le plan du document"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {divider}

        {/* Annuler / Rétablir */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={`${btnBase} ${btnIdle}`}
          title="Annuler (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className={`${btnBase} ${btnIdle}`}
          title="Rétablir (Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        {divider}

        {/* Style de paragraphe */}
        <select
          value={currentHeading}
          onChange={(e) => handleHeadingChange(e.target.value)}
          className={`px-2 py-1 rounded-md text-xs font-medium outline-none cursor-pointer border border-transparent transition-colors flex-shrink-0 ${
            isDark
              ? 'bg-transparent text-zinc-200 hover:bg-zinc-800'
              : 'bg-transparent text-zinc-800 hover:bg-zinc-200/70'
          }`}
          aria-label="Style de texte"
        >
          <option value="p" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Texte normal</option>
          <option value="h1" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Titre 1</option>
          <option value="h2" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Titre 2</option>
          <option value="h3" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Titre 3</option>
        </select>

        {divider}

        {/* Mise en forme texte */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`${btnBase} ${editor.isActive('bold') ? btnActive : btnIdle}`}
          title="Gras (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`${btnBase} ${editor.isActive('italic') ? btnActive : btnIdle}`}
          title="Italique (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`${btnBase} ${editor.isActive('underline') ? btnActive : btnIdle}`}
          title="Souligné (Ctrl+U)"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`${btnBase} ${editor.isActive('strike') ? btnActive : btnIdle}`}
          title="Barré (Ctrl+Shift+S)"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={`${btnBase} ${editor.isActive('code') ? btnActive : btnIdle}`}
          title="Code en ligne"
        >
          <Code className="w-3.5 h-3.5" />
        </button>

        {/* Couleur du texte */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={(e) => openPopoverAt('color', e.currentTarget, 156)}
          className={`${btnBase} flex-col gap-0 ${popover?.kind === 'color' ? btnActive : btnIdle}`}
          title="Couleur du texte"
        >
          <Palette className="w-3.5 h-3.5" />
          {activeTextColor && (
            <span className="w-3.5 h-0.5 rounded-full -mt-0.5" style={{ backgroundColor: activeTextColor }} />
          )}
        </button>

        {/* Surligneur */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={(e) => openPopoverAt('highlight', e.currentTarget, 156)}
          className={`${btnBase} flex-col gap-0 ${editor.isActive('highlight') || popover?.kind === 'highlight' ? btnActive : btnIdle}`}
          title="Surligner"
        >
          <Highlighter className="w-3.5 h-3.5" />
          {activeHighlight && (
            <span className="w-3.5 h-0.5 rounded-full -mt-0.5" style={{ backgroundColor: activeHighlight }} />
          )}
        </button>

        {divider}

        {/* Alignement */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={(e) => openPopoverAt('align', e.currentTarget, 148)}
          className={`${btnBase} gap-0.5 ${popover?.kind === 'align' ? btnActive : btnIdle}`}
          title="Alignement du texte"
        >
          {editor.isActive({ textAlign: 'center' }) ? (
            <AlignCenter className="w-3.5 h-3.5" />
          ) : editor.isActive({ textAlign: 'right' }) ? (
            <AlignRight className="w-3.5 h-3.5" />
          ) : editor.isActive({ textAlign: 'justify' }) ? (
            <AlignJustify className="w-3.5 h-3.5" />
          ) : (
            <AlignLeft className="w-3.5 h-3.5" />
          )}
          <ChevronDown className="w-2.5 h-2.5 opacity-60" />
        </button>

        {/* Listes */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`${btnBase} ${editor.isActive('bulletList') ? btnActive : btnIdle}`}
          title="Liste à puces"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`${btnBase} ${editor.isActive('orderedList') ? btnActive : btnIdle}`}
          title="Liste numérotée"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          className={`${btnBase} ${editor.isActive('taskList') ? btnActive : btnIdle}`}
          title="Cases à cocher"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>

        {divider}

        {/* Lien (popover inline — fonctionne dans Electron, Web & Android) */}
        <button
          ref={linkBtnRef}
          type="button"
          onMouseDown={preserveFocus}
          onClick={(e) => {
            setLinkUrl(editor.getAttributes('link').href || '');
            openPopoverAt('link', e.currentTarget, 290);
          }}
          className={`${btnBase} ${editor.isActive('link') || popover?.kind === 'link' ? btnActive : btnIdle}`}
          title="Insérer un lien (Ctrl+K)"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={onInsertImage}
          className={`${btnBase} ${btnIdle}`}
          title="Insérer une image"
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
          className={`${btnBase} ${isInTable ? btnActive : btnIdle}`}
          title="Insérer un tableau (3 × 3)"
        >
          <TableIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() =>
            editor.chain().focus().insertContent({ type: 'mathBlock', attrs: { latex: '' } }).run()
          }
          className={`${btnBase} ${btnIdle}`}
          title="Insérer une équation LaTeX (Ctrl+Shift+M)"
        >
          <Sigma className="w-3.5 h-3.5" />
        </button>

        {/* Encadrés Callouts */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={(e) => openPopoverAt('callout', e.currentTarget, 184)}
          className={`${btnBase} gap-1 px-2 text-xs font-medium ${popover?.kind === 'callout' ? btnActive : btnIdle}`}
          title="Insérer un encadré coloré"
        >
          <Info className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Encadré</span>
          <ChevronDown className="w-2.5 h-2.5 opacity-60" />
        </button>

        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={`${btnBase} ${btnIdle}`}
          title="Séparateur horizontal"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 min-w-2" />

        {/* Bascule feuille claire / sombre */}
        <button
          type="button"
          onMouseDown={preserveFocus}
          onClick={onTogglePaperMode}
          className={`${btnBase} gap-1 px-2 text-xs font-medium ${btnIdle}`}
          title={paperMode === 'light' ? 'Passer en feuille sombre' : 'Passer en feuille blanche'}
        >
          {paperMode === 'light' ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Sun className="w-3.5 h-3.5" />
          )}
          <span className="hidden xl:inline">
            {paperMode === 'light' ? 'Feuille sombre' : 'Feuille blanche'}
          </span>
        </button>
      </div>

      {/* Popovers en position fixed (jamais rognés par overflow-x-auto !) */}
      {popover && (
        <div
          ref={popoverElRef}
          style={{ left: popover.x, top: popover.y }}
          className={`fixed z-[120] rounded-lg border shadow-2xl p-2 animate-in fade-in duration-100 ${
            isDark
              ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
              : 'bg-white border-zinc-200 text-zinc-900'
          }`}
        >
          {popover.kind === 'color' && (
            <div className="grid grid-cols-4 gap-1.5 w-[136px]">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onMouseDown={preserveFocus}
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetColor().run();
                    else editor.chain().focus().setColor(c.value).run();
                    setPopover(null);
                  }}
                  className={`w-7 h-7 rounded-md border cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-xs font-bold ${
                    activeTextColor === c.value
                      ? 'border-[var(--accent-primary,#6366f1)] ring-2 ring-[var(--accent-primary,#6366f1)]/40'
                      : 'border-zinc-400/40'
                  }`}
                  style={{
                    backgroundColor: c.value || (isDark ? '#27272a' : '#f4f4f5'),
                    color: c.value ? '#ffffff' : isDark ? '#f4f4f5' : '#18181b',
                  }}
                >
                  {!c.value && 'A'}
                </button>
              ))}
            </div>
          )}

          {popover.kind === 'highlight' && (
            <div className="grid grid-cols-4 gap-1.5 w-[136px]">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onMouseDown={preserveFocus}
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetHighlight().run();
                    else editor.chain().focus().toggleHighlight({ color: c.value }).run();
                    setPopover(null);
                  }}
                  className={`w-7 h-7 rounded-md border cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-xs font-semibold ${
                    activeHighlight === c.value
                      ? 'border-[var(--accent-primary,#6366f1)] ring-2 ring-[var(--accent-primary,#6366f1)]/40'
                      : 'border-zinc-400/40'
                  }`}
                  style={{
                    backgroundColor: c.value || (isDark ? '#27272a' : '#f4f4f5'),
                    color: isDark && !c.value ? '#e4e4e7' : '#18181b',
                  }}
                >
                  {!c.value && '∅'}
                </button>
              ))}
            </div>
          )}

          {popover.kind === 'align' && (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'left', icon: AlignLeft, label: 'Gauche' },
                  { id: 'center', icon: AlignCenter, label: 'Centré' },
                  { id: 'right', icon: AlignRight, label: 'Droite' },
                  { id: 'justify', icon: AlignJustify, label: 'Justifié' },
                ] as const
              ).map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onMouseDown={preserveFocus}
                    onClick={() => {
                      editor.chain().focus().setTextAlign(a.id).run();
                      setPopover(null);
                    }}
                    className={`${btnBase} ${editor.isActive({ textAlign: a.id }) ? btnActive : btnIdle}`}
                    title={a.label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          )}

          {popover.kind === 'callout' && (
            <div className="w-44 space-y-0.5">
              {(
                [
                  { id: 'note', label: 'Remarque', icon: Info, color: 'text-blue-500' },
                  { id: 'definition', label: 'Définition', icon: BookOpen, color: 'text-emerald-500' },
                  { id: 'theorem', label: 'Théorème', icon: Sparkles, color: 'text-violet-500' },
                  { id: 'alert', label: 'Alerte', icon: AlertTriangle, color: 'text-amber-500' },
                ] as const
              ).map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={preserveFocus}
                    onClick={() => insertCallout(c.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${c.color}`} />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {popover.kind === 'link' && (
            <form onSubmit={applyLink} className="w-[270px] space-y-2">
              <div className="text-[11px] font-semibold opacity-70">Insérer ou modifier un lien</div>
              <input
                ref={linkInputRef}
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://exemple.com"
                className={`w-full px-2.5 py-1.5 rounded-md border text-xs outline-none ${
                  isDark
                    ? 'bg-zinc-950 border-zinc-700 text-zinc-100 focus:border-zinc-500'
                    : 'bg-zinc-50 border-zinc-300 text-zinc-900 focus:border-zinc-500'
                }`}
              />
              <div className="flex items-center justify-between gap-2">
                {editor.isActive('link') ? (
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().unsetLink().run();
                      setPopover(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                    Retirer
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPopover(null)}
                    className={`px-2.5 py-1 rounded-md text-xs cursor-pointer ${
                      isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                    }`}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary, #4f46e5)' }}
                  >
                    <Check className="w-3 h-3" />
                    Appliquer
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Barre contextuelle Tableau (visible uniquement quand le curseur est dans un tableau) */}
      {isInTable && (
        <div
          className={`flex items-center gap-1 px-3 py-1 border-b text-[11px] overflow-x-auto scrollbar-none ${
            isDark
              ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
              : 'bg-zinc-100 border-zinc-200 text-zinc-700'
          }`}
        >
          <span className="font-semibold opacity-60 mr-1.5">Tableau :</span>
          <button
            type="button"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-zinc-500/15 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Ligne
          </button>
          <button
            type="button"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().deleteRow().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
          >
            Suppr. ligne
          </button>
          <div className="w-px h-3 bg-zinc-500/30 mx-1" />
          <button
            type="button"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-zinc-500/15 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Colonne
          </button>
          <button
            type="button"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
          >
            Suppr. colonne
          </button>
          <div className="w-px h-3 bg-zinc-500/30 mx-1" />
          <button
            type="button"
            onMouseDown={preserveFocus}
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 text-red-500 cursor-pointer ml-auto"
          >
            <Trash2 className="w-3 h-3" /> Supprimer tableau
          </button>
        </div>
      )}
    </div>
  );
};

export default DocsToolbar;
