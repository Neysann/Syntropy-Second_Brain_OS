'use client';

import React from 'react';
import {
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Table as TableIcon,
  Sigma,
  Code2,
  Quote,
  Minus,
  Image as ImageIcon,
  Info,
  BookOpen,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import type { Editor } from '@tiptap/react';
import type { CalloutType } from './CalloutExtension';

export interface SlashCommandItem {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  icon: React.ElementType;
  action: (editor: Editor, onInsertImage?: () => void) => void;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'h1',
    title: 'Titre 1',
    description: 'Grand titre de section',
    keywords: ['h1', 'titre', 'heading', '1'],
    icon: Heading1,
    action: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    title: 'Titre 2',
    description: 'Sous-titre de section',
    keywords: ['h2', 'titre', 'sous-titre', 'heading', '2'],
    icon: Heading2,
    action: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    title: 'Titre 3',
    description: 'Petit titre',
    keywords: ['h3', 'titre', 'heading', '3'],
    icon: Heading3,
    action: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'bullet',
    title: 'Liste à puces',
    description: 'Liste simple à points',
    keywords: ['liste', 'puce', 'bullet', 'ul'],
    icon: List,
    action: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'ordered',
    title: 'Liste numérotée',
    description: 'Étapes numérotées',
    keywords: ['liste', 'numero', 'ordered', 'ol'],
    icon: ListOrdered,
    action: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'task',
    title: 'Cases à cocher',
    description: 'Liste de tâches interactive',
    keywords: ['tache', 'todo', 'check', 'checkbox', 'case'],
    icon: CheckSquare,
    action: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'table',
    title: 'Tableau',
    description: 'Tableau 3 × 3 éditable au clavier',
    keywords: ['tableau', 'table', 'grille', 'colonne'],
    icon: TableIcon,
    action: (editor) =>
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'math-block',
    title: 'Formule mathématique',
    description: 'Équation LaTeX centrée (KaTeX)',
    keywords: ['math', 'latex', 'equation', 'formule', 'sigma'],
    icon: Sigma,
    action: (editor) =>
      editor.chain().focus().insertContent({ type: 'mathBlock', attrs: { latex: '' } }).run(),
  },
  {
    id: 'callout-definition',
    title: 'Encadré Définition',
    description: 'Bloc vert pour une définition clé',
    keywords: ['encadre', 'definition', 'callout', 'def'],
    icon: BookOpen,
    action: (editor) => insertCallout(editor, 'definition'),
  },
  {
    id: 'callout-theorem',
    title: 'Encadré Théorème',
    description: 'Bloc violet pour un théorème ou propriété',
    keywords: ['encadre', 'theoreme', 'propriete', 'callout'],
    icon: Sparkles,
    action: (editor) => insertCallout(editor, 'theorem'),
  },
  {
    id: 'callout-note',
    title: 'Encadré Remarque',
    description: 'Bloc bleu pour une remarque',
    keywords: ['encadre', 'remarque', 'note', 'info', 'callout'],
    icon: Info,
    action: (editor) => insertCallout(editor, 'note'),
  },
  {
    id: 'callout-alert',
    title: 'Encadré Alerte',
    description: 'Bloc ambre pour un point important',
    keywords: ['encadre', 'alerte', 'attention', 'important', 'callout'],
    icon: AlertTriangle,
    action: (editor) => insertCallout(editor, 'alert'),
  },
  {
    id: 'code',
    title: 'Bloc de code',
    description: 'Code à chasse fixe',
    keywords: ['code', 'snippet', 'pre'],
    icon: Code2,
    action: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'quote',
    title: 'Citation',
    description: 'Mettre un extrait en valeur',
    keywords: ['citation', 'quote'],
    icon: Quote,
    action: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'divider',
    title: 'Séparateur',
    description: 'Ligne horizontale fine',
    keywords: ['separateur', 'ligne', 'hr'],
    icon: Minus,
    action: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'image',
    title: 'Image',
    description: 'Insérer une image depuis le disque',
    keywords: ['image', 'photo', 'img'],
    icon: ImageIcon,
    action: (_editor, onInsertImage) => onInsertImage?.(),
  },
];

function insertCallout(editor: Editor, calloutType: CalloutType) {
  editor
    .chain()
    .focus()
    .insertContent({
      type: 'callout',
      attrs: { calloutType },
      content: [{ type: 'paragraph' }],
    })
    .run();
}

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.some((kw) => kw.includes(q))
  );
}
