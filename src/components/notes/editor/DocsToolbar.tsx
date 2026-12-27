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
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'callout' | 'align' | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [openMenu]);

  if (!editor) return null;

  const isInTable = editor.isActive('table');

  const btnBase = `p-1.5 rounded-md transition-colors cursor-pointer flex items-center justify-center disabled:opacity-35 disabled:cursor-default`;
  const btnIdle = isDark
    ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
    : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950';
  const btnActive = isDark
    ? 'bg-zinc-800 text-white'
    : 'bg-zinc-200/80 text-zinc-950';

  const divider = (
    <div className={`w-px h-4 mx-1 flex-shrink-0 ${isDark ? 'bg-zinc-800' : 'bg-zinc-200'}`} />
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
    else if (val === 'h1') editor.chain().focus().toggleHeading({ level: 1 }).run();
    else if (val === 'h2') editor.chain().focus().toggleHeading({ level: 2 }).run();
    else if (val === 'h3') editor.chain().focus().toggleHeading({ level: 3 }).run();
  };

  const handleLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('URL du lien (laisser vide pour retirer) :', prev);
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run();
    } else {
      const normalized = /^(https?:|mailto:|\/|#)/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
    }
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
    setOpenMenu(null);
  };

  const popoverClass = `absolute left-0 top-full mt-1.5 z-50 rounded-lg border shadow-lg p-1.5 animate-in fade-in duration-100 ${
    isDark
      ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
      : 'bg-white border-zinc-200 text-zinc-800'
  }`;

  return (
    <div ref={toolbarRef} className="no-print flex-shrink-0">
      {/* Barre principale 1 ligne sobre façon Word / Google Docs */}
      <div
        className={`flex items-center gap-0.5 px-3 py-1.5 border-b overflow-x-auto scrollbar-none ${
          isDark
            ? 'bg-zinc-950/90 border-zinc-800/80'
            : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        {/* Toggle Plan du document */}
        <button
          type="button"
          onClick={onToggleOutline}
          className={`${btnBase} ${showOutline ? btnActive : btnIdle}`}
          title="Afficher / masquer le plan du document"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {divider}

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={`${btnBase} ${btnIdle}`}
          title="Annuler (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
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
          className={`px-2 py-1 rounded-md text-xs font-medium outline-none cursor-pointer border border-transparent transition-colors ${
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
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`${btnBase} ${editor.isActive('bold') ? btnActive : btnIdle}`}
          title="Gras (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`${btnBase} ${editor.isActive('italic') ? btnActive : btnIdle}`}
          title="Italique (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`${btnBase} ${editor.isActive('underline') ? btnActive : btnIdle}`}
          title="Souligné (Ctrl+U)"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`${btnBase} ${editor.isActive('strike') ? btnActive : btnIdle}`}
          title="Barré (Ctrl+Shift+S)"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={`${btnBase} ${editor.isActive('code') ? btnActive : btnIdle}`}
          title="Code en ligne"
        >
          <Code className="w-3.5 h-3.5" />
        </button>

        {/* Couleur du texte */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
            className={`${btnBase} ${openMenu === 'color' ? btnActive : btnIdle}`}
            title="Couleur du texte"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          {openMenu === 'color' && (
            <div className={`${popoverClass} grid grid-cols-4 gap-1.5 w-36`}>
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetColor().run();
                    else editor.chain().focus().setColor(c.value).run();
                    setOpenMenu(null);
                  }}
                  className="w-6 h-6 rounded-md border border-zinc-400/40 cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-[10px] font-bold"
                  style={{ backgroundColor: c.value || (isDark ? '#27272a' : '#ffffff') }}
                >
                  {!c.value && 'A'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Surligneur */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'highlight' ? null : 'highlight')}
            className={`${btnBase} ${editor.isActive('highlight') || openMenu === 'highlight' ? btnActive : btnIdle}`}
            title="Surligner"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          {openMenu === 'highlight' && (
            <div className={`${popoverClass} grid grid-cols-4 gap-1.5 w-36`}>
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    if (!c.value) editor.chain().focus().unsetHighlight().run();
                    else editor.chain().focus().toggleHighlight({ color: c.value }).run();
                    setOpenMenu(null);
                  }}
                  className="w-6 h-6 rounded-md border border-zinc-400/40 cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-[10px]"
                  style={{ backgroundColor: c.value || (isDark ? '#27272a' : '#ffffff') }}
                >
                  {!c.value && '∅'}
                </button>
              ))}
            </div>
          )}
        </div>

        {divider}

        {/* Alignement */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'align' ? null : 'align')}
            className={`${btnBase} gap-0.5 ${openMenu === 'align' ? btnActive : btnIdle}`}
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
          {openMenu === 'align' && (
            <div className={`${popoverClass} flex items-center gap-0.5`}>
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
                    onClick={() => {
                      editor.chain().focus().setTextAlign(a.id).run();
                      setOpenMenu(null);
                    }}
                    className={`${btnBase} ${editor.isActive({ textAlign: a.id }) ? btnActive : btnIdle}`}
                    title={a.label}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Listes */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`${btnBase} ${editor.isActive('bulletList') ? btnActive : btnIdle}`}
          title="Liste à puces"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`${btnBase} ${editor.isActive('orderedList') ? btnActive : btnIdle}`}
          title="Liste numérotée"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          className={`${btnBase} ${editor.isActive('taskList') ? btnActive : btnIdle}`}
          title="Cases à cocher"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>

        {divider}

        {/* Insertions */}
        <button
          type="button"
          onClick={handleLink}
          className={`${btnBase} ${editor.isActive('link') ? btnActive : btnIdle}`}
          title="Insérer un lien (Ctrl+K)"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onInsertImage}
          className={`${btnBase} ${btnIdle}`}
          title="Insérer une image"
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
          className={`${btnBase} ${btnIdle}`}
          title="Insérer un tableau (3 × 3)"
        >
          <TableIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            editor.chain().focus().insertContent({ type: 'mathBlock', attrs: { latex: '' } }).run()
          }
          className={`${btnBase} ${btnIdle}`}
          title="Insérer une équation LaTeX (Ctrl+Shift+M)"
        >
          <Sigma className="w-3.5 h-3.5" />
        </button>

        {/* Encadrés Callouts */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'callout' ? null : 'callout')}
            className={`${btnBase} gap-1 px-2 text-xs font-medium ${openMenu === 'callout' ? btnActive : btnIdle}`}
            title="Insérer un encadré coloré"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Encadré</span>
            <ChevronDown className="w-2.5 h-2.5 opacity-60" />
          </button>
          {openMenu === 'callout' && (
            <div className={`${popoverClass} w-44 space-y-0.5`}>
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
        </div>

        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={`${btnBase} ${btnIdle}`}
          title="Séparateur horizontal"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1" />

        {/* Bascule feuille claire / sombre */}
        <button
          type="button"
          onClick={onTogglePaperMode}
          className={`${btnBase} gap-1 px-2 text-xs font-medium flex-shrink-0 ${btnIdle}`}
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

      {/* Barre contextuelle Tableau (visible uniquement dans un tableau) */}
      {isInTable && (
        <div
          className={`flex items-center gap-1 px-3 py-1 border-b text-[11px] overflow-x-auto scrollbar-none ${
            isDark
              ? 'bg-zinc-900/90 border-zinc-800 text-zinc-300'
              : 'bg-zinc-100 border-zinc-200 text-zinc-700'
          }`}
        >
          <span className="font-semibold opacity-60 mr-1.5">Tableau :</span>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-zinc-500/15 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Ligne
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
          >
            Suppr. ligne
          </button>
          <div className="w-px h-3 bg-zinc-500/30 mx-1" />
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-zinc-500/15 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Colonne
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
          >
            Suppr. colonne
          </button>
          <div className="w-px h-3 bg-zinc-500/30 mx-1" />
          <button
            type="button"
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
