'use client';

import React from 'react';
import { X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { DocumentOutlineItem } from '@/lib/notes/richContentCodec';

interface DocumentOutlineProps {
  items: DocumentOutlineItem[];
  onJumpTo: (pos: number) => void;
  onClose: () => void;
}

export const DocumentOutline: React.FC<DocumentOutlineProps> = ({
  items,
  onJumpTo,
  onClose,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <aside
      className={`no-print w-56 lg:w-64 flex-shrink-0 border-r flex flex-col h-full overflow-hidden ${
        isDark
          ? 'bg-zinc-950/60 border-zinc-800/80 text-zinc-300'
          : 'bg-zinc-50/90 border-zinc-200 text-zinc-700'
      }`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-inherit">
        <span className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
          Plan du document
        </span>
        <button
          type="button"
          onClick={onClose}
          className={`p-1 rounded transition-colors cursor-pointer ${
            isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-zinc-200 text-zinc-500'
          }`}
          title="Fermer le plan"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5 scrollbar-thin">
        {items.length === 0 ? (
          <p className="text-xs opacity-50 px-2.5 py-4 leading-relaxed">
            Les titres (Titre 1, 2, 3) apparaîtront ici automatiquement pour naviguer dans le document.
          </p>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onJumpTo(item.pos)}
              className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors truncate cursor-pointer ${
                item.level === 1
                  ? 'font-semibold'
                  : item.level === 2
                  ? 'font-medium opacity-85'
                  : 'opacity-70'
              } ${
                isDark ? 'hover:bg-zinc-800/80 hover:text-white' : 'hover:bg-zinc-200/70 hover:text-zinc-950'
              }`}
              style={{ paddingLeft: `${10 + (item.level - 1) * 14}px` }}
              title={item.text}
            >
              {item.text || 'Sans titre'}
            </button>
          ))
        )}
      </nav>
    </aside>
  );
};

export default DocumentOutline;
