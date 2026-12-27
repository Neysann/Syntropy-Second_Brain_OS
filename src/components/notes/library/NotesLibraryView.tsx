'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  FolderPlus,
  LayoutGrid,
  List,
  Pin,
  PenTool,
  FileText,
  Tag,
  X,
  ChevronRight,
  Home,
  ArrowUpDown,
  UploadCloud,
  LayoutTemplate,
  FileCode,
  Folder,
} from 'lucide-react';
import type { Note, NoteFolder } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import {
  LibrarySmartFilter,
  LibraryViewMode,
  NoteSortOption,
  getFolderDescendantIds,
  getFolderPath,
  sortNotes,
} from '@/lib/notes/folderUtils';
import FolderCard from './FolderCard';
import NoteCard from './NoteCard';

interface NotesLibraryViewProps {
  notes: Note[];
  folders: NoteFolder[];
  currentFolderId: string | null;
  onChangeFolder: (folderId: string | null) => void;
  onOpenNote: (noteId: string) => void;
  onOpenCreateNote: () => void;
  onOpenCreateFolder: (parentId: string | null) => void;
  onEditFolder: (folder: NoteFolder) => void;
  onDeleteFolder: (folder: NoteFolder) => void;
  onOpenTemplates: () => void;
  onImportMarkdownClick: () => void;
  onImportFiles: (files: File[]) => void;
  onTogglePinNote: (note: Note) => void;
  onMoveNoteToFolder: (noteId: string, targetFolderId: string | undefined) => void;
  onDeleteNote: (noteId: string) => void;
}

export const NotesLibraryView: React.FC<NotesLibraryViewProps> = ({
  notes,
  folders,
  currentFolderId,
  onChangeFolder,
  onOpenNote,
  onOpenCreateNote,
  onOpenCreateFolder,
  onEditFolder,
  onDeleteFolder,
  onOpenTemplates,
  onImportMarkdownClick,
  onImportFiles,
  onTogglePinNote,
  onMoveNoteToFolder,
  onDeleteNote,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [searchQuery, setSearchQuery] = useState('');
  const [smartFilter, setSmartFilter] = useState<LibrarySmartFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<NoteSortOption>('pinned_first');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');
  const [isDraggingExternalFile, setIsDraggingExternalFile] = useState(false);
  const [dragOverCrumbId, setDragOverCrumbId] = useState<string | null>(null);

  const isSearchingOrSpecialFilter =
    searchQuery.trim().length > 0 || smartFilter !== 'all' || selectedTag !== null;

  const folderPath = useMemo(
    () => (currentFolderId ? getFolderPath(currentFolderId, folders) : []),
    [currentFolderId, folders]
  );

  const folderIdSet = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);

  // Compteurs globaux
  const pinnedCount = useMemo(() => notes.filter((n) => n.isPinned).length, [notes]);
  const inkCount = useMemo(() => notes.filter((n) => n.format === 'ink').length, [notes]);
  const unassignedCount = useMemo(
    () => notes.filter((n) => !n.folderId || !folderIdSet.has(n.folderId)).length,
    [notes, folderIdSet]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      for (const t of n.tags || []) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [notes]);

  // Dossiers affichés au niveau courant
  const visibleFolders = useMemo(() => {
    if (isSearchingOrSpecialFilter) return [];
    return folders
      .filter((f) => (currentFolderId ? f.parentId === currentFolderId : !f.parentId))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  }, [folders, currentFolderId, isSearchingOrSpecialFilter]);

  // Comptage récursif des notes / sous-dossiers par dossier
  const folderStats = useMemo(() => {
    const map = new Map<string, { noteCount: number; subfolderCount: number }>();
    for (const f of folders) {
      const descendants = getFolderDescendantIds(f.id, folders);
      const noteCount = notes.filter((n) => n.folderId && descendants.has(n.folderId)).length;
      const subfolderCount = folders.filter((sf) => sf.parentId === f.id).length;
      map.set(f.id, { noteCount, subfolderCount });
    }
    return map;
  }, [folders, notes]);

  // Notes affichées
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = notes.filter((note) => {
      // Filtres rapides globaux
      if (smartFilter === 'pinned' && !note.isPinned) return false;
      if (smartFilter === 'ink' && note.format !== 'ink') return false;
      if (smartFilter === 'unassigned' && note.folderId && folderIdSet.has(note.folderId)) return false;

      // Filtrage par dossier courant quand on navigue normalement
      if (!isSearchingOrSpecialFilter) {
        if (currentFolderId) {
          if (note.folderId !== currentFolderId) return false;
        } else {
          // À la racine, montrer les notes sans dossier (ou dont le dossier n'existe plus)
          if (folders.length > 0 && note.folderId && folderIdSet.has(note.folderId)) return false;
        }
      } else if (currentFolderId && smartFilter === 'all' && !q && !selectedTag) {
        const descendants = getFolderDescendantIds(currentFolderId, folders);
        if (!note.folderId || !descendants.has(note.folderId)) return false;
      }

      if (selectedTag && !note.tags?.includes(selectedTag)) return false;

      if (q) {
        const matchTitle = (note.title || '').toLowerCase().includes(q);
        const matchContent = (note.content || '').toLowerCase().includes(q);
        const matchTag = note.tags?.some((t) => t.toLowerCase().includes(q));
        const matchAtt = note.attachments?.some((a) => a.name.toLowerCase().includes(q));
        const matchFolder =
          note.folderId &&
          folders
            .find((f) => f.id === note.folderId)
            ?.name.toLowerCase()
            .includes(q);
        if (!matchTitle && !matchContent && !matchTag && !matchAtt && !matchFolder) return false;
      }

      return true;
    });

    return sortNotes(filtered, sortBy);
  }, [
    notes,
    folders,
    currentFolderId,
    smartFilter,
    selectedTag,
    searchQuery,
    sortBy,
    isSearchingOrSpecialFilter,
  ]);

  // Notes récentes globales affichées à la racine uniquement pour accès instantané
  const recentNotesAtRoot = useMemo(() => {
    if (currentFolderId || isSearchingOrSpecialFilter || folders.length === 0) return [];
    return sortNotes(notes, 'updated_desc').slice(0, 6);
  }, [notes, currentFolderId, isSearchingOrSpecialFilter, folders.length]);

  const handleExternalDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setIsDraggingExternalFile(true);
    }
  };

  const handleExternalDrop = (e: React.DragEvent) => {
    setIsDraggingExternalFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      onImportFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleCrumbDragOver = (e: React.DragEvent, crumbKey: string) => {
    if (e.dataTransfer.types.includes('text/syntropy-note-id')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOverCrumbId(crumbKey);
    }
  };

  const handleCrumbDrop = (e: React.DragEvent, targetFolderId: string | undefined) => {
    const noteId = e.dataTransfer.getData('text/syntropy-note-id');
    setDragOverCrumbId(null);
    if (noteId) {
      e.preventDefault();
      onMoveNoteToFolder(noteId, targetFolderId);
    }
  };

  const currentFolder = currentFolderId ? folders.find((f) => f.id === currentFolderId) : null;

  return (
    <div
      className="relative flex flex-col h-full w-full overflow-hidden"
      onDragOver={handleExternalDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingExternalFile(false);
        }
      }}
      onDrop={handleExternalDrop}
    >
      {/* Overlay Drag & Drop externe */}
      {isDraggingExternalFile && (
        <div
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 text-center backdrop-blur-sm border-2 border-dashed animate-in fade-in duration-150"
          style={{
            borderColor: 'var(--accent-primary, #6366f1)',
            backgroundColor: isDark ? 'rgba(9,9,11,0.82)' : 'rgba(255,255,255,0.86)',
          }}
        >
          <UploadCloud
            className="w-12 h-12 mb-3 animate-bounce"
            style={{ color: 'var(--accent-primary, #6366f1)' }}
          />
          <h3 className="text-base font-bold">Déposez vos fichiers pour les importer</h3>
          <p className={`text-xs mt-1 max-w-sm ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            Markdown (.md), PDF, Word, Excel, PowerPoint ou images — ajoutés dans{' '}
            <strong>{currentFolder ? currentFolder.name : 'Sans dossier'}</strong>.
          </p>
        </div>
      )}

      {/* En-tête Bibliothèque */}
      <header
        className={`flex-shrink-0 border-b px-4 sm:px-6 lg:px-8 py-4 space-y-3.5 ${
          isDark
            ? 'glass-surface border-zinc-800/80'
            : 'glass-surface border-zinc-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Titre & compteur */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border"
              style={{
                backgroundColor: 'var(--accent-subtle, rgba(99,102,241,0.12))',
                borderColor: 'color-mix(in srgb, var(--accent-primary, #6366f1) 30%, transparent)',
                color: 'var(--accent-text, #818cf8)',
              }}
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                  {currentFolder ? (
                    <span className="flex items-center gap-2 truncate">
                      {currentFolder.icon && <span>{currentFolder.icon}</span>}
                      <span className="truncate">{currentFolder.name}</span>
                    </span>
                  ) : (
                    'Notes'
                  )}
                </h1>
                <span
                  className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                    isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {notes.length}
                </span>
              </div>
              <p className={`text-xs truncate ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {currentFolder
                  ? `${folderStats.get(currentFolder.id)?.noteCount || 0} note(s) dans ce dossier`
                  : `${folders.length} dossier(s) • Texte Markdown/LaTeX & Manuscrit au stylet`}
              </p>
            </div>
          </div>

          {/* Actions principales */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onOpenTemplates}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
              title="Modèles de notes"
            >
              <LayoutTemplate className="w-3.5 h-3.5 text-[var(--accent-text,#818cf8)]" />
              <span>Modèles</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCreateFolder(currentFolderId)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-zinc-800 bg-zinc-900/60 text-zinc-200 hover:bg-zinc-800'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
              title="Créer un dossier"
            >
              <FolderPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-text, #818cf8)' }} />
              <span className="hidden xs:inline">Dossier</span>
            </button>

            <button
              type="button"
              onClick={onOpenCreateNote}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle note</span>
            </button>
          </div>
        </div>

        {/* Barre recherche + filtres rapides + tri + vue */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Recherche */}
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs flex-1 max-w-md transition-colors ${
              isDark
                ? 'bg-zinc-950/60 border-zinc-800 focus-within:border-[var(--accent-primary,#6366f1)]'
                : 'bg-white border-zinc-200 focus-within:border-[var(--accent-primary,#6366f1)]'
            }`}
          >
            <Search className={`w-4 h-4 flex-shrink-0 ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par titre, contenu, tag, dossier…"
              className={`w-full bg-transparent outline-none ${
                isDark ? 'text-zinc-100 placeholder:text-zinc-500' : 'text-zinc-900 placeholder:text-zinc-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                aria-label="Effacer la recherche"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 flex-1 min-w-0 flex-wrap sm:flex-nowrap">
            {/* Vues rapides */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
              {(
                [
                  { id: 'all', label: 'Toutes', icon: BookOpen, count: notes.length },
                  { id: 'pinned', label: 'Épinglées', icon: Pin, count: pinnedCount },
                  { id: 'ink', label: 'Manuscrites', icon: PenTool, count: inkCount },
                  { id: 'unassigned', label: 'Sans dossier', icon: FileText, count: unassignedCount },
                ] as { id: LibrarySmartFilter; label: string; icon: React.ElementType; count: number }[]
              ).map((item) => {
                const Icon = item.icon;
                const active = smartFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSmartFilter(item.id);
                      if (item.id !== 'all') setSelectedTag(null);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : isDark
                        ? 'bg-zinc-900/50 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                        : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--accent-primary, #6366f1)' }
                        : undefined
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    <span className={`text-[10px] font-mono ${active ? 'opacity-90' : 'opacity-50'}`}>
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tri + Grille/Liste */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${
                  isDark
                    ? 'bg-zinc-900/60 border-zinc-800 text-zinc-300'
                    : 'bg-white border-zinc-200 text-zinc-700'
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as NoteSortOption)}
                  className={`bg-transparent outline-none cursor-pointer text-xs font-medium ${
                    isDark ? 'text-zinc-200' : 'text-zinc-700'
                  }`}
                  aria-label="Trier les notes"
                >
                  <option value="pinned_first" className={isDark ? 'bg-zinc-900' : 'bg-white'}>
                    Épinglées d&apos;abord
                  </option>
                  <option value="updated_desc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>
                    Modifiées récemment
                  </option>
                  <option value="created_desc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>
                    Créées récemment
                  </option>
                  <option value="title_asc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>
                    Titre (A–Z)
                  </option>
                </select>
              </div>

              <div
                className={`flex items-center p-0.5 rounded-xl border ${
                  isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-zinc-100 border-zinc-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? isDark
                        ? 'bg-zinc-700 text-white'
                        : 'bg-white text-zinc-900 shadow-xs'
                      : isDark
                      ? 'text-zinc-400 hover:text-zinc-200'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                  title="Vue grille"
                  aria-label="Vue grille"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? isDark
                        ? 'bg-zinc-700 text-white'
                        : 'bg-white text-zinc-900 shadow-xs'
                      : isDark
                      ? 'text-zinc-400 hover:text-zinc-200'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                  title="Vue liste"
                  aria-label="Vue liste"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tags */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <Tag className={`w-3.5 h-3.5 flex-shrink-0 mr-0.5 ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`} />
            {allTags.slice(0, 14).map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(active ? null : tag)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.14))] text-[var(--accent-text,#818cf8)]'
                      : isDark
                      ? 'border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:text-zinc-200'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="text-[11px] text-[var(--accent-text,#818cf8)] hover:underline whitespace-nowrap ml-1 cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>
        )}
      </header>

      {/* Contenu principal scrollable */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 space-y-7 scrollbar-thin">
        {/* Fil d'Ariane interactif (cibles de glisser-déposer pour remonter une note) */}
        {folderPath.length > 0 && !isSearchingOrSpecialFilter && (
          <nav
            aria-label="Fil d'Ariane des dossiers"
            className="flex items-center gap-1.5 flex-wrap text-xs"
          >
            <button
              type="button"
              onClick={() => onChangeFolder(null)}
              onDragOver={(e) => handleCrumbDragOver(e, '__root__')}
              onDragLeave={() => setDragOverCrumbId(null)}
              onDrop={(e) => handleCrumbDrop(e, undefined)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                dragOverCrumbId === '__root__'
                  ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.15))]'
                  : isDark
                  ? 'border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Bibliothèque</span>
            </button>

            {folderPath.map((f, idx) => {
              const isLast = idx === folderPath.length - 1;
              return (
                <React.Fragment key={f.id}>
                  <ChevronRight className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-600' : 'text-zinc-400'}`} />
                  <button
                    type="button"
                    onClick={() => onChangeFolder(f.id)}
                    onDragOver={(e) => handleCrumbDragOver(e, f.id)}
                    onDragLeave={() => setDragOverCrumbId(null)}
                    onDrop={(e) => handleCrumbDrop(e, f.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                      dragOverCrumbId === f.id
                        ? 'border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.15))]'
                        : isLast
                        ? isDark
                          ? 'border-zinc-700 bg-zinc-800/80 text-white font-semibold'
                          : 'border-zinc-300 bg-zinc-100 text-zinc-900 font-semibold'
                        : isDark
                        ? 'border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {f.icon ? (
                      <span>{f.icon}</span>
                    ) : (
                      <Folder className="w-3.5 h-3.5" style={{ color: f.color || '#6366f1' }} />
                    )}
                    <span className="max-w-[160px] truncate">{f.name}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        )}

        {/* Section Dossiers */}
        {visibleFolders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {currentFolder ? 'Sous-dossiers' : 'Dossiers'} ({visibleFolders.length})
              </h2>
              <span className={`hidden sm:inline text-[11px] ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Glissez une note sur un dossier pour la déplacer
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {visibleFolders.map((folder) => {
                const st = folderStats.get(folder.id) || { noteCount: 0, subfolderCount: 0 };
                return (
                  <FolderCard
                    key={folder.id}
                    folder={folder}
                    noteCount={st.noteCount}
                    subfolderCount={st.subfolderCount}
                    onOpen={(id) => {
                      setSmartFilter('all');
                      setSelectedTag(null);
                      onChangeFolder(id);
                    }}
                    onEdit={onEditFolder}
                    onCreateSubfolder={(parentId) => onOpenCreateFolder(parentId)}
                    onDelete={onDeleteFolder}
                    onDropNote={(noteId, targetFolderId) => onMoveNoteToFolder(noteId, targetFolderId)}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Section Notes récentes (uniquement à la racine avec dossiers) */}
        {recentNotesAtRoot.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Récemment modifiées
              </h2>
            </div>
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
                  : 'space-y-2'
              }
            >
              {recentNotesAtRoot.map((note) => (
                <NoteCard
                  key={`recent-${note.id}`}
                  note={note}
                  folders={folders}
                  viewMode={viewMode}
                  showFolderBadge
                  onOpen={onOpenNote}
                  onTogglePin={onTogglePinNote}
                  onMoveToFolder={onMoveNoteToFolder}
                  onDelete={onDeleteNote}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section Notes du niveau courant / résultats filtrés */}
        {(visibleNotes.length > 0 || visibleFolders.length === 0 || isSearchingOrSpecialFilter) && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {searchQuery.trim()
                  ? `Résultats de recherche (${visibleNotes.length})`
                  : selectedTag
                  ? `Notes #${selectedTag} (${visibleNotes.length})`
                  : smartFilter === 'pinned'
                  ? `Notes épinglées (${visibleNotes.length})`
                  : smartFilter === 'ink'
                  ? `Notes manuscrites (${visibleNotes.length})`
                  : smartFilter === 'unassigned'
                  ? `Sans dossier (${visibleNotes.length})`
                  : currentFolder
                  ? `Notes (${visibleNotes.length})`
                  : folders.length > 0
                  ? `Sans dossier (${visibleNotes.length})`
                  : `Toutes les notes (${visibleNotes.length})`}
              </h2>
              {isSearchingOrSpecialFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSmartFilter('all');
                    setSelectedTag(null);
                  }}
                  className="text-xs font-medium text-[var(--accent-text,#818cf8)] hover:underline cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>

            {visibleNotes.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed py-14 px-6 text-center space-y-4 ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-900/25'
                    : 'border-zinc-300 bg-zinc-50/70'
                }`}
              >
                <div
                  className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border"
                  style={{
                    backgroundColor: 'var(--accent-subtle, rgba(99,102,241,0.1))',
                    borderColor: 'color-mix(in srgb, var(--accent-primary, #6366f1) 25%, transparent)',
                    color: 'var(--accent-text, #818cf8)',
                  }}
                >
                  <BookOpen className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold">
                    {isSearchingOrSpecialFilter
                      ? 'Aucune note ne correspond à votre filtre'
                      : currentFolder
                      ? 'Ce dossier est vide pour le moment'
                      : 'Commencez votre bibliothèque de notes'}
                  </h3>
                  <p className={`text-xs max-w-sm mx-auto ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                    {isSearchingOrSpecialFilter
                      ? 'Essayez un autre mot-clé ou réinitialisez les filtres actifs.'
                      : 'Créez une note texte, une note manuscrite au stylet, ou importez un fichier .md / PDF / Office.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={onOpenCreateNote}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nouvelle note</span>
                  </button>
                  <button
                    type="button"
                    onClick={onImportMarkdownClick}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      isDark
                        ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                        : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Importer .md</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
                    : 'space-y-2'
                }
              >
                {visibleNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    folders={folders}
                    viewMode={viewMode}
                    showFolderBadge={isSearchingOrSpecialFilter || !currentFolderId}
                    onOpen={onOpenNote}
                    onTogglePin={onTogglePinNote}
                    onMoveToFolder={onMoveNoteToFolder}
                    onDelete={onDeleteNote}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default NotesLibraryView;
