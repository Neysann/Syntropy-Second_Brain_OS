'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { useTheme } from '@/context/ThemeContext';
import { useSettings } from '@/context/SettingsContext';
import {
  DocumentOutlineItem,
  editorHtmlToMarkdown,
  markdownToEditorHtml,
  normalizeHardBreaksToParagraphs,
} from '@/lib/notes/richContentCodec';
import { MathInline, MathBlock } from './extensions/MathExtensions';
import { Callout } from './extensions/CalloutExtension';
import { filterSlashCommands, SlashCommandItem } from './extensions/SlashCommandExtension';
import DocsToolbar from './DocsToolbar';
import DocumentOutline from './DocumentOutline';

export interface DocsEditorProps {
  noteId: string;
  title: string;
  onTitleChange: (title: string) => void;
  initialContent: string;
  initialRichContent?: string;
  onContentChange: (payload: { html: string; markdown: string }) => void;
  onRequestImageUpload: () => void;
  /** Permet au parent d'insérer une image uploadée dans l'éditeur actif. */
  onRegisterInsertImage?: (fn: (src: string, alt?: string) => void) => void;
}

interface SlashMenuState {
  open: boolean;
  query: string;
  from: number;
  to: number;
  x: number;
  y: number;
  selectedIndex: number;
}

const CLOSED_SLASH: SlashMenuState = {
  open: false,
  query: '',
  from: 0,
  to: 0,
  x: 0,
  y: 0,
  selectedIndex: 0,
};

function computeOutline(editor: Editor): DocumentOutlineItem[] {
  const items: DocumentOutlineItem[] = [];
  let idx = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      const level = Math.min(3, Math.max(1, node.attrs.level || 1)) as 1 | 2 | 3;
      const text = node.textContent.trim();
      items.push({ id: `h-${idx++}-${pos}`, level, text, pos });
    }
  });
  return items;
}

export const DocsEditor: React.FC<DocsEditorProps> = ({
  noteId,
  title,
  onTitleChange,
  initialContent,
  initialRichContent,
  onContentChange,
  onRequestImageUpload,
  onRegisterInsertImage,
}) => {
  const { theme } = useTheme();
  const { settings } = useSettings();
  const isDark = theme === 'dark';

  const [showOutline, setShowOutline] = useState(false);
  const [paperMode, setPaperMode] = useState<'dark' | 'light'>(() => (isDark ? 'dark' : 'light'));
  const [outline, setOutline] = useState<DocumentOutlineItem[]>([]);
  const [slash, setSlash] = useState<SlashMenuState>(CLOSED_SLASH);
  const [linkTrigger, setLinkTrigger] = useState(0);

  const editorRef = useRef<Editor | null>(null);
  const slashRef = useRef<SlashMenuState>(CLOSED_SLASH);
  slashRef.current = slash;

  const onChangeRef = useRef(onContentChange);
  onChangeRef.current = onContentChange;

  const onRequestImageRef = useRef(onRequestImageUpload);
  onRequestImageRef.current = onRequestImageUpload;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const slashItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Sync paper default when app theme changes (user can still override anytime)
  useEffect(() => {
    setPaperMode(isDark ? 'dark' : 'light');
  }, [isDark]);

  const initialHtml = useMemo(() => {
    if (initialRichContent && initialRichContent.trim().length > 0) {
      return normalizeHardBreaksToParagraphs(initialRichContent);
    }
    return markdownToEditorHtml(initialContent || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  const slashItems = useMemo(
    () => (slash.open ? filterSlashCommands(slash.query) : []),
    [slash.open, slash.query]
  );
  const slashItemsRef = useRef<SlashCommandItem[]>([]);
  slashItemsRef.current = slashItems;

  const executeSlashItem = useCallback((editorInstance: Editor, item: SlashCommandItem) => {
    const s = slashRef.current;
    editorInstance.chain().focus().deleteRange({ from: s.from, to: s.to }).run();
    item.action(editorInstance, () => onRequestImageRef.current());
    setSlash(CLOSED_SLASH);
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        underline: false,
        link: false,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      }),
      Image.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({
        placeholder: 'Tapez « / » pour insérer un titre, un tableau, une équation, un encadré…',
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      MathInline,
      MathBlock,
      Callout,
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: 'syntropy-docs-prose',
        spellcheck: 'true',
      },
      handleKeyDown: (view, event) => {
        const s = slashRef.current;
        if (s.open) {
          const list = slashItemsRef.current;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSlash((prev) => ({
              ...prev,
              selectedIndex: list.length ? (prev.selectedIndex + 1) % list.length : 0,
            }));
            return true;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSlash((prev) => ({
              ...prev,
              selectedIndex: list.length ? (prev.selectedIndex - 1 + list.length) % list.length : 0,
            }));
            return true;
          }
          if (event.key === 'Enter' && list.length > 0) {
            event.preventDefault();
            const chosen = list[Math.min(s.selectedIndex, list.length - 1)];
            if (chosen && editorRef.current) executeSlashItem(editorRef.current, chosen);
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setSlash(CLOSED_SLASH);
            return true;
          }
        }

        // Raccourcis clavier Docs (via editorRef pour éviter les closures périmées)
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'm') {
          event.preventDefault();
          editorRef.current?.chain().focus().insertContent({ type: 'mathBlock', attrs: { latex: '' } }).run();
          return true;
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          setLinkTrigger((n) => n + 1);
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor: ed }) => {
      setOutline(computeOutline(ed));
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const markdown = editorHtmlToMarkdown(html);
      onChangeRef.current({ html, markdown });
      setOutline(computeOutline(ed));

      // Détection du menu "/"
      const { selection } = ed.state;
      if (!selection.empty) {
        if (slashRef.current.open) setSlash(CLOSED_SLASH);
        return;
      }
      const { $from } = selection;
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, '\u0000', '\u0000');
      const match = /(?:^|\s)\/([a-zA-Z0-9éèêàç\-]*)$/.exec(textBefore);
      if (match) {
        const query = match[1];
        const slashFrom = $from.pos - query.length - 1;
        try {
          const coords = ed.view.coordsAtPos($from.pos);
          setSlash({
            open: true,
            query,
            from: slashFrom,
            to: $from.pos,
            x: Math.min(coords.left, Math.max(16, window.innerWidth - 280)),
            y: Math.min(coords.bottom + 8, Math.max(16, window.innerHeight - 320)),
            selectedIndex: 0,
          });
        } catch {
          setSlash(CLOSED_SLASH);
        }
      } else if (slashRef.current.open) {
        setSlash(CLOSED_SLASH);
      }
    },
  });

  // Maintenir une référence live vers l'éditeur pour handleKeyDown
  editorRef.current = editor;

  // Enregistrer le helper d'insertion d'image pour le parent
  useEffect(() => {
    if (!onRegisterInsertImage) return;
    onRegisterInsertImage((src: string, alt?: string) => {
      editor?.chain().focus().setImage({ src, alt: alt || 'Image' }).run();
    });
  }, [editor, onRegisterInsertImage]);

  // Défilement automatique du menu "/" lorsque l'utilisateur navigue avec ↑ / ↓
  useEffect(() => {
    if (!slash.open) return;
    slashItemRefs.current[slash.selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [slash.open, slash.selectedIndex]);

  // Fermer le menu "/" au clic extérieur
  useEffect(() => {
    if (!slash.open) return;
    const onClick = () => setSlash(CLOSED_SLASH);
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [slash.open]);

  // Défilement fluide depuis le Plan du document
  const handleJumpToHeading = (pos: number) => {
    if (!editor) return;
    try {
      editor.chain().focus().setTextSelection(pos + 1).run();
      const dom = editor.view.nodeDOM(pos);
      if (dom instanceof HTMLElement) {
        dom.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch {
      // ignore
    }
  };

  // Compteur de mots sobre en pied de page
  const wordCount = useMemo(() => {
    const text = editor?.getText() || '';
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).filter(Boolean).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor?.state.doc]);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* Barre de mise en forme classique Word / Google Docs */}
      <DocsToolbar
        editor={editor}
        showOutline={showOutline}
        onToggleOutline={() => setShowOutline((v) => !v)}
        paperMode={paperMode}
        onTogglePaperMode={() => setPaperMode((m) => (m === 'light' ? 'dark' : 'light'))}
        onInsertImage={onRequestImageUpload}
        linkTrigger={linkTrigger}
      />

      {/* Zone de travail : Plan optionnel + Bureau neutre + Feuille A4 centrée */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {showOutline && (
          <DocumentOutline
            items={outline}
            onJumpTo={handleJumpToHeading}
            onClose={() => setShowOutline(false)}
          />
        )}

        <div
          ref={scrollContainerRef}
          className={`flex-1 overflow-y-auto px-3 sm:px-6 lg:px-10 py-6 sm:py-8 scrollbar-thin ${
            isDark ? 'bg-[#0c0c0f]' : 'bg-[#f1f3f4]'
          }`}
        >
          {/* Feuille A4 centrée */}
          <article
            onMouseDown={(e) => {
              // Clic dans la zone vide de la feuille -> focus immédiat dans l'éditeur
              if (e.target === e.currentTarget) {
                e.preventDefault();
                editor?.chain().focus('end').run();
              }
            }}
            className={`syntropy-print-sheet mx-auto w-full max-w-[816px] min-h-[1056px] rounded-sm sm:rounded-md px-6 sm:px-14 lg:px-[72px] py-10 sm:py-14 transition-colors border cursor-text ${
              paperMode === 'light'
                ? 'syntropy-paper-light bg-white text-[#1f2328] border-zinc-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.04)]'
                : 'syntropy-paper-dark bg-[#141418] text-zinc-100 border-zinc-800/80 shadow-[0_2px_12px_rgba(0,0,0,0.35)]'
            }`}
          >
            {/* Titre du document directement sur la feuille */}
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  editor?.chain().focus('start').run();
                }
              }}
              placeholder="Document sans titre"
              className={`w-full bg-transparent outline-none border-none text-2xl sm:text-[30px] font-bold tracking-tight leading-snug mb-6 pb-3 border-b ${
                paperMode === 'light'
                  ? 'text-[#1f2328] placeholder:text-zinc-300 border-zinc-100'
                  : 'text-zinc-100 placeholder:text-zinc-600 border-zinc-800/70'
              }`}
            />

            <EditorContent editor={editor} />
          </article>

          {/* Pied de page discret */}
          <div className="no-print mx-auto max-w-[816px] flex items-center justify-between pt-3 px-1 text-[11px] opacity-45">
            <span>
              {settings.showWordCount ? `${wordCount} mot${wordCount > 1 ? 's' : ''}` : ''}
            </span>
            <span>Astuce : tapez « / » pour insérer rapidement · Ctrl+P pour exporter PDF</span>
          </div>
        </div>
      </div>

      {/* Menu flottant commandes "/" */}
      {slash.open && editor && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className={`no-print fixed z-[90] w-64 max-h-72 overflow-y-auto rounded-xl border shadow-2xl p-1.5 scrollbar-thin ${
            isDark
              ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
              : 'bg-white border-zinc-200 text-zinc-900'
          }`}
          style={{ left: slash.x, top: slash.y }}
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider opacity-50">
            Insérer
          </div>
          {slashItems.length === 0 ? (
            <div className="px-2.5 py-3 text-xs opacity-50">Aucune commande trouvée</div>
          ) : (
            slashItems.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === slash.selectedIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    slashItemRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => executeSlashItem(editor, item)}
                  onMouseEnter={() => setSlash((prev) => ({ ...prev, selectedIndex: idx }))}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    selected
                      ? isDark
                        ? 'bg-zinc-800 text-white'
                        : 'bg-zinc-100 text-zinc-950'
                      : ''
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 border ${
                      isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 opacity-80" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    <div className="text-[10px] opacity-55 truncate">{item.description}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default DocsEditor;
