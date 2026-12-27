'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { X, Folder, FolderPlus, Check, Pencil } from 'lucide-react';
import type { NoteFolder } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import {
  FOLDER_COLORS,
  FOLDER_ICONS,
  buildFolderTree,
  flattenFolderTree,
  getFolderDescendantIds,
  getFolderEmoji,
} from '@/lib/notes/folderUtils';

interface FolderModalProps {
  isOpen: boolean;
  folders: NoteFolder[];
  /** Dossier à éditer (mode renommage/personnalisation). Si null : création. */
  editingFolder?: NoteFolder | null;
  /** Parent pré-sélectionné lors de la création d'un sous-dossier. */
  defaultParentId?: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    color: string;
    icon?: string;
    parentId: string | null;
  }) => Promise<void> | void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  isOpen,
  folders,
  editingFolder = null,
  defaultParentId = null,
  onClose,
  onSubmit,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0].color);
  const [icon, setIcon] = useState<string>('');
  const [parentId, setParentId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingFolder) {
      setName(editingFolder.name);
      setColor(editingFolder.color || FOLDER_COLORS[0].color);
      setIcon(getFolderEmoji(editingFolder.icon) || '');
      setParentId(editingFolder.parentId || '');
    } else {
      setName('');
      setColor(FOLDER_COLORS[0].color);
      setIcon('');
      setParentId(defaultParentId || '');
    }
  }, [isOpen, editingFolder, defaultParentId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const forbiddenParentIds = useMemo(() => {
    if (!editingFolder) return new Set<string>();
    return getFolderDescendantIds(editingFolder.id, folders);
  }, [editingFolder, folders]);

  const parentOptions = useMemo(() => {
    const flat = flattenFolderTree(buildFolderTree(folders));
    return flat.filter((f) => !forbiddenParentIds.has(f.id));
  }, [folders, forbiddenParentIds]);

  if (!isOpen) return null;

  const handleConfirm = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: trimmed,
        color,
        icon: icon || undefined,
        parentId: parentId || null,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleConfirm}
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
          isDark
            ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
            : 'bg-white border-zinc-200 text-zinc-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            isDark ? 'border-zinc-800/80' : 'border-zinc-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: `${color}1f`,
                borderColor: `${color}45`,
                color,
              }}
            >
              {editingFolder ? (
                <Pencil className="w-4 h-4" />
              ) : (
                <FolderPlus className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">
                {editingFolder ? 'Modifier le dossier' : 'Nouveau dossier'}
              </h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Personnalisez le nom, l&apos;icône et la couleur
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Aperçu en direct */}
          <div
            className={`flex items-center gap-3 p-3 rounded-xl border ${
              isDark
                ? 'bg-zinc-900/60 border-zinc-800'
                : 'bg-zinc-50 border-zinc-200'
            }`}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0 border transition-colors"
              style={{
                backgroundColor: `${color}20`,
                borderColor: `${color}45`,
                color,
              }}
            >
              {icon ? icon : <Folder className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {name.trim() || 'Nom du dossier'}
              </div>
              <div className={`text-[11px] truncate ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {parentId
                  ? `Dans « ${folders.find((f) => f.id === parentId)?.name || 'Dossier'} »`
                  : 'Dossier racine'}
              </div>
            </div>
          </div>

          {/* Nom */}
          <div>
            <label
              className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${
                isDark ? 'text-zinc-400' : 'text-zinc-500'
              }`}
            >
              Nom du dossier
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Physique, Projets 2027, Lectures..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
                isDark
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent-primary,#6366f1)]'
                  : 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:border-[var(--accent-primary,#6366f1)]'
              }`}
            />
          </div>

          {/* Icône / Emoji */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-zinc-400' : 'text-zinc-500'
                }`}
              >
                Icône
              </label>
              {icon && (
                <button
                  type="button"
                  onClick={() => setIcon('')}
                  className="text-[11px] text-[var(--accent-text,#818cf8)] hover:underline cursor-pointer"
                >
                  Icône par défaut
                </button>
              )}
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {FOLDER_ICONS.map((emoji) => {
                const selected = icon === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(selected ? '' : emoji)}
                    className={`h-9 rounded-lg text-base flex items-center justify-center border transition-all cursor-pointer ${
                      selected
                        ? 'scale-105 border-[var(--accent-primary,#6366f1)] bg-[var(--accent-subtle,rgba(99,102,241,0.14))]'
                        : isDark
                        ? 'border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800'
                        : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100'
                    }`}
                    title={`Utiliser ${emoji}`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Couleur */}
          <div>
            <label
              className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${
                isDark ? 'text-zinc-400' : 'text-zinc-500'
              }`}
            >
              Couleur
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {FOLDER_COLORS.map((c) => {
                const selected = color === c.color;
                return (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setColor(c.color)}
                    title={c.name}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      selected ? 'scale-110 ring-2 ring-offset-2 ring-offset-transparent' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: c.color,
                      boxShadow: selected ? `0 0 0 2px ${isDark ? '#09090b' : '#ffffff'}, 0 0 0 4px ${c.color}` : undefined,
                    }}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dossier parent */}
          <div>
            <label
              className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${
                isDark ? 'text-zinc-400' : 'text-zinc-500'
              }`}
            >
              Emplacement
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors cursor-pointer ${
                isDark
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-100 focus:border-[var(--accent-primary,#6366f1)]'
                  : 'bg-white border-zinc-300 text-zinc-900 focus:border-[var(--accent-primary,#6366f1)]'
              }`}
            >
              <option value="">Racine de la bibliothèque</option>
              {parentOptions.map((f) => (
                <option key={f.id} value={f.id}>
                  {'— '.repeat(f.level)}
                  {getFolderEmoji(f.icon) ? `${getFolderEmoji(f.icon)} ` : ''}
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex items-center justify-end gap-2 px-5 py-3.5 border-t ${
            isDark ? 'border-zinc-800/80 bg-zinc-900/30' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'text-zinc-300 hover:bg-zinc-800'
                : 'text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={!name.trim() || submitting}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
            style={{ backgroundColor: 'var(--accent-primary, #6366f1)' }}
          >
            {editingFolder ? 'Enregistrer' : 'Créer le dossier'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FolderModal;
