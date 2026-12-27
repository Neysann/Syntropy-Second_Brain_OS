'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Node, mergeAttributes, InputRule } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, NodeViewProps } from '@tiptap/react';
import katex from 'katex';
import { Check, Trash2 } from 'lucide-react';

function renderLatex(latex: string, displayMode: boolean): string {
  if (!latex.trim()) return '';
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return latex;
  }
}

const MathInlineView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode, selected }) => {
  const latex = String(node.attrs.latex || '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(latex);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(latex);
  }, [latex]);

  useEffect(() => {
    if (editing) {
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [editing]);

  const html = useMemo(() => renderLatex(draft || latex, false), [draft, latex]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      deleteNode();
    } else {
      updateAttributes({ latex: trimmed });
    }
    setEditing(false);
  };

  return (
    <NodeViewWrapper as="span" className="relative inline-block align-baseline mx-0.5">
      <span
        contentEditable={false}
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        className={`inline-flex items-center px-1 py-0.5 rounded cursor-pointer transition-colors ${
          selected || editing
            ? 'ring-1 ring-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.12))]'
            : 'hover:bg-zinc-500/15'
        }`}
        title="Cliquer pour modifier la formule LaTeX"
      >
        {latex.trim() ? (
          <span dangerouslySetInnerHTML={{ __html: renderLatex(latex, false) }} />
        ) : (
          <span className="text-xs italic opacity-60">formule</span>
        )}
      </span>

      {editing && (
        <span
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute left-0 top-full mt-1.5 z-50 flex flex-col gap-2 p-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xl min-w-[260px]"
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                setDraft(latex);
                setEditing(false);
              }
            }}
            onBlur={commit}
            placeholder="Ex: E = mc^2"
            className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 outline-none focus:border-[var(--accent-primary,#6366f1)]"
          />
          {draft.trim() && (
            <div
              className="px-2 py-1 text-center text-sm rounded bg-zinc-100 dark:bg-zinc-950/70 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </span>
      )}
    </NodeViewWrapper>
  );
};

const MathBlockView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode, selected }) => {
  const latex = String(node.attrs.latex || '');
  const [editing, setEditing] = useState(!latex.trim());
  const [draft, setDraft] = useState(latex);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(latex);
  }, [latex]);

  useEffect(() => {
    if (editing) {
      setTimeout(() => textareaRef.current?.focus(), 10);
    }
  }, [editing]);

  const html = useMemo(() => renderLatex(draft, true), [draft]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      deleteNode();
    } else {
      updateAttributes({ latex: trimmed });
      setEditing(false);
    }
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`my-3 rounded-lg transition-all ${
        selected || editing
          ? 'ring-1 ring-[var(--accent-primary,#6366f1)]'
          : 'hover:bg-zinc-500/5'
      }`}
    >
      {!editing ? (
        <div
          contentEditable={false}
          onClick={() => setEditing(true)}
          className="py-3 px-4 overflow-x-auto cursor-pointer text-center"
          title="Cliquer pour modifier l'équation"
        >
          {latex.trim() ? (
            <div dangerouslySetInnerHTML={{ __html: renderLatex(latex, true) }} />
          ) : (
            <span className="text-xs italic opacity-60">Cliquer pour saisir une équation LaTeX…</span>
          )}
        </div>
      ) : (
        <div
          contentEditable={false}
          className="p-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/90 text-zinc-900 dark:text-zinc-100 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
              Équation LaTeX
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={deleteNode}
                className="p-1 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
                title="Supprimer l'équation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={commit}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
              >
                <Check className="w-3.5 h-3.5" />
                Valider
              </button>
            </div>
          </div>
          <textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                if (latex.trim()) {
                  setDraft(latex);
                  setEditing(false);
                } else {
                  deleteNode();
                }
              }
            }}
            placeholder="Ex: \int_0^{+\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 outline-none focus:border-[var(--accent-primary,#6366f1)] resize-y"
          />
          {draft.trim() && (
            <div
              className="py-2 px-3 rounded bg-white/80 dark:bg-zinc-950/60 overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
          <div className="text-[10px] opacity-50">
            Ctrl + Entrée pour valider · Échap pour annuler
          </div>
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const MathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-latex') || element.textContent?.replace(/^\$|\$$/g, '') || '',
        renderHTML: (attributes) => ({
          'data-latex': attributes.latex,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="math-inline"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'math-inline' }), `$${HTMLAttributes['data-latex'] || ''}$`];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathInlineView);
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\$([^$\s][^$]*?)\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1]?.trim();
          if (!latex) return;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        },
      }),
    ];
  },
});

export const MathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-latex') || '',
        renderHTML: (attributes) => ({
          'data-latex': attributes.latex,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="math-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'math-block' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockView);
  },

  addInputRules() {
    return [
      new InputRule({
        find: /^\$\$\s$/,
        handler: ({ state, range }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex: '' }));
        },
      }),
    ];
  },
});
