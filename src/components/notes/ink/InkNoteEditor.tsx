'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import type { Note, InkDocument, InkPaperColor } from '@/types';
import { StylusCanvas } from './StylusCanvas';
import { decodeInk, encodeInk, emptyInkDocument } from '@/lib/ink/inkCodec';
import { loadInkChunks } from '@/lib/core/dataService';
import { useSettings } from '@/context/SettingsContext';
import { Loader2, Check, CloudUpload, Clock } from 'lucide-react';

export interface InkNoteEditorProps {
  note: Note;
  onSaveInk: (noteId: string, encodedInk: string) => void;
  className?: string;
}

export const InkNoteEditor: React.FC<InkNoteEditorProps> = ({
  note,
  onSaveInk,
  className = '',
}) => {
  const { settings } = useSettings();
  const defaultPaper = (settings.defaultInkPaperColor || 'dark') as InkPaperColor;

  const [doc, setDoc] = useState<InkDocument | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'writing' | 'saving' | 'saved'>('idle');

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Couple { noteId, doc } pour empêcher toute écriture croisée lors d'une bascule rapide entre notes
  const pendingSaveRef = useRef<{ noteId: string; doc: InkDocument } | null>(null);
  const loadedNoteIdRef = useRef<string | null>(null);
  const onSaveInkRef = useRef(onSaveInk);
  useEffect(() => {
    onSaveInkRef.current = onSaveInk;
  }, [onSaveInk]);

  // Flush immédiat vers le noteId capturé dans pendingSaveRef (jamais un noteId déjà remplacé)
  const flushSave = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;

    try {
      setSaveStatus('saving');
      const encoded = await encodeInk(pending.doc);
      onSaveInkRef.current(pending.noteId, encoded);
      setSaveStatus('saved');
      setTimeout(() => {
        setSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 2000);
    } catch (err) {
      console.error('[InkNoteEditor] Erreur lors de la sauvegarde :', err);
      setSaveStatus('idle');
    }
  }, []);

  // Chargement UNIQUEMENT lors du changement de note.id (empêche de démonter le plein écran à l'autosave)
  useEffect(() => {
    let active = true;

    if (loadedNoteIdRef.current === note.id) {
      return;
    }

    // Sauvegarder immédiatement toute modification en attente de la NOTE PRÉCÉDENTE
    if (pendingSaveRef.current && pendingSaveRef.current.noteId !== note.id) {
      void flushSave();
    }

    setIsLoading(true);
    setSaveStatus('idle');

    const load = async () => {
      let rawInk = note.ink;
      if (!rawInk && note.inkChunks && note.inkChunks > 0) {
        rawInk = await loadInkChunks(note.id);
      }

      if (!active) return;

      if (rawInk) {
        const decoded = await decodeInk(rawInk);
        if (!active) return;
        const documentToLoad = decoded || emptyInkDocument(defaultPaper);
        if (!documentToLoad.paperColor) {
          documentToLoad.paperColor = defaultPaper;
        }
        setDoc(documentToLoad);
      } else {
        setDoc(emptyInkDocument(defaultPaper));
      }
      loadedNoteIdRef.current = note.id;
      setIsLoading(false);
    };

    void load();

    return () => {
      active = false;
    };
  }, [note.id, note.ink, note.inkChunks, defaultPaper, flushSave]);

  // Sauvegarde à la fermeture ou au démontage
  useEffect(() => {
    return () => {
      void flushSave();
    };
  }, [flushSave]);

  // Détection d'écriture : capture note.id dans la closure
  const noteId = note.id;
  const handleChange = useCallback(
    (newDoc: InkDocument) => {
      pendingSaveRef.current = { noteId, doc: newDoc };
      setSaveStatus('writing');

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        void flushSave();
      }, 2500);
    },
    [noteId, flushSave]
  );

  if (isLoading || !doc) {
    return (
      <div className="flex flex-col items-center justify-center h-[580px] bg-canvas text-fg-muted rounded-[var(--radius-md)] border border-line">
        <Loader2 className="w-6 h-6 animate-spin text-accent-text mb-2.5" />
        <span className="text-xs font-medium">Chargement du canevas manuscrit…</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {/* Badge de statut compact en bas à droite */}
      {saveStatus !== 'idle' && (
        <div className="absolute bottom-3 right-3 z-30 pointer-events-none">
          {saveStatus === 'writing' && (
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--radius-md)] bg-surface/95 border border-warning/40 text-warning text-[11px] font-mono font-medium shadow-[var(--shadow-sm)]">
              <Clock className="w-3.5 h-3.5" />
              <span>En attente…</span>
            </div>
          )}
          {saveStatus === 'saving' && (
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--radius-md)] bg-surface/95 border border-accent-border text-accent-text text-[11px] font-mono font-medium shadow-[var(--shadow-sm)]">
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Enregistrement…</span>
            </div>
          )}
          {saveStatus === 'saved' && (
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--radius-md)] bg-surface/95 border border-success/40 text-success text-[11px] font-mono font-medium shadow-[var(--shadow-sm)]">
              <Check className="w-3.5 h-3.5" />
              <span>Enregistré</span>
            </div>
          )}
        </div>
      )}

      <StylusCanvas
        key={note.id}
        initialDocument={doc}
        onChange={handleChange}
        exportName={`note-${note.title.toLowerCase().replace(/[^a-z0-9]/gi, '_') || 'manuscrit'}`}
        className={className}
      />
    </div>
  );
};

export default InkNoteEditor;
