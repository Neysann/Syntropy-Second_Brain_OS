'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Folder,
  FolderPlus,
  FileText,
  PenTool,
  LayoutGrid,
  List,
  MoreVertical,
  Pin,
  FolderInput,
  Trash2,
  Pencil,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Check,
  X,
  UploadCloud,
  LayoutTemplate,
  FileCode,
  ArrowUpDown,
} from 'lucide-react';
import type { Note, NoteFolder } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import {
  LibrarySmartFilter,
  LibraryViewMode,
  NoteSortOption,
  buildFolderTree,
  flattenFolderTree,
  formatRelativeDate,
  getFolderDescendantIds,
  getFolderEmoji,
  getFolderPath,
  sortNotes,
  stripMarkdownPreview,
} from '@/lib/notes/folderUtils';

interface NotesLibraryViewProps {
  notes: Note[];
  folders: NoteFolder[];
  currentFolderId: string | null;
  onChangeFolder: (folderId: string | null) => void;
  onOpenNote: (noteId: string) => void;
  onQuickCreateTextNote: () => void;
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
  onQuickCreateTextNote,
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
  const [sortBy, setSortBy] = useState<NoteSortOption>('pinned_first');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('list');
  const [isDraggingExternalFile, setIsDraggingExternalFile] = useState(false);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement>(null);

  const [openFolderMenuId, setOpenFolderMenuId] = useState<string | null>(null);
  const [openNoteMenuId, setOpenNoteMenuId] = useState<string | null>(null);
  const [moveSubmenuNoteId, setMoveSubmenuNoteId] = useState<string | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
      const target = e.target as HTMLElement;
      if (!target.closest('[data-menu-root]')) {
        setOpenFolderMenuId(null);
        setOpenNoteMenuId(null);
        setMoveSubmenuNoteId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const folderIdSet = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);
  const flattenedFolders = useMemo(() => flattenFolderTree(buildFolderTree(folders)), [folders]);
  const isFiltering = searchQuery.trim().length > 0 || smartFilter !== 'all';

  const folderPath = useMemo(
    () => (currentFolderId ? getFolderPath(currentFolderId, folders) : []),
    [currentFolderId, folders]
  );

  const visibleFolders = useMemo(() => {
    if (isFiltering) return [];
    return folders
      .filter((f) => (currentFolderId ? f.parentId === currentFolderId : !f.parentId))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  }, [folders, currentFolderId, isFiltering]);

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of folders) {
      const descendants = getFolderDescendantIds(f.id, folders);
      map.set(f.id, notes.filter((n) => n.folderId && descendants.has(n.folderId)).length);
    }
    return map;
  }, [folders, notes]);

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = notes.filter((note) => {
      if (smartFilter === 'pinned' && !note.isPinned) return false;
      if (smartFilter === 'ink' && note.format !== 'ink') return false;
      if (smartFilter === 'unassigned' && note.folderId && folderIdSet.has(note.folderId)) return false;

      if (!isFiltering && currentFolderId) {
        if (note.folderId !== currentFolderId) return false;
      }

      if (q) {
        const matchTitle = (note.title || '').toLowerCase().includes(q);
        const matchContent = (note.content || '').toLowerCase().includes(q);
        const matchFolder =
          note.folderId &&
          folders.find((f) => f.id === note.folderId)?.name.toLowerCase().includes(q);
        if (!matchTitle && !matchContent && !matchFolder) return false;
      }
      return true;
    });
    return sortNotes(filtered, sortBy);
  }, [notes, folders, folderIdSet, currentFolderId, smartFilter, searchQuery, sortBy, isFiltering]);

  const handleDropOnFolder = (e: React.DragEvent, targetFolderId: string | undefined) => {
    const noteId = e.dataTransfer.getData('text/syntropy-note-id');
    setDragOverTargetId(null);
    if (noteId) {
      e.preventDefault();
      e.stopPropagation();
      onMoveNoteToFolder(noteId, targetFolderId);
    }
  };

  const renderNoteMenu = (note: Note) => {
    const isOpen = openNoteMenuId === note.id;
    const isMoving = moveSubmenuNoteId === note.id;
    return (
      <div className="relative flex-shrink-0" data-menu-root onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => {
            if (isOpen) {
              setOpenNoteMenuId(null);
              setMoveSubmenuNoteId(null);
            } else {
              setOpenFolderMenuId(null);
              setOpenNoteMenuId(note.id);
              setMoveSubmenuNoteId(null);
            }
          }}
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            isDark ? 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800' : 'text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100'
          }`}
          aria-label="Actions du document"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {isOpen && (
          <div
            className={`absolute right-0 top-full mt-1 w-52 rounded-lg border shadow-xl p-1 z-50 ${
              isDark ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
            }`}
          >
            {!isMoving ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpenNoteMenuId(null);
                    onTogglePinNote(note);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5 opacity-70" />
                  <span>{note.isPinned ? 'Désépingler' : 'Épingler'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMoveSubmenuNoteId(note.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <FolderInput className="w-3.5 h-3.5 opacity-70" />
                  <span>Déplacer vers…</span>
                </button>
                <div className={`my-1 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200'}`} />
                <button
                  type="button"
                  onClick={() => {
                    setOpenNoteMenuId(null);
                    onDeleteNote(note.id);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer</span>
                </button>
              </>
            ) : (
              <div className="max-h-56 overflow-y-auto scrollbar-thin">
                <button
                  type="button"
                  onClick={() => setMoveSubmenuNoteId(null)}
                  className={`w-full flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold mb-1 cursor-pointer opacity-70 ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Choisir un dossier</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenNoteMenuId(null);
                    onMoveNoteToFolder(note.id, undefined);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <span>Sans dossier</span>
                  {!note.folderId && <Check className="w-3.5 h-3.5" />}
                </button>
                {flattenedFolders.map((f) => {
                  const emoji = getFolderEmoji(f.icon);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setOpenNoteMenuId(null);
                        onMoveNoteToFolder(note.id, f.id);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                        isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                      }`}
                      style={{ paddingLeft: `${10 + f.level * 12}px` }}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {emoji ? (
                          <span>{emoji}</span>
                        ) : (
                          <Folder className="w-3.5 h-3.5 flex-shrink-0" style={{ color: f.color || '#6366f1' }} />
                        )}
                        <span className="truncate">{f.name}</span>
                      </span>
                      {note.folderId === f.id && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const tabItems: { id: LibrarySmartFilter; label: string }[] = [
    { id: 'all', label: 'Tous' },
    { id: 'pinned', label: 'Épinglés' },
    { id: 'unassigned', label: 'Sans dossier' },
    { id: 'ink', label: 'Manuscrits' },
  ];

  return (
    <div
      className={`relative flex flex-col h-full w-full overflow-hidden ${
        isDark ? 'bg-[#0e0e11] text-zinc-100' : 'bg-[#f8f9fa] text-zinc-900'
      }`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDraggingExternalFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingExternalFile(false);
        }
      }}
      onDrop={(e) => {
        setIsDraggingExternalFile(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          onImportFiles(Array.from(e.dataTransfer.files));
        }
      }}
    >
      {/* Overlay import fichier */}
      {isDraggingExternalFile && (
        <div
          className={`absolute inset-0 z-50 flex flex-col items-center justify-center border-2 border-dashed backdrop-blur-xs ${
            isDark ? 'bg-zinc-950/85 border-zinc-500' : 'bg-white/90 border-zinc-400'
          }`}
        >
          <UploadCloud className="w-10 h-10 mb-2 opacity-70" />
          <p className="text-sm font-semibold">Déposer pour importer (.md, PDF, image, Office)</p>
        </div>
      )}

      {/* En-tête minimaliste style Google Docs */}
      <header
        className={`flex-shrink-0 border-b px-4 sm:px-8 h-16 flex items-center justify-between gap-4 ${
          isDark ? 'bg-[#121216] border-zinc-800/80' : 'bg-white border-zinc-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-lg font-semibold tracking-tight flex-shrink-0">Notes</h1>
          <span className={`text-xs hidden sm:inline ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {notes.length} document{notes.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Barre de recherche centrale sobre */}
        <div
          className={`flex-1 max-w-md flex items-center gap-2 px-3.5 py-2 rounded-full text-sm transition-colors ${
            isDark
              ? 'bg-zinc-900 text-zinc-100 focus-within:ring-1 focus-within:ring-zinc-600'
              : 'bg-[#f1f3f4] text-zinc-900 focus-within:bg-white focus-within:ring-1 focus-within:ring-zinc-300'
          }`}
        >
          <Search className="w-4 h-4 opacity-50 flex-shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher dans vos notes"
            className="w-full bg-transparent outline-none text-xs sm:text-sm placeholder:opacity-55"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="opacity-50 hover:opacity-100 cursor-pointer"
              aria-label="Effacer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Actions droites */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => onOpenCreateFolder(currentFolderId)}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isDark
                ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Dossier</span>
          </button>

          {/* Split button : clic direct = document vierge instantané */}
          <div className="relative flex items-center" ref={createMenuRef}>
            <button
              type="button"
              onClick={onQuickCreateTextNote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-l-lg text-xs font-semibold text-white cursor-pointer transition-opacity hover:opacity-92"
              style={{ backgroundColor: 'var(--accent-primary, #4f46e5)' }}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden xs:inline">Nouveau</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateMenuOpen((o) => !o)}
              className="px-2 py-2 rounded-r-lg border-l border-white/20 text-white cursor-pointer transition-opacity hover:opacity-92"
              style={{ backgroundColor: 'var(--accent-primary, #4f46e5)' }}
              aria-label="Autres options de création"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {createMenuOpen && (
              <div
                className={`absolute right-0 top-full mt-1.5 w-52 rounded-lg border shadow-xl p-1 z-50 ${
                  isDark ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onQuickCreateTextNote();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <FileText className="w-4 h-4 opacity-70" />
                  <span>Document vierge</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onOpenTemplates();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <LayoutTemplate className="w-4 h-4 opacity-70" />
                  <span>Depuis un modèle</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onImportMarkdownClick();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <FileCode className="w-4 h-4 opacity-70" />
                  <span>Importer .md</span>
                </button>
                <div className={`my-1 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200'}`} />
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onOpenCreateNote();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                  }`}
                >
                  <PenTool className="w-4 h-4 opacity-70" />
                  <span>Note manuscrite / options…</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Contenu centré calme */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 scrollbar-thin">
        <div className="max-w-5xl mx-auto space-y-7">
          {/* Fil d'Ariane sobre */}
          {folderPath.length > 0 && !isFiltering && (
            <nav className="flex items-center gap-1 text-sm">
              <button
                type="button"
                onClick={() => onChangeFolder(null)}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('text/syntropy-note-id')) {
                    e.preventDefault();
                    setDragOverTargetId('__root__');
                  }
                }}
                onDragLeave={() => setDragOverTargetId(null)}
                onDrop={(e) => handleDropOnFolder(e, undefined)}
                className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                  dragOverTargetId === '__root__'
                    ? 'bg-[var(--accent-subtle,rgba(99,102,241,0.16))]'
                    : isDark
                    ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                    : 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900'
                }`}
              >
                Notes
              </button>
              {folderPath.map((f, idx) => {
                const isLast = idx === folderPath.length - 1;
                return (
                  <React.Fragment key={f.id}>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                    <button
                      type="button"
                      onClick={() => onChangeFolder(f.id)}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes('text/syntropy-note-id')) {
                          e.preventDefault();
                          setDragOverTargetId(f.id);
                        }
                      }}
                      onDragLeave={() => setDragOverTargetId(null)}
                      onDrop={(e) => handleDropOnFolder(e, f.id)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-colors truncate max-w-[200px] ${
                        dragOverTargetId === f.id
                          ? 'bg-[var(--accent-subtle,rgba(99,102,241,0.16))]'
                          : isLast
                          ? 'font-semibold'
                          : isDark
                          ? 'text-zinc-400 hover:bg-zinc-800'
                          : 'text-zinc-500 hover:bg-zinc-200/70'
                      }`}
                    >
                      {(() => {
                        const emoji = getFolderEmoji(f.icon);
                        return emoji ? (
                          <span>{emoji}</span>
                        ) : (
                          <Folder className="w-3.5 h-3.5 flex-shrink-0" style={{ color: f.color || '#6366f1' }} />
                        );
                      })()}
                      <span className="truncate">{f.name}</span>
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          )}

          {/* Dossiers mis en avant */}
          {visibleFolders.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className={`text-sm font-semibold tracking-tight ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                    {currentFolderId ? 'Sous-dossiers' : 'Dossiers'}
                  </h2>
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                      isDark ? 'bg-zinc-800/80 text-zinc-400' : 'bg-zinc-200/70 text-zinc-600'
                    }`}
                  >
                    {visibleFolders.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCreateFolder(currentFolderId)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isDark
                      ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                      : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                  }`}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Nouveau dossier</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {visibleFolders.map((folder) => {
                  const isOver = dragOverTargetId === folder.id;
                  const count = folderCounts.get(folder.id) || 0;
                  const subCount = folders.filter((sf) => sf.parentId === folder.id).length;
                  const folderColor = folder.color || (isDark ? '#818cf8' : '#4f46e5');
                  const emoji = getFolderEmoji(folder.icon);
                  return (
                    <div
                      key={folder.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSmartFilter('all');
                        onChangeFolder(folder.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSmartFilter('all');
                          onChangeFolder(folder.id);
                        }
                      }}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes('text/syntropy-note-id')) {
                          e.preventDefault();
                          setDragOverTargetId(folder.id);
                        }
                      }}
                      onDragLeave={() => setDragOverTargetId(null)}
                      onDrop={(e) => handleDropOnFolder(e, folder.id)}
                      className={`group flex items-center justify-between gap-3 p-4 rounded-xl border transition-all cursor-pointer select-none ${
                        isOver
                          ? 'scale-[1.01] border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.1))]'
                          : isDark
                          ? 'bg-[#16161c] border-zinc-800 hover:bg-[#1c1c24] hover:border-zinc-700'
                          : 'bg-white border-zinc-200 hover:border-zinc-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 border transition-transform group-hover:scale-105"
                          style={{
                            backgroundColor: `${folderColor}1a`,
                            borderColor: `${folderColor}38`,
                            color: folderColor,
                          }}
                        >
                          {emoji ? (
                            <span className="text-2xl leading-none">{emoji}</span>
                          ) : (
                            <Folder className="w-6 h-6" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[15px] font-semibold truncate">{folder.name}</div>
                          <div className={`text-xs mt-0.5 flex items-center gap-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                            <span>
                              {count} document{count > 1 ? 's' : ''}
                            </span>
                            {subCount > 0 && (
                              <>
                                <span className="opacity-40">·</span>
                                <span>
                                  {subCount} sous-dossier{subCount > 1 ? 's' : ''}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="relative flex-shrink-0" data-menu-root onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenNoteMenuId(null);
                            setOpenFolderMenuId(openFolderMenuId === folder.id ? null : folder.id);
                          }}
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            isDark ? 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700/60' : 'text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/70'
                          }`}
                          aria-label={`Actions pour ${folder.name}`}
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                        {openFolderMenuId === folder.id && (
                          <div
                            className={`absolute right-0 top-full mt-1 w-44 rounded-lg border shadow-xl p-1 z-50 ${
                              isDark ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenFolderMenuId(null);
                                onOpenCreateFolder(folder.id);
                              }}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                                isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                              }`}
                            >
                              <FolderPlus className="w-3.5 h-3.5 opacity-70" />
                              <span>Sous-dossier</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenFolderMenuId(null);
                                onEditFolder(folder);
                              }}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                                isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5 opacity-70" />
                              <span>Renommer / Icône</span>
                            </button>
                            <div className={`my-1 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200'}`} />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenFolderMenuId(null);
                                onDeleteFolder(folder);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Barre onglets + tri + bascule Liste / Miniatures A4 */}
          <section className="space-y-3">
            <div
              className={`flex items-center justify-between gap-3 border-b ${
                isDark ? 'border-zinc-800/80' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-center gap-4 overflow-x-auto scrollbar-none">
                {tabItems.map((tab) => {
                  const active = smartFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSmartFilter(tab.id)}
                      className={`pb-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-primary,#6366f1)]'
                          : isDark
                          ? 'border-transparent text-zinc-400 hover:text-zinc-200'
                          : 'border-transparent text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pb-2 flex-shrink-0">
                <div className={`hidden sm:flex items-center gap-1 text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as NoteSortOption)}
                    className="bg-transparent outline-none cursor-pointer text-xs"
                    aria-label="Trier"
                  >
                    <option value="pinned_first" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Épinglés</option>
                    <option value="updated_desc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Récents</option>
                    <option value="created_desc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Création</option>
                    <option value="title_asc" className={isDark ? 'bg-zinc-900' : 'bg-white'}>Titre A–Z</option>
                  </select>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                      viewMode === 'list'
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-zinc-200 text-zinc-900'
                        : 'opacity-50 hover:opacity-100'
                    }`}
                    title="Vue liste"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                      viewMode === 'grid'
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-zinc-200 text-zinc-900'
                        : 'opacity-50 hover:opacity-100'
                    }`}
                    title="Vue miniatures A4"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* État vide */}
            {visibleNotes.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  {isFiltering ? 'Aucun document ne correspond.' : 'Aucun document ici pour le moment.'}
                </p>
                {!isFiltering && (
                  <button
                    type="button"
                    onClick={onQuickCreateTextNote}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary, #4f46e5)' }}
                  >
                    <Plus className="w-4 h-4" />
                    Créer un document
                  </button>
                )}
              </div>
            ) : viewMode === 'list' ? (
              /* Liste tabulaire sobre style Google Drive */
              <div
                className={`rounded-xl border divide-y overflow-visible ${
                  isDark
                    ? 'bg-[#15151a] border-zinc-800/80 divide-zinc-800/70'
                    : 'bg-white border-zinc-200 divide-zinc-100'
                }`}
              >
                <div
                  className={`hidden sm:grid grid-cols-[1fr_160px_120px_36px] gap-4 px-4 py-2 text-[11px] font-medium ${
                    isDark ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  <span>Titre</span>
                  <span>Dossier</span>
                  <span className="text-right">Modifié</span>
                  <span />
                </div>

                {visibleNotes.map((note) => {
                  const isInk = note.format === 'ink';
                  const noteFolder = folders.find((f) => f.id === note.folderId);
                  return (
                    <div
                      key={note.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/syntropy-note-id', note.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onOpenNote(note.id)}
                      className={`grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_160px_120px_36px] items-center gap-3 sm:gap-4 px-4 py-3 cursor-pointer transition-colors ${
                        isDark ? 'hover:bg-zinc-800/45' : 'hover:bg-zinc-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isInk ? (
                          <PenTool className="w-4 h-4 opacity-60 flex-shrink-0" />
                        ) : (
                          <FileText
                            className="w-4 h-4 flex-shrink-0"
                            style={{ color: isDark ? '#93c5fd' : '#2563eb' }}
                          />
                        )}
                        <span className="text-sm font-medium truncate">
                          {note.title || 'Document sans titre'}
                        </span>
                        {note.isPinned && (
                          <Pin className="w-3 h-3 text-amber-400 flex-shrink-0" />
                        )}
                      </div>

                      <div className={`hidden sm:flex items-center gap-1.5 text-xs truncate ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                        {noteFolder ? (
                          <>
                            {getFolderEmoji(noteFolder.icon) ? (
                              <span>{getFolderEmoji(noteFolder.icon)}</span>
                            ) : (
                              <Folder
                                className="w-3.5 h-3.5 flex-shrink-0"
                                style={{ color: noteFolder.color || '#6366f1' }}
                              />
                            )}
                            <span className="truncate">{noteFolder.name}</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </div>

                      <div className={`hidden sm:block text-xs text-right ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        {formatRelativeDate(note.updatedAt)}
                      </div>

                      {renderNoteMenu(note)}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Grille de miniatures A4 style Google Docs */
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {visibleNotes.map((note) => {
                  const isInk = note.format === 'ink';
                  const excerpt = stripMarkdownPreview(note.content);
                  const noteFolder = folders.find((f) => f.id === note.folderId);
                  return (
                    <div
                      key={note.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/syntropy-note-id', note.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onOpenNote(note.id)}
                      className={`group rounded-lg border overflow-hidden cursor-pointer transition-all ${
                        isDark
                          ? 'bg-[#15151a] border-zinc-800 hover:border-zinc-600'
                          : 'bg-white border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {/* Miniature feuille A4 */}
                      <div
                        className={`h-40 p-4 border-b overflow-hidden ${
                          isDark ? 'bg-[#18181d] border-zinc-800 text-zinc-400' : 'bg-white border-zinc-100 text-zinc-500'
                        }`}
                      >
                        {isInk ? (
                          <div className="h-full flex items-center justify-center opacity-40">
                            <PenTool className="w-7 h-7" />
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <div className={`text-[11px] font-bold truncate ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                              {note.title || 'Sans titre'}
                            </div>
                            <p className="text-[10px] leading-relaxed line-clamp-6 opacity-75">
                              {excerpt || 'Document vierge'}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium truncate">
                              {note.title || 'Document sans titre'}
                            </span>
                            {note.isPinned && <Pin className="w-2.5 h-2.5 text-amber-400 flex-shrink-0" />}
                          </div>
                          <div className={`text-[10px] truncate mt-0.5 ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
                            {noteFolder ? `${noteFolder.name} · ` : ''}
                            {formatRelativeDate(note.updatedAt)}
                          </div>
                        </div>
                        {renderNoteMenu(note)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default NotesLibraryView;
