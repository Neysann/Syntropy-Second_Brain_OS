'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  FileText,
  CheckSquare,
  Mic,
  MicOff,
  X,
  Send,
  Calendar,
  CornerDownLeft,
  Zap,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { TaskPriority } from '@/types';

type CaptureType = 'task' | 'note';

export default function QuickCapturePage() {
  const { addTask, addNote } = useData();

  const [captureType, setCaptureType] = useState<CaptureType>('task');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const originalBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = 'transparent';
    return () => {
      document.body.style.backgroundColor = originalBg;
    };
  }, []);

  useEffect(() => {
    setTimeout(() => titleInputRef.current?.focus(), 80);

    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'fr-FR';

        recognition.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          if (captureType === 'task') setTitle((prev) => (prev ? prev + ' ' : '') + transcript.trim());
          else setContent((prev) => (prev ? prev + ' ' : '') + transcript.trim());
        };
        recognition.onerror = () => setIsListening(false);
        recognition.onend = () => setIsListening(false);
        recognitionRef.current = recognition;
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [captureType]);

  const toggleListening = () => {
    setVoiceError(null);
    if (!recognitionRef.current) {
      setVoiceError('Reconnaissance vocale non disponible sur ce moteur.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setVoiceError('Impossible de démarrer la dictée.');
      }
    }
  };

  const handleClose = () => {
    const electron = (window as any).electronAPI;
    if (electron?.hideQuickCapture) electron.hideQuickCapture();
    else if (typeof window !== 'undefined' && window.opener) window.close();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      if (captureType === 'task') {
        addTask({
          title: title.trim(),
          description: content.trim() || undefined,
          status: 'todo',
          priority,
          category: 'project',
          dueDate: dueDate || undefined,
          tags: ['capture-rapide', 'desktop'],
        });
      } else {
        addNote({
          title: title.trim(),
          content: content.trim() || '# ' + title.trim(),
          category: 'resource',
          tags: ['capture-rapide', 'brouillon'],
          isPinned: false,
        });
      }

      setIsSaved(true);
      setTitle('');
      setContent('');

      let shouldClose = true;
      const electron = (window as any).electronAPI;
      if (electron?.getDesktopConfig) {
        try {
          const cfg = await electron.getDesktopConfig();
          if (cfg && cfg.quickCaptureAutoClose === false) shouldClose = false;
        } catch {
          // ignore
        }
      } else if (localStorage.getItem('syntropy_desktop_auto_close_capture') === 'false') {
        shouldClose = false;
      }

      setTimeout(() => {
        setIsSaved(false);
        setIsSubmitting(false);
        if (shouldClose) handleClose();
      }, 650);
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex items-center justify-center p-3 select-none">
      <div
        className="w-full max-w-xl rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        {/* Barre supérieure déplaçable */}
        <div
          className="flex items-center justify-between px-4 h-11 border-b border-[var(--border-default)] bg-[var(--bg-canvas)] cursor-move"
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center">
              <Zap className="w-3 h-3" />
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Capture rapide
            </span>
            <kbd className="kbd-chip">Alt + Espace</kbd>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fermer"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sélecteur de type */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
          {[
            { id: 'task' as CaptureType, label: 'Tâche', icon: CheckSquare },
            { id: 'note' as CaptureType, label: 'Note', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = captureType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCaptureType(tab.id)}
                className={`flex items-center gap-1.5 px-3 h-7 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
                    : 'bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <input
            ref={titleInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={captureType === 'task' ? 'Titre de la tâche...' : 'Titre de la note...'}
            disabled={isSubmitting || isSaved}
            className="w-full h-10 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={captureType === 'task' ? 'Détails optionnels...' : 'Contenu de la note...'}
            rows={2}
            disabled={isSubmitting || isSaved}
            className="w-full px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none focus:border-[var(--accent)] focus:outline-none"
          />

          {captureType === 'task' && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                <span className="font-mono text-[10px] uppercase text-[var(--text-muted)] px-1.5">Priorité</span>
                {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`px-2 py-0.5 rounded-[var(--radius-sm)] font-mono text-[10px] font-semibold uppercase transition-colors cursor-pointer ${
                      priority === p
                        ? p === 'urgent'
                          ? 'bg-[#DC2626] text-white'
                          : p === 'high'
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p === 'low' ? 'Basse' : p === 'medium' ? 'Normale' : p === 'high' ? 'Haute' : 'Urgente'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 h-7 px-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                <Calendar className="w-3 h-3 text-[var(--text-muted)]" />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="bg-transparent font-mono text-[11px] text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            </div>
          )}

          {voiceError && <p className="text-xs text-[#DC2626] dark:text-[#f87171]">{voiceError}</p>}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-default)]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                className={`h-8 px-2.5 rounded-[var(--radius-md)] border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-[#DC2626]/15 text-[#DC2626] dark:text-[#f87171] border-[#DC2626]/40'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isListening ? 'Écoute...' : 'Dicter'}</span>
              </button>
              <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
                <kbd className="kbd-chip mr-1">↵</kbd> valider
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="h-8 px-3 rounded-[var(--radius-md)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!title.trim() || isSubmitting || isSaved}
                className={`h-8 px-3.5 rounded-[var(--radius-md)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSaved
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
                }`}
              >
                {isSaved ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Enregistré</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Enregistrer</span>
                    <CornerDownLeft className="w-3 h-3 opacity-80" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
