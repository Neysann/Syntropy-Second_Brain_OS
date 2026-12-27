'use client';

import React from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, NodeViewContent, ReactNodeViewRenderer, NodeViewProps } from '@tiptap/react';
import { Info, BookOpen, Sparkles, AlertTriangle, Trash2 } from 'lucide-react';

export type CalloutType = 'note' | 'definition' | 'theorem' | 'alert';

export const CALLOUT_META: Record<
  CalloutType,
  { label: string; icon: React.ElementType }
> = {
  note: { label: 'Remarque', icon: Info },
  definition: { label: 'Définition', icon: BookOpen },
  theorem: { label: 'Théorème', icon: Sparkles },
  alert: { label: 'Alerte', icon: AlertTriangle },
};

const CALLOUT_ORDER: CalloutType[] = ['note', 'definition', 'theorem', 'alert'];

const CalloutView: React.FC<NodeViewProps> = ({ node, updateAttributes, deleteNode }) => {
  const type = (node.attrs.calloutType as CalloutType) || 'note';
  const meta = CALLOUT_META[type] || CALLOUT_META.note;
  const Icon = meta.icon;

  const cycleType = () => {
    const idx = CALLOUT_ORDER.indexOf(type);
    const next = CALLOUT_ORDER[(idx + 1) % CALLOUT_ORDER.length];
    updateAttributes({ calloutType: next });
  };

  return (
    <NodeViewWrapper
      as="div"
      className="syntropy-callout group relative"
      data-type="callout"
      data-callout-type={type}
    >
      <div className="syntropy-callout-header justify-between" contentEditable={false}>
        <button
          type="button"
          onClick={cycleType}
          className="inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity"
          title="Cliquer pour changer le type d'encadré"
        >
          <Icon className="w-3.5 h-3.5" />
          <span>{meta.label}</span>
        </button>
        <button
          type="button"
          onClick={deleteNode}
          className="opacity-0 group-hover:opacity-70 hover:!opacity-100 p-0.5 rounded cursor-pointer transition-opacity text-current"
          title="Supprimer l'encadré"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      <NodeViewContent className="outline-none" />
    </NodeViewWrapper>
  );
};

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      calloutType: {
        default: 'note',
        parseHTML: (element) => element.getAttribute('data-callout-type') || 'note',
        renderHTML: (attributes) => ({
          'data-callout-type': attributes.calloutType,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout', class: 'syntropy-callout' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});
