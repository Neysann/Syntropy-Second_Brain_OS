'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Folder, FolderPlus, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import type { NoteFolder } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { getFolderEmoji } from '@/lib/notes/folderUtils';

interface FolderCardProps {
  folder: NoteFolder;
  noteCount: number;
  subfolderCount: number;
  onOpen: (folderId: string) => void;
  onEdit: (folder: NoteFolder) => void;
  onCreateSubfolder: (parentId: string) => void;
  onDelete: (folder: NoteFolder) => void;
  onDropNote: (noteId: string, targetFolderId: string) => void;
}

export const FolderCard: React.FC<FolderCardProps> = ({
  folder,
  noteCount,
  subfolderCount,
  onOpen,
  onEdit,
  onCreateSubfolder,
  onDelete,
  onDropNote,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const color = folder.color || '#6366f1';

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('text/syntropy-note-id')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    const noteId = e.dataTransfer.getData('text/syntropy-note-id');
    setIsDragOver(false);
    if (noteId) {
      e.preventDefault();
      e.stopPropagation();
      onDropNote(noteId, folder.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(folder.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(folder.id);
        }
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group relative flex items-center gap-3.5 p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer select-none ${
        isDragOver
          ? 'scale-[1.02] shadow-lg'
          : isDark
          ? 'bg-zinc-900/55 border-zinc-800/90 hover:bg-zinc-900 hover:border-zinc-700'
          : 'bg-white border-zinc-200 hover:border-zinc-300 shadow-xs hover:shadow-sm'
      }`}
      style={
        isDragOver
          ? {
              borderColor: color,
              backgroundColor: `${color}18`,
              boxShadow: `0 0 0 2px ${color}40`,
            }
          : undefined
      }
    >
      {/* Badge icône / couleur */}
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0 border transition-transform group-hover:scale-105"
        style={{
          backgroundColor: `${color}1c`,
          borderColor: `${color}3a`,
          color,
        }}
      >
        {getFolderEmoji(folder.icon) ? getFolderEmoji(folder.icon) : <Folder className="w-5 h-5" />}
      </div>

      {/* Infos */}
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sm truncate">{folder.name}</div>
        <div
          className={`text-[11px] mt-0.5 flex items-center gap-1.5 ${
            isDark ? 'text-zinc-400' : 'text-zinc-500'
          }`}
        >
          <span className="font-mono">
            {noteCount} note{noteCount > 1 ? 's' : ''}
          </span>
          {subfolderCount > 0 && (
            <>
              <span className="opacity-40">•</span>
              <span>
                {subfolderCount} sous-dossier{subfolderCount > 1 ? 's' : ''}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Indicateur drop */}
      {isDragOver && (
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white flex-shrink-0"
          style={{ backgroundColor: color }}
        >
          Déposer
        </span>
      )}

      {/* Menu actions (toujours accessible au tactile) */}
      {!isDragOver && (
        <div
          ref={menuRef}
          className="relative flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                : 'text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
            title="Actions du dossier"
            aria-label={`Actions pour ${folder.name}`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              className={`absolute right-0 top-full mt-1 w-48 rounded-xl border p-1 shadow-xl z-40 animate-in fade-in zoom-in-95 duration-100 ${
                isDark
                  ? 'bg-zinc-900 border-zinc-700/80 text-zinc-200'
                  : 'bg-white border-zinc-200 text-zinc-800'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCreateSubfolder(folder.id);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5 text-[var(--accent-text,#818cf8)]" />
                <span>Nouveau sous-dossier</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(folder);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Renommer / Modifier</span>
              </button>

              <div className={`my-1 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200'}`} />

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(folder);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FolderCard;
