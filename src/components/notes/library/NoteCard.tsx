'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  PenTool,
  Pin,
  MoreVertical,
  FolderInput,
  Trash2,
  Paperclip,
  Folder,
  Check,
  ChevronLeft,
} from 'lucide-react';
import type { Note, NoteFolder } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import {
  buildFolderTree,
  flattenFolderTree,
  formatRelativeDate,
  getFolderEmoji,
  stripMarkdownPreview,
  countInlineInkBlocks,
} from '@/lib/notes/folderUtils';

interface NoteCardProps {
  note: Note;
  folders: NoteFolder[];
  viewMode: 'grid' | 'list';
  showFolderBadge?: boolean;
  onOpen: (noteId: string) => void;
  onTogglePin: (note: Note) => void;
  onMoveToFolder: (noteId: string, folderId: string | undefined) => void;
  onDelete: (noteId: string) => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  folders,
  viewMode,
  showFolderBadge = true,
  onOpen,
  onTogglePin,
  onMoveToFolder,
  onDelete,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isInk = note.format === 'ink';

  const [menuOpen, setMenuOpen] = useState(false);
  const [showMoveList, setShowMoveList] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const noteFolder = folders.find((f) => f.id === note.folderId);
  const excerpt = stripMarkdownPreview(note.content);
  const attCount = note.attachments?.length || 0;
  const inlineInkCount = countInlineInkBlocks(note.content);
  const folderOptions = menuOpen && showMoveList ? flattenFolderTree(buildFolderTree(folders)) : [];

  useEffect(() => {
    if (!menuOpen) {
      setShowMoveList(false);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/syntropy-note-id', note.id);
    e.dataTransfer.effectAllowed = 'move';
    setIsDragging(true);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  const renderMenu = () => (
    <div
      ref={menuRef}
 className="relative flex-shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
 className={`p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
          isDark
            ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
            : 'text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100'
        }`}
        title="Options de la note"
        aria-label={`Options pour ${note.title}`}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div
 className={`absolute right-0 top-full mt-1 w-56 rounded-[var(--radius-md)] border p-1 shadow-xl z-40 animate-in fade-in zoom-in-95 duration-100 ${
            isDark
              ? 'bg-zinc-900 border-zinc-700/80 text-zinc-200'
              : 'bg-white border-zinc-200 text-zinc-800'
          }`}
        >
          {!showMoveList ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onTogglePin(note);
                }}
 className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                }`}
              >
                <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'text-amber-400' : ''}`} />
                <span>{note.isPinned ? 'Désépingler' : 'Épingler'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMoveList(true)}
 className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                }`}
              >
                <FolderInput className="w-3.5 h-3.5 text-[var(--accent-text,#818cf8)]" />
                <span>Déplacer vers…</span>
              </button>

              <div className={`my-1 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200'}`} />

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(note.id);
                }}
 className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer</span>
              </button>
            </>
          ) : (
            <div className="max-h-60 overflow-y-auto scrollbar-thin">
              <button
                type="button"
                onClick={() => setShowMoveList(false)}
 className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded-[var(--radius-sm)] text-[11px] font-semibold mb-1 cursor-pointer ${
                  isDark ? 'text-zinc-400 hover:bg-zinc-800' : 'text-zinc-500 hover:bg-zinc-100'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Choisir un dossier</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMoveToFolder(note.id, undefined);
                }}
 className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] text-xs cursor-pointer transition-colors ${
                  !note.folderId
                    ? 'bg-[var(--accent-subtle,rgba(99,102,241,0.14))] text-[var(--accent-text,#818cf8)] font-semibold'
                    : isDark
                    ? 'hover:bg-zinc-800'
                    : 'hover:bg-zinc-100'
                }`}
              >
                <span className="truncate">Sans dossier</span>
                {!note.folderId && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
              </button>

              {folderOptions.map((f) => {
                const isCurrent = note.folderId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onMoveToFolder(note.id, f.id);
                    }}
 className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] text-xs cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-[var(--accent-subtle,rgba(99,102,241,0.14))] text-[var(--accent-text,#818cf8)] font-semibold'
                        : isDark
                        ? 'hover:bg-zinc-800'
                        : 'hover:bg-zinc-100'
                    }`}
                    style={{ paddingLeft: `${10 + f.level * 12}px` }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {f.icon ? (
                        <span className="text-xs flex-shrink-0">{f.icon}</span>
                      ) : (
                        <Folder
 className="w-3 h-3 flex-shrink-0"
                          style={{ color: f.color || '#6366f1' }}
                        />
                      )}
                      <span className="truncate">{f.name}</span>
                    </div>
                    {isCurrent && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Mode Liste
  if (viewMode === 'list') {
    return (
      <div
        role="button"
        tabIndex={0}
        draggable
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={() => onOpen(note.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(note.id);
          }
        }}
 className={`group flex items-center gap-3 px-3.5 py-3 rounded-[var(--radius-md)] border transition-all cursor-pointer ${
          isDragging ? 'opacity-40 scale-[0.98]' : ''
        } ${
          isDark
            ? 'bg-zinc-900/45 border-zinc-800/80 hover:bg-zinc-900 hover:border-zinc-700'
            : 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-xs'
        }`}
      >
        <div
 className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center flex-shrink-0"
          style={{
            backgroundColor: isInk ? 'rgba(168,85,247,0.14)' : 'var(--accent-subtle, rgba(99,102,241,0.12))',
            color: isInk ? '#c084fc' : 'var(--accent-text, #818cf8)',
          }}
        >
          {isInk ? <PenTool className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {note.isPinned && <Pin className="w-3 h-3 text-amber-400 flex-shrink-0" />}
            <span className="font-semibold text-sm truncate">
              {note.title || 'Sans titre'}
            </span>
          </div>
          <div className={`text-xs truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            {isInk ? 'Note manuscrite · Syntropy Stylus' : excerpt || 'Note vide'}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
          {showFolderBadge && noteFolder && (
            <span
 className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] text-[11px] font-medium border ${
                isDark
                  ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600'
              }`}
            >
              {getFolderEmoji(noteFolder.icon) ? (
                <span>{getFolderEmoji(noteFolder.icon)}</span>
              ) : (
                <span
 className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: noteFolder.color || '#6366f1' }}
                />
              )}
              <span className="max-w-[110px] truncate">{noteFolder.name}</span>
            </span>
          )}
          {attCount > 0 && (
            <span className={`inline-flex items-center gap-1 text-[11px] ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
              <Paperclip className="w-3 h-3" />
              {attCount}
            </span>
          )}
          <span className={`text-[11px] w-20 text-right ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {formatRelativeDate(note.updatedAt)}
          </span>
        </div>

        {renderMenu()}
      </div>
    );
  }

  // Mode Grille (Goodnotes / Craft style)
  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={() => onOpen(note.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(note.id);
        }
      }}
 className={`group flex flex-col rounded-[var(--radius-md)] border overflow-hidden transition-all duration-150 cursor-pointer h-full ${
        isDragging ? 'opacity-40 scale-[0.98]' : 'hover:-translate-y-0.5'
      } ${
        isDark
          ? 'bg-zinc-900/55 border-zinc-800/90 hover:bg-zinc-900 hover:border-zinc-700 hover:shadow-lg hover:shadow-black/30'
          : 'bg-white border-zinc-200 hover:border-zinc-300 shadow-xs hover:shadow-md'
      }`}
    >
      {/* Zone d'aperçu */}
      <div
 className={`relative h-28 p-3.5 overflow-hidden border-b ${
          isDark ? 'border-zinc-800/70' : 'border-zinc-100'
        }`}
        style={
          isInk
            ? {
                backgroundColor: isDark ? '#111118' : '#faf8f5',
                backgroundImage: isDark
                  ? 'repeating-linear-gradient(to bottom, transparent 0px, transparent 17px, rgba(255,255,255,0.06) 17px, rgba(255,255,255,0.06) 18px)'
                  : 'repeating-linear-gradient(to bottom, transparent 0px, transparent 17px, rgba(0,0,0,0.06) 17px, rgba(0,0,0,0.06) 18px)',
              }
            : {
                backgroundColor: isDark ? 'rgba(24,24,27,0.45)' : 'rgba(250,250,250,0.9)',
              }
        }
      >
        {isInk ? (
          <div className="h-full flex flex-col items-center justify-center gap-1.5">
            <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center border border-[var(--accent-border)]">
              <PenTool className="w-5 h-5" />
            </div>
            <span className={`text-[10px] font-semibold tracking-wide uppercase ${isDark ? 'text-[var(--accent-text)]/80' : 'text-[var(--accent-text)]/80'}`}>
              Manuscrit
            </span>
          </div>
        ) : (
          <p
 className={`text-[12px] leading-relaxed line-clamp-4 ${
              excerpt
                ? isDark
                  ? 'text-zinc-300/90'
                  : 'text-zinc-600'
                : isDark
                ? 'text-zinc-500 italic'
                : 'text-zinc-400 italic'
            }`}
          >
            {excerpt || 'Note vide — cliquez pour écrire…'}
          </p>
        )}

        {/* Badges discrets en haut */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          {note.isPinned && (
            <span
 className="w-6 h-6 rounded-[var(--radius-sm)] bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center backdrop-blur-xs"
              title="Note épinglée"
            >
              <Pin className="w-3 h-3" />
            </span>
          )}
          {inlineInkCount > 0 && !isInk && (
            <span
 className="px-1.5 h-6 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center gap-1 text-[10px] font-semibold backdrop-blur-xs"
              title={`${inlineInkCount} bloc(s) manuscrit(s)`}
            >
              <PenTool className="w-2.5 h-2.5" />
              {inlineInkCount}
            </span>
          )}
        </div>
      </div>

      {/* Pied de carte */}
      <div className="p-3 flex flex-col gap-2 flex-1 justify-between">
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm leading-snug line-clamp-1">
              {note.title || 'Sans titre'}
            </h3>
            <div className={`text-[11px] mt-0.5 flex items-center gap-1.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
              <span>{formatRelativeDate(note.updatedAt)}</span>
              {attCount > 0 && (
                <>
                  <span className="opacity-40">•</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Paperclip className="w-2.5 h-2.5" />
                    {attCount}
                  </span>
                </>
              )}
            </div>
          </div>
          {renderMenu()}
        </div>

        {/* Dossier & tags */}
        {(showFolderBadge && noteFolder) || (note.tags && note.tags.length > 0) ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            {showFolderBadge && noteFolder && (
              <span
 className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                }`}
              >
                {noteFolder.icon ? (
                  <span>{noteFolder.icon}</span>
                ) : (
                  <span
 className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: noteFolder.color || '#6366f1' }}
                  />
                )}
                <span className="max-w-[96px] truncate">{noteFolder.name}</span>
              </span>
            )}
            {note.tags?.slice(0, 2).map((tag) => (
              <span
                key={tag}
 className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium ${
                  isDark ? 'bg-zinc-800/80 text-zinc-400' : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default NoteCard;
