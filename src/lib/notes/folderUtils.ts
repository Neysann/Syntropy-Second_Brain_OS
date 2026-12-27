import type { Note, NoteFolder } from '@/types';

export type NoteSortOption = 'updated_desc' | 'created_desc' | 'title_asc' | 'pinned_first';
export type LibraryViewMode = 'grid' | 'list';
export type LibrarySmartFilter = 'all' | 'pinned' | 'ink' | 'unassigned';

export const FOLDER_COLORS = [
  { name: 'Indigo', color: '#6366f1' },
  { name: 'Violet', color: '#8b5cf6' },
  { name: 'Rose', color: '#ec4899' },
  { name: 'Émeraude', color: '#10b981' },
  { name: 'Ambre', color: '#f59e0b' },
  { name: 'Cyan', color: '#06b6d4' },
  { name: 'Bleu', color: '#3b82f6' },
  { name: 'Corail', color: '#ef4444' },
];

export const FOLDER_ICONS = [
  '📁', '📚', '🎓', '💡', '🚀', '🔬', '🧮', '💻',
  '✍️', '🧠', '🎨', '📊', '📋', '🗂️', '⭐', '🔖',
];

/**
 * Retourne l'emoji personnalisé d'un dossier, ou null si la valeur est absente
 * ou correspond à un ancien nom d'icône Lucide stocké en texte (ex: "Folder").
 */
export function getFolderEmoji(icon?: string | null): string | null {
  if (!icon) return null;
  const trimmed = icon.trim();
  if (!trimmed) return null;
  // Ignorer les noms ASCII d'anciennes icônes (ex: "Folder", "BookOpen", etc.)
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) return null;
  return trimmed;
}

export interface FolderTreeNode extends NoteFolder {
  children: FolderTreeNode[];
  level: number;
}

export function isRealFolderId(id: string | null | undefined): id is string {
  if (!id) return false;
  return id !== '__none__' && id !== '__pinned__' && id !== '__ink__' && id !== 'all';
}

export function getFolderDescendantIds(folderId: string, allFolders: NoteFolder[]): Set<string> {
  const result = new Set<string>([folderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of allFolders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

export function getFolderPath(folderId: string | undefined | null, allFolders: NoteFolder[]): NoteFolder[] {
  const path: NoteFolder[] = [];
  let currentId = folderId;
  const visited = new Set<string>();
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const f = allFolders.find((item) => item.id === currentId);
    if (!f) break;
    path.unshift(f);
    currentId = f.parentId || null;
  }
  return path;
}

export function buildFolderTree(allFolders: NoteFolder[]): FolderTreeNode[] {
  const map = new Map<string, FolderTreeNode>();
  const roots: FolderTreeNode[] = [];

  for (const f of allFolders) {
    map.set(f.id, { ...f, children: [], level: 0 });
  }

  for (const f of allFolders) {
    const node = map.get(f.id)!;
    if (f.parentId && map.has(f.parentId) && f.parentId !== f.id) {
      map.get(f.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortAndAssign = (nodes: FolderTreeNode[], level: number) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
    for (const n of nodes) {
      n.level = level;
      if (n.children.length > 0) {
        sortAndAssign(n.children, level + 1);
      }
    }
  };
  sortAndAssign(roots, 0);
  return roots;
}

export function flattenFolderTree(
  nodes: FolderTreeNode[]
): { id: string; name: string; level: number; color?: string; icon?: string }[] {
  const res: { id: string; name: string; level: number; color?: string; icon?: string }[] = [];
  const traverse = (list: FolderTreeNode[]) => {
    for (const n of list) {
      res.push({ id: n.id, name: n.name, level: n.level, color: n.color, icon: n.icon });
      if (n.children.length > 0) traverse(n.children);
    }
  };
  traverse(nodes);
  return res;
}

export function sortNotes(notes: Note[], sortBy: NoteSortOption): Note[] {
  return [...notes].sort((a, b) => {
    if (sortBy === 'pinned_first') {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }
    if (sortBy === 'created_desc') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sortBy === 'title_asc') {
      return (a.title || '').localeCompare(b.title || '', 'fr', { sensitivity: 'base' });
    }
    // updated_desc
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return 'Hier';
  if (diffD < 7) return `Il y a ${diffD} j`;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function stripMarkdownPreview(content: string | undefined): string {
  if (!content) return '';
  const inkCount = (content.match(/^@@ink:[\w-]+@@$/gm) || []).length;
  const cleaned = content
    .replace(/^@@ink:[\w-]+@@$/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '[Image]')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s*/gm, '☐ ')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\$\$?([^$]+)\$\$?/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned && inkCount > 0) {
    return `${inkCount} bloc${inkCount > 1 ? 's' : ''} manuscrit${inkCount > 1 ? 's' : ''}`;
  }
  return cleaned;
}

export function countInlineInkBlocks(content: string | undefined): number {
  if (!content) return 0;
  return (content.match(/^@@ink:[\w-]+@@$/gm) || []).length;
}
