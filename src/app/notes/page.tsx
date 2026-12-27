'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Plus,
  Search,
  Tag,
  Pin,
  Trash2,
  CheckCircle2,
  ChevronLeft,
  Columns2,
  Eye,
  Edit3,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  Sparkles,
  Folder,
  FolderPlus,
  FileText,
  File,
  Paperclip,
  UploadCloud,
  Download,
  X,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  CornerDownRight,
  FolderTree,
  Clock,
  Link2,
  PenTool,
  ArrowRight,
  ArrowLeftRight,
  LayoutTemplate,
  FileSpreadsheet,
  Presentation,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
  Cloud,
  FileCode,
  MoreHorizontal,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { useTheme } from '@/context/ThemeContext';
import { useSettings } from '@/context/SettingsContext';
import { ParaCategory, NoteAttachment, Note, NoteFolder, InkBlockData } from '@/types';
import LatexRenderer from '@/components/notes/latex/LatexRenderer';
import { LatexLivePreview } from '@/components/notes/latex/LatexLivePreview';
import { tryExpandSnippet, getActiveMathContext, ActiveMathContext } from '@/lib/latex/latexSnippets';
import LatexHelperModal from '@/components/notes/latex/LatexHelperModal';
import LatexTutorialModal from '@/components/notes/latex/LatexTutorialModal';
import NoteTemplateModal from '@/components/notes/NoteTemplateModal';
import { NOTE_TEMPLATES, NoteTemplate } from '@/lib/notes/noteTemplates';
import InkNoteEditor from '@/components/notes/ink/InkNoteEditor';
import { processImportedFile, detectDocumentType } from '@/lib/notes/documentImporter';
import { parseMarkdownContent, readMarkdownFileAsText, ParsedMarkdownNote } from '@/lib/notes/markdownImporter';
import MarkdownImportModal from '@/components/notes/MarkdownImportModal';
import { loadAttachmentDataUrl, deleteAttachmentChunks, loadInkBlocksChunks } from '@/lib/core/dataService';
import { getAttachmentLocally } from '@/lib/notes/attachmentStorage';
import { LatexToolbar } from '@/components/notes/latex/LatexToolbar';
import { InlineInkBlock } from '@/components/notes/ink/InlineInkBlock';
import { exportNoteToTex, downloadTexFile } from '@/lib/latex/latexExport';
import { buildLatexInsertion } from '@/lib/latex/latexPalette';
import { encodeInk, emptyInkDocument } from '@/lib/ink/inkCodec';
import {
  buildFolderTree,
  flattenFolderTree,
  getFolderDescendantIds,
  getFolderEmoji,
  getFolderPath,
  isRealFolderId,
} from '@/lib/notes/folderUtils';
import NotesLibraryView from '@/components/notes/library/NotesLibraryView';
import FolderModal from '@/components/notes/library/FolderModal';
import CreateNoteModal, { CreateNotePayload } from '@/components/notes/library/CreateNoteModal';
import DocsEditor from '@/components/notes/editor/DocsEditor';
import { markdownToEditorHtml } from '@/lib/notes/richContentCodec';

type EditorViewMode = 'write' | 'split' | 'preview' | 'ink';

interface ContentSegment {
  type: 'text' | 'ink';
  blockId?: string;
  text?: string;
  startOffset: number;
}

function parseSegments(rawContent: string): ContentSegment[] {
  const markerRegex = /^@@ink:([\w-]+)@@$/m;
  if (!markerRegex.test(rawContent)) {
    return [{ type: 'text', text: rawContent, startOffset: 0 }];
  }

  const lines = rawContent.split(/\r?\n/);
  const segments: ContentSegment[] = [];
  let currentTextLines: string[] = [];
  let currentOffset = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = /^@@ink:([\w-]+)@@$/.exec(line.trim());
    if (match) {
      if (currentTextLines.length > 0) {
        const text = currentTextLines.join('\n');
        segments.push({
          type: 'text',
          text,
          startOffset: currentOffset,
        });
        currentOffset += text.length + 1;
        currentTextLines = [];
      }
      segments.push({
        type: 'ink',
        blockId: match[1],
        startOffset: currentOffset,
      });
      currentOffset += line.length + 1;
    } else {
      currentTextLines.push(line);
    }
  }

  if (currentTextLines.length > 0 || segments.length === 0) {
    const text = currentTextLines.join('\n');
    segments.push({
      type: 'text',
      text,
      startOffset: currentOffset,
    });
  }

  return segments;
}

function NotesContent() {
  const { notes, addNote, updateNote, deleteNote, projects, folders, addFolder, updateFolder, deleteFolder, stats } = useData();
  const { theme } = useTheme();
  const { settings } = useSettings();
  const searchParams = useSearchParams();

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Blocs manuscrits au sein des notes classiques
  const [inkBlocks, setInkBlocks] = useState<Record<string, InkBlockData>>({});
  const inkBlocksRef = useRef<Record<string, InkBlockData>>({});
  const inkReadyRef = useRef<boolean>(true);

  // Note fields
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ParaCategory>('resource');
  const [folderId, setFolderId] = useState<string>('');
  const [projectId, setProjectId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedParaFilter, setSelectedParaFilter] = useState<ParaCategory | 'all'>('all');
  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string | null>(null);
  const [showFolderAccordion, setShowFolderAccordion] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Editor and Modals
  const [viewMode, setViewMode] = useState<EditorViewMode>(settings.defaultEditorMode || 'write');
  const [isLatexModalOpen, setIsLatexModalOpen] = useState(false);
  const [isLatexTutorialOpen, setIsLatexTutorialOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [activeMathContext, setActiveMathContext] = useState<ActiveMathContext | null>(null);

  // Folder & Create Note modals
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<NoteFolder | null>(null);
  const [newFolderParentId, setNewFolderParentId] = useState<string | null>(null);
  const [isCreateNoteModalOpen, setIsCreateNoteModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#6366f1');
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(() => new Set());
  const libraryDocImportInputRef = useRef<HTMLInputElement | null>(null);

  // Documents and Attachments
  const [activePdfAttachment, setActivePdfAttachment] = useState<NoteAttachment | null>(null);
  const [previewImageModal, setPreviewImageModal] = useState<NoteAttachment | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const richContentRef = useRef<string | undefined>(undefined);
  const insertImageIntoDocsRef = useRef<((src: string, alt?: string) => void) | null>(null);
  const [docsOverride, setDocsOverride] = useState<{ noteId: string; html: string; ver: number } | null>(null);
  const [loadingAttId, setLoadingAttId] = useState<string | null>(null);
  const [isSyncingAllAttachments, setIsSyncingAllAttachments] = useState(false);
  const [syncSuccessToast, setSyncSuccessToast] = useState(false);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [isNewNoteMenuOpen, setIsNewNoteMenuOpen] = useState(false);
  const newNoteMenuRef = useRef<HTMLDivElement | null>(null);

  // Menus contextuels du nouvel en-tête et palette LaTeX à la demande
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [isFolderDropdownOpen, setIsFolderDropdownOpen] = useState(false);
  const folderDropdownRef = useRef<HTMLDivElement | null>(null);
  const [isLatexToolbarOpen, setIsLatexToolbarOpen] = useState(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editorFilePickerRef = useRef<HTMLInputElement | null>(null);

  // Importation intelligente de fichiers Markdown (.md)
  const [markdownToImport, setMarkdownToImport] = useState<ParsedMarkdownNote | null>(null);
  const [isMarkdownImportModalOpen, setIsMarkdownImportModalOpen] = useState(false);
  const markdownFileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Fermeture des menus au clic extérieur
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (newNoteMenuRef.current && !newNoteMenuRef.current.contains(target)) {
        setIsNewNoteMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(target)) {
        setIsMoreMenuOpen(false);
      }
      if (folderDropdownRef.current && !folderDropdownRef.current.contains(target)) {
        setIsFolderDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handledNewInkRef = useRef(false);
  const handleCreateNewNoteRef = useRef<(format?: 'text' | 'ink') => Promise<void>>(async () => {});

  // Formatage de la taille des fichiers
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 o';
    const k = 1024;
    const sizes = ['o', 'Ko', 'Mo', 'Go'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Synchronisation de l'URL avec ouverture automatique du dossier correspondant ou création
  useEffect(() => {
    const urlId = searchParams.get('id');
    if (urlId && notes.some((n) => n.id === urlId)) {
      setSelectedNoteId(urlId);
      const targetNote = notes.find((n) => n.id === urlId);
      if (targetNote) {
        setSelectedFolderFilter(targetNote.folderId || null);
      }
    } else if (searchParams.get('action') === 'new-ink') {
      if (!handledNewInkRef.current) {
        handledNewInkRef.current = true;
        handleCreateNewNoteRef.current('ink');
      }
    } else if (searchParams.get('action') === 'new') {
      setSelectedNoteId(null);
      setTitle('');
      setContent('');
      setCategory('resource');
      setFolderId('');
      setProjectId('');
      setTagsInput('');
      setIsPinned(false);
      setAttachments([]);
    }
  }, [searchParams, notes]);

  // Auto-expansion des dossiers parents lors du chargement des dossiers
  useEffect(() => {
    if (folders.length > 0) {
      setExpandedFolderIds((prev) => {
        const next = new Set(prev);
        folders.forEach((f) => {
          if (f.parentId) {
            next.add(f.parentId);
          }
        });
        return next;
      });
    }
  }, [folders]);

  // Si un dossier ou une note avec dossier est actif, ouvrir récursivement ses dossiers parents
  useEffect(() => {
    const targetFolderId = selectedFolderFilter || folderId;
    if (targetFolderId && targetFolderId !== '__none__') {
      const path = getFolderPath(targetFolderId, folders);
      if (path.length > 1) {
        setExpandedFolderIds((prev) => {
          const next = new Set(prev);
          for (let i = 0; i < path.length - 1; i++) {
            next.add(path[i].id);
          }
          return next;
        });
      }
    }
  }, [selectedFolderFilter, folderId, folders]);

  const currentNote = useMemo(() => {
    return notes.find((n) => n.id === selectedNoteId) || null;
  }, [notes, selectedNoteId]);

  // Métriques de la note (mots, caractères, temps de lecture)
  const noteMetrics = useMemo(() => {
    const rawText = content || '';
    const cleanText = rawText.replace(/[#*`_~[\]()]/g, ' ').trim();
    const words = cleanText ? cleanText.split(/\s+/).filter(Boolean).length : 0;
    const chars = rawText.length;
    const readTimeMinutes = Math.max(1, Math.ceil(words / 200));
    return { words, chars, readTimeMinutes };
  }, [content]);

  // Liens bidirectionnels & Notes connectées (Backlinks)
  const connectedNotes = useMemo(() => {
    if (!currentNote || !settings.showBacklinks) return [];
    return notes
      .filter((n) => {
        if (n.id === currentNote.id) return false;
        // Mention dans le texte avec syntaxe [[Titre]]
        if (currentNote.title && n.content?.includes(`[[${currentNote.title}]]`)) return true;
        if (n.title && currentNote.content?.includes(`[[${n.title}]]`)) return true;
        // Même dossier
        if (currentNote.folderId && n.folderId === currentNote.folderId) return true;
        // Tags en commun
        if (currentNote.tags && n.tags && currentNote.tags.some((t) => n.tags.includes(t))) return true;
        return false;
      })
      .slice(0, 6);
  }, [currentNote, notes, settings.showBacklinks]);

  const latestNoteRef = useRef<Note | null>(currentNote);
  latestNoteRef.current = currentNote;
  const notesRef = useRef<typeof notes>(notes);
  notesRef.current = notes;

  useEffect(() => {
    if (currentNote) {
      setTitle(currentNote.title);
      setContent(currentNote.content || '');
      setCategory(currentNote.category);
      setFolderId(currentNote.folderId || '');
      setProjectId(currentNote.projectId || '');
      setTagsInput(currentNote.tags?.join(', ') || '');
      setIsPinned(Boolean(currentNote.isPinned));
      richContentRef.current = currentNote.richContent;
      const initialAtts = currentNote.attachments || [];
      setAttachments(initialAtts);
      
      // Hydratation silencieuse et instantanée depuis le cache permanent IndexedDB de l'appareil
      if (initialAtts.length > 0) {
        Promise.all(
          initialAtts.map(async (att) => {
            if (att.dataUrl && att.dataUrl.length > 100) return att;
            const cached = await getAttachmentLocally(att.id);
            return cached ? { ...att, dataUrl: cached } : att;
          })
        ).then(async (hydrated) => {
          setAttachments(hydrated);

          // Synchronisation Cloud automatique rétroactive :
          // Si des pièces jointes ont des données locales mais ne sont pas encore marquées comme synchronisées
          const needsCloudUpload = hydrated.some(
            (a) => (!a.isCloudSynced || !a.chunksCount) && a.dataUrl && a.dataUrl.length > 100
          );
          if (needsCloudUpload) {
            console.log('[Syntropy] ☁️ Synchronisation Cloud rétroactive en cours...');
            try {
              await updateNote({
                ...currentNote,
                attachments: hydrated,
                updatedAt: new Date().toISOString(),
              });
              setAttachments((prev) => prev.map((a) => ({ ...a, isCloudSynced: true })));
              console.log('[Syntropy] ✅ Fichiers joints synchronisés sur le Cloud !');
            } catch (err) {
              console.warn('[Syntropy] Échec de la synchronisation automatique des pièces jointes :', err);
            }
          }
        });
      }

      // Chargement des blocs manuscrits intégrés (inkBlocks)
      if (currentNote.inkBlocks) {
        try {
          const parsed = typeof currentNote.inkBlocks === 'string'
            ? JSON.parse(currentNote.inkBlocks)
            : currentNote.inkBlocks;
          setInkBlocks(parsed || {});
          inkBlocksRef.current = parsed || {};
          inkReadyRef.current = true;
        } catch {
          setInkBlocks({});
          inkBlocksRef.current = {};
          inkReadyRef.current = true;
        }
      } else if (currentNote.inkBlocksChunks && currentNote.inkBlocksChunks > 0) {
        inkReadyRef.current = false;
        loadInkBlocksChunks(currentNote.id).then((raw) => {
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              setInkBlocks(parsed || {});
              inkBlocksRef.current = parsed || {};
            } catch {
              setInkBlocks({});
              inkBlocksRef.current = {};
            }
          }
          inkReadyRef.current = true;
        });
      } else {
        setInkBlocks({});
        inkBlocksRef.current = {};
        inkReadyRef.current = true;
      }

      setSaveStatus('saved');

      // Basculer automatiquement en mode Manuscrit si la note est au format 'ink'
      if (currentNote.format === 'ink') {
        setViewMode('ink');
      } else if (viewMode === 'ink') {
        setViewMode(settings.defaultEditorMode || 'write');
      }
    }
  }, [currentNote?.id]);

  const handleSaveInk = async (noteId: string, encodedInk: string) => {
    const base = notesRef.current.find((n) => n.id === noteId);
    if (!base) return;
    setSaveStatus('saving');
    await updateNote({
      ...base,
      ink: encodedInk,
      format: 'ink',
      updatedAt: new Date().toISOString(),
    });
    setSaveStatus('saved');
  };

  const handleInkBlockChange = async (noteId: string, blockId: string, data: InkBlockData) => {
    const nextMap = {
      ...inkBlocksRef.current,
      [blockId]: data,
    };
    inkBlocksRef.current = nextMap;
    setInkBlocks(nextMap);

    const base = notesRef.current.find((n) => n.id === noteId);
    if (!base) return;

    await updateNote({
      ...base,
      content,
      inkBlocks: JSON.stringify(nextMap),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeleteInkBlock = (blockId: string) => {
    if (confirm('Voulez-vous supprimer cet emplacement manuscrit ? Les tracés associés seront effacés.')) {
      const nextMap = { ...inkBlocksRef.current };
      delete nextMap[blockId];
      inkBlocksRef.current = nextMap;
      setInkBlocks(nextMap);

      const markerRegex = new RegExp(`(^|\\n)@@ink:${blockId}@@(\\n|$)`, 'g');
      const updated = content.replace(markerRegex, '\n').trim();
      setContent(updated);
      triggerAutoSave(title, updated, category, folderId, projectId, tagsInput, isPinned, attachments);
    }
  };

  const handleAddInkPlacement = () => {
    const blockId = 'ink_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
    const nextMap = {
      ...inkBlocksRef.current,
      [blockId]: { ink: '', h: 360 },
    };
    inkBlocksRef.current = nextMap;
    setInkBlocks(nextMap);

    const textarea = textareaRef.current;
    let nextContent = '';
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const marker = `\n\n@@ink:${blockId}@@\n\n`;
      nextContent = content.substring(0, start) + marker + content.substring(end);
    } else {
      nextContent = content ? `${content}\n\n@@ink:${blockId}@@\n\n` : `@@ink:${blockId}@@\n\n`;
    }

    setContent(nextContent);
    triggerAutoSave(title, nextContent, category, folderId, projectId, tagsInput, isPinned, attachments);
  };

  // Extraction dynamique de tous les labels \label{...} du contenu pour \eqref
  const extractedLatexLabels = useMemo(() => {
    const matches = content.match(/\\label\{([^}]+)\}/g);
    if (!matches) return [];
    return Array.from(new Set(matches.map((m) => m.slice(7, -1))));
  }, [content]);

  // Insertion depuis la palette / toolbar LaTeX
  const handleInsertFromLatexToolbar = (code: string, options?: { block?: boolean }) => {
    const textarea = textareaRef.current;
    const start = textarea ? textarea.selectionStart : content.length;
    const end = textarea ? textarea.selectionEnd : content.length;
    const selected = content.substring(start, end);

    const mathCtx = getActiveMathContext(content, start);
    const insideMath = !!mathCtx;

    const insertion = buildLatexInsertion(code, selected, insideMath, Boolean(options?.block));

    const nextContent = content.substring(0, start) + insertion.text + content.substring(end);
    setContent(nextContent);
    triggerAutoSave(title, nextContent, category, folderId, projectId, tagsInput, isPinned, attachments);

    if (textarea) {
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(
          start + insertion.selStart,
          start + insertion.selEnd
        );
        checkMathContext(nextContent, start + insertion.selStart);
      }, 10);
    }
  };

  // Export de la note en fichier LaTeX (.tex)
  const handleExportNoteToTex = () => {
    const tex = exportNoteToTex(title, content);
    const safeTitle = (title || 'note').replace(/[^a-zA-Z0-9À-ÿ_-]/g, '_').toLowerCase();
    downloadTexFile(safeTitle, tex);
  };

  const triggerAutoSave = (
    newTitle: string,
    newContent: string,
    newCategory: ParaCategory,
    newFolderId: string,
    newProjId: string,
    newTagsStr: string,
    newPinned: boolean,
    newAttachments?: NoteAttachment[]
  ) => {
    if (!currentNote) return;

    setSaveStatus('saving');
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const currentAtts = newAttachments !== undefined ? newAttachments : attachments;

    debounceTimerRef.current = setTimeout(async () => {
      const tags = newTagsStr
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const baseNote = latestNoteRef.current?.id === currentNote.id ? latestNoteRef.current : currentNote;

      const inkBlocksToSave = inkReadyRef.current
        ? (Object.keys(inkBlocksRef.current).length > 0 ? JSON.stringify(inkBlocksRef.current) : null)
        : baseNote.inkBlocks;

      await updateNote({
        ...baseNote,
        title: newTitle.trim() || 'Note sans titre',
        content: newContent,
        richContent: baseNote.format === 'ink' ? baseNote.richContent : (richContentRef.current ?? baseNote.richContent),
        category: newCategory,
        folderId: newFolderId || undefined,
        projectId: newProjId || undefined,
        tags,
        isPinned: newPinned,
        attachments: currentAtts,
        inkBlocks: inkBlocksToSave,
        updatedAt: new Date().toISOString(),
      });
      setSaveStatus('saved');
    }, Math.min(settings.autoSaveDelay || 600, 1000));
  };

  const handleCreateNewNote = async (format: 'text' | 'ink' = 'text') => {
    handleCreateNewNoteRef.current = handleCreateNewNote;
    const targetFolderId = isRealFolderId(selectedFolderFilter) ? selectedFolderFilter : undefined;

    if (format === 'ink') {
      const created = await addNote({
        title: 'Note manuscrite',
        content: '🖊️ Note manuscrite créée avec Syntropy Stylus.',
        format: 'ink',
        category: 'resource',
        folderId: targetFolderId,
        tags: ['Manuscrit'],
        isPinned: false,
        attachments: [],
      });
      setSelectedNoteId(created.id);
      setViewMode('ink');
    } else {
      const created = await addNote({
        title: 'Nouvelle note',
        content:
          '# Titre de la note\n\nÉcrivez vos réflexions simplement ici...\n\nPour une formule LaTeX élégante, écrivez $E = mc^2$ ou cliquez sur le bouton LaTeX ci-dessus.\n\nVous pouvez également glisser-déposer des documents (PDF, images) pour les joindre.',
        format: 'text',
        category: 'resource',
        folderId: targetFolderId,
        tags: ['Général'],
        isPinned: false,
        attachments: [],
      });
      setSelectedNoteId(created.id);
      setViewMode(settings.defaultEditorMode || 'write');
    }
  };
  handleCreateNewNoteRef.current = handleCreateNewNote;

  const handleCreateNoteFromModal = async (payload: CreateNotePayload) => {
    if (payload.format === 'ink') {
      const paper = payload.paperColor || ((settings.defaultInkPaperColor || 'dark') as 'dark' | 'white' | 'sepia' | 'slate');
      const initialDoc = {
        ...emptyInkDocument(paper),
        background: payload.background || 'lined',
      };
      const encodedInk = await encodeInk(initialDoc);
      const created = await addNote({
        title: payload.title,
        content: '🖊️ Note manuscrite créée avec Syntropy Stylus.',
        format: 'ink',
        ink: encodedInk,
        category: 'resource',
        folderId: payload.folderId,
        tags: payload.tags,
        isPinned: false,
        attachments: [],
      });
      setSelectedNoteId(created.id);
      setViewMode('ink');
    } else {
      const created = await addNote({
        title: payload.title,
        content: '',
        richContent: '<p></p>',
        format: 'text',
        category: 'resource',
        folderId: payload.folderId,
        tags: payload.tags,
        isPinned: false,
        attachments: [],
      });
      richContentRef.current = '<p></p>';
      setSelectedNoteId(created.id);
      setViewMode('write');
    }
  };

  const handleQuickCreateTextNote = async () => {
    const targetFolderId = isRealFolderId(selectedFolderFilter) ? selectedFolderFilter : undefined;
    const created = await addNote({
      title: '',
      content: '',
      richContent: '<p></p>',
      format: 'text',
      category: 'resource',
      folderId: targetFolderId,
      tags: [],
      isPinned: false,
      attachments: [],
    });
    richContentRef.current = '<p></p>';
    setSelectedNoteId(created.id);
    setViewMode('write');
  };

  const handleTogglePinNote = async (target: Note) => {
    await updateNote({
      ...target,
      isPinned: !target.isPinned,
      updatedAt: new Date().toISOString(),
    });
    if (currentNote?.id === target.id) {
      setIsPinned(!target.isPinned);
    }
  };

  const handleMoveNoteToFolder = async (targetNoteId: string, nextFolderId: string | undefined) => {
    const target = notes.find((n) => n.id === targetNoteId);
    if (!target || target.folderId === nextFolderId) return;
    await updateNote({
      ...target,
      folderId: nextFolderId,
      updatedAt: new Date().toISOString(),
    });
    if (currentNote?.id === targetNoteId) {
      setFolderId(nextFolderId || '');
    }
  };

  const handleApplyTemplate = async (template: NoteTemplate, mode: 'create_new' | 'apply_current') => {
    const targetFolderId = isRealFolderId(selectedFolderFilter) ? selectedFolderFilter : undefined;

    if (mode === 'create_new' || !currentNote) {
      const html = markdownToEditorHtml(template.content);
      const created = await addNote({
        title: template.defaultTitle,
        content: template.content,
        richContent: html,
        format: 'text',
        category: template.defaultPara || 'resource',
        folderId: targetFolderId,
        tags: template.defaultTags,
        isPinned: false,
        attachments: [],
      });
      richContentRef.current = html;
      setSelectedNoteId(created.id);
    } else {
      // mode === 'apply_current'
      setContent(template.content);
      richContentRef.current = markdownToEditorHtml(template.content);
      setDocsOverride((prev) => ({
        noteId: currentNote.id,
        html: richContentRef.current!,
        ver: (prev?.ver || 0) + 1,
      }));
      const isBlankTitle =
        !title.trim() ||
        title === 'Nouvelle note' ||
        title === 'Note sans titre' ||
        title === '# Titre de la note';
      const updatedTitle = isBlankTitle ? template.defaultTitle : title;
      if (isBlankTitle) {
        setTitle(template.defaultTitle);
      }
      const existingTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const mergedTags = Array.from(new Set([...existingTags, ...template.defaultTags]));
      const newTagsStr = mergedTags.join(', ');
      setTagsInput(newTagsStr);
      triggerAutoSave(
        updatedTitle,
        template.content,
        category,
        folderId,
        projectId,
        newTagsStr,
        isPinned,
        attachments
      );
    }
  };

  const isContentBlank = useMemo(() => {
    if (!content) return true;
    const trimmed = content.trim();
    return (
      trimmed === '' ||
      trimmed === '# Titre de la note' ||
      trimmed.startsWith('# Titre de la note\n\nÉcrivez vos réflexions simplement ici...')
    );
  }, [content]);

  const handleCreateLatexExampleNote = async () => {
    const created = await addNote({
      title: 'Tutoriel & Guide Pratique LaTeX',
      content: `# Guide & Tutoriel LaTeX dans Syntropy

Bienvenue dans votre atelier de rédaction scientifique ! Syntropy intègre le moteur **KaTeX** pour afficher des formules mathématiques d'une netteté absolue.

---

## 1. Formules en ligne avec $...$
Pour intégrer une formule au cœur de votre phrase, entourez-la de simples dollars :
- L'équation d'Einstein : $E = mc^2$
- La fonction affine : $f(x) = a x + b$
- Une probabilité : $P(A \\cap B) = P(A) \\times P(B|A)$

---

## 2. Formules en bloc centré avec $$...$$
Pour mettre en valeur une équation complexe sur sa propre ligne :

$$
\\int_{-\\infty}^{+\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

$$
\\sum_{k=1}^{n} k^2 = \\frac{n(n+1)(2n+1)}{6}
$$

---

## 3. Matrices et Systèmes

$$
\\begin{pmatrix}
a & b \\\\
c & d
\\end{pmatrix}
\\times
\\begin{pmatrix}
x \\\\
y
\\end{pmatrix}
=
\\begin{pmatrix}
ax + by \\\\
cx + dy
\\end{pmatrix}
$$

---

## 4. Astuce
Basculez en mode **"Présentation"** ou **"Double"** en haut à droite pour admirer le rendu TeX calculé !`,
      category: 'resource',
      tags: ['Tutoriel', 'LaTeX', 'Maths'],
      isPinned: true,
      attachments: [],
    });
    setSelectedNoteId(created.id);
  };

  const handleDeleteNote = async (id: string) => {
    if (confirm('Voulez-vous supprimer définitivement cette note ?')) {
      await deleteNote(id);
      if (selectedNoteId === id) {
        setSelectedNoteId(null);
      }
    }
  };

  // Gestion des dossiers (création, renommage / personnalisation, suppression)
  const handleSaveFolderModal = async (payload: {
    name: string;
    color: string;
    icon?: string;
    parentId: string | null;
  }) => {
    if (editingFolder) {
      await updateFolder({
        ...editingFolder,
        name: payload.name,
        color: payload.color,
        icon: payload.icon,
        parentId: payload.parentId,
      });
      setEditingFolder(null);
    } else {
      await addFolder(payload.name, payload.color, payload.parentId, payload.icon);
      if (payload.parentId) {
        setExpandedFolderIds((prev) => new Set([...prev, payload.parentId!]));
      }
    }
    setIsFolderModalOpen(false);
    setNewFolderParentId(null);
  };

  const handleOpenCreateFolderModal = (parentFolderId: string | null) => {
    setEditingFolder(null);
    setNewFolderParentId(parentFolderId);
    setIsFolderModalOpen(true);
  };

  const handleOpenEditFolderModal = (folder: NoteFolder) => {
    setEditingFolder(folder);
    setNewFolderParentId(folder.parentId || null);
    setIsFolderModalOpen(true);
  };

  const handleOpenCreateSubfolderModal = (parentFolderId: string) => {
    handleOpenCreateFolderModal(parentFolderId);
  };

  const handleConfirmCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    const created = await addFolder(newFolderName.trim(), newFolderColor, newFolderParentId);
    if (newFolderParentId) {
      setExpandedFolderIds((prev) => new Set([...prev, newFolderParentId]));
    }
    setIsFolderModalOpen(false);
    setNewFolderName('');
    setNewFolderParentId(null);
    setSelectedFolderFilter(created.id);
  };

  const handleDeleteFolder = async (fId: string, fName: string) => {
    const subCount = folders.filter((f) => f.parentId === fId).length;
    const confirmMsg =
      subCount > 0
        ? `Voulez-vous supprimer le dossier "${fName}" et ses ${subCount} sous-dossier(s) ? Les notes associées seront conservées sans dossier.`
        : `Voulez-vous supprimer le dossier "${fName}" ? Les notes associées seront conservées sans dossier.`;

    if (confirm(confirmMsg)) {
      const descendantIds = getFolderDescendantIds(fId, folders);
      await deleteFolder(fId);
      if (selectedFolderFilter && descendantIds.has(selectedFolderFilter)) {
        setSelectedFolderFilter(null);
      }
      if (folderId && descendantIds.has(folderId)) {
        setFolderId('');
        if (currentNote) {
          triggerAutoSave(title, content, category, '', projectId, tagsInput, isPinned, attachments);
        }
      }
    }
  };

  // Insertion rapide de texte/syntaxe dans le textarea
  const insertSyntax = (before: string, after: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) {
      const updated = content + before + after;
      setContent(updated);
      triggerAutoSave(title, updated, category, folderId, projectId, tagsInput, isPinned, attachments);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end);
    const replacement = before + (selected || '') + after;

    const newContent = content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);
    triggerAutoSave(title, newContent, category, folderId, projectId, tagsInput, isPinned, attachments);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + (selected ? selected.length : 0)
      );
    }, 10);
  };

  const handleInsertLatexFormula = (latexStr: string) => {
    insertSyntax(latexStr, '');
  };

  // Bascule rapide de l'état d'une case à cocher [ ] <-> [x] depuis l'aperçu ou l'écran partagé
  const handleToggleCheckbox = (lineIndex: number) => {
    const lines = content.split('\n');
    if (lineIndex >= 0 && lineIndex < lines.length) {
      const targetLine = lines[lineIndex];
      // Cas où la case est décochée [ ]
      if (/^(\s*(?:[-*+]|\d+[\.\)])\s*\[) \](.*)$/.test(targetLine)) {
        lines[lineIndex] = targetLine.replace(
          /^(\s*(?:[-*+]|\d+[\.\)])\s*\[) \]/,
          '$1x]'
        );
      } else if (/^(\s*(?:[-*+]|\d+[\.\)])\s*\[)[xX]\](.*)$/.test(targetLine)) {
        lines[lineIndex] = targetLine.replace(
          /^(\s*(?:[-*+]|\d+[\.\)])\s*\[)[xX]\]/,
          '$1 ]'
        );
      } else {
        return;
      }
      const newContent = lines.join('\n');
      setContent(newContent);
      triggerAutoSave(title, newContent, category, folderId, projectId, tagsInput, isPinned, attachments);
    }
  };

  // Détection en direct du contexte mathématique sous le curseur
  const checkMathContext = (text: string, cursorPos: number) => {
    const ctx = getActiveMathContext(text, cursorPos);
    setActiveMathContext(ctx);
  };

  // Gestion intelligente des touches pour LaTeX (Snippets / Tab, auto-wrapping $, auto $$...)
  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    // Raccourci Alt+X ou Ctrl+Shift+L pour ouvrir la modale LaTeX
    if ((e.altKey && e.key.toLowerCase() === 'x') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l')) {
      e.preventDefault();
      setIsLatexModalOpen(true);
      return;
    }

    // Raccourci Alt+M (formule inline $...$) et Alt+Shift+M (bloc équation $$...$$)
    if (e.altKey && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      handleInsertFromLatexToolbar('#formule#', { block: e.shiftKey });
      return;
    }

    // Tab : Tenter d'expanser un snippet LaTeX (/frac, /sqrt, /sum, /int, /mat2, etc.)
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      const expanded = tryExpandSnippet(content, start);
      if (expanded) {
        e.preventDefault();
        setContent(expanded.newContent);
        triggerAutoSave(title, expanded.newContent, category, folderId, projectId, tagsInput, isPinned, attachments);
        setTimeout(() => {
          textarea.setSelectionRange(
            expanded.newCursorPos,
            expanded.newCursorPos + (expanded.selectionLength || 0)
          );
          checkMathContext(expanded.newContent, expanded.newCursorPos);
        }, 10);
        return;
      }
    }

    // Touche '$' : Auto-encapsulation si du texte est sélectionné
    if (e.key === '$' && start !== end) {
      e.preventDefault();
      const selectedText = content.substring(start, end);
      const wrapped = `$${selectedText}$`;
      const nextContent = content.substring(0, start) + wrapped + content.substring(end);
      setContent(nextContent);
      triggerAutoSave(title, nextContent, category, folderId, projectId, tagsInput, isPinned, attachments);
      setTimeout(() => {
        textarea.setSelectionRange(start + 1, end + 1);
        checkMathContext(nextContent, start + 1);
      }, 10);
      return;
    }

    // Touche Entrée juste après '$$' : générer un bloc propre $$\n  \n$$
    if (e.key === 'Enter') {
      const textBefore = content.substring(0, start);
      if (textBefore.endsWith('$$')) {
        e.preventDefault();
        const nextContent = content.substring(0, start) + '\n  \n$$' + content.substring(end);
        setContent(nextContent);
        triggerAutoSave(title, nextContent, category, folderId, projectId, tagsInput, isPinned, attachments);
        setTimeout(() => {
          textarea.setSelectionRange(start + 3, start + 3);
          checkMathContext(nextContent, start + 3);
        }, 10);
        return;
      }
    }
  };

  // Lecture de fichier en base64
  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  // Garantit la disponibilité du dataUrl d'une pièce jointe (téléchargement Cloud à la demande sur tablette / PC)
  const ensureAttachmentDataUrl = async (att: NoteAttachment): Promise<string | null> => {
    if (att.dataUrl && att.dataUrl.length > 100) return att.dataUrl;
    if (!currentNote) return null;
    setLoadingAttId(att.id);
    try {
      const url = await loadAttachmentDataUrl(currentNote.id, att);
      if (url) {
        setAttachments((prev) =>
          prev.map((a) => (a.id === att.id ? { ...a, dataUrl: url } : a))
        );
      }
      return url;
    } catch (err) {
      console.error('Erreur chargement pièce jointe :', err);
      return null;
    } finally {
      setLoadingAttId(null);
    }
  };

  // Téléchargement d'un fichier joint avec récupération cloud si nécessaire
  const handleDownloadAttachment = async (att: NoteAttachment) => {
    let dataUrl = att.dataUrl;
    if (!dataUrl) {
      dataUrl = (await ensureAttachmentDataUrl(att)) || '';
    }
    if (!dataUrl) {
      alert("Impossible de récupérer ce document depuis le Cloud.");
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = att.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Suppression d'une pièce jointe (Local + Firestore subcollection)
  const handleDeleteAttachment = async (attId: string) => {
    if (!currentNote) return;
    const targetAtt = attachments.find((a) => a.id === attId);
    if (confirm('Voulez-vous supprimer ce document joint ?')) {
      if (targetAtt) {
        deleteAttachmentChunks(currentNote.id, targetAtt.id, targetAtt.chunksCount).catch(() => {});
      }
      const updatedAtts = attachments.filter((a) => a.id !== attId);
      setAttachments(updatedAtts);
      if (activePdfAttachment?.id === attId) {
        setActivePdfAttachment(null);
      }
      triggerAutoSave(title, content, category, folderId, projectId, tagsInput, isPinned, updatedAtts);
    }
  };

  // Conversion rapide entre note classique texte et note manuscrite
  const handleToggleFormat = () => {
    if (!currentNote) return;
    if (currentNote.format === 'ink') {
      if (
        window.confirm(
          "Convertir cette note manuscrite en note classique texte ? Vos tracés resteront sauvegardés."
        )
      ) {
        updateNote({ ...currentNote, format: 'text' });
        setViewMode('write');
      }
    } else {
      if (
        window.confirm(
          "Convertir cette note classique en note manuscrite au stylet ?"
        )
      ) {
        updateNote({ ...currentNote, format: 'ink' });
        setViewMode('ink');
      }
    }
  };

  // Insertion d'une image attachée directement dans le texte Markdown via référence propre
  const handleInsertImageToMarkdown = (att: NoteAttachment) => {
    const cleanName = (att.name || 'Image').replace(/[\[\]]/g, '');
    const imgMarkdown = `\n\n![${cleanName}](attachment:${att.id})\n\n`;
    insertSyntax(imgMarkdown, '');
  };

  // Insertion directe d'une ou plusieurs images dans la note en cours
  const handleInsertImageFiles = async (
    fileList: FileList | File[],
    insertAtCursor: boolean = true
  ) => {
    if (!currentNote) return;
    const files = Array.from(fileList).filter((f) => {
      const ext = f.name.toLowerCase().split('.').pop() || '';
      return (
        f.type.startsWith('image/') ||
        ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)
      );
    });

    if (files.length === 0) return;

    const newAttachmentsList: NoteAttachment[] = [...attachments];
    const addedAttachments: NoteAttachment[] = [];
    let insertedMarkdown = '';

    for (const file of files) {
      try {
        const analyzed = await processImportedFile(file);
        newAttachmentsList.push(analyzed.attachment);
        addedAttachments.push(analyzed.attachment);
        const cleanName = (file.name || 'Image').replace(/[\[\]]/g, '');
        insertedMarkdown += `\n\n![${cleanName}](attachment:${analyzed.attachment.id})\n\n`;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erreur insertion image';
        console.error('Erreur insertion image:', err);
        alert(msg);
      }
    }

    setAttachments(newAttachmentsList);

    if (currentNote.format !== 'ink' && insertImageIntoDocsRef.current && addedAttachments.length > 0) {
      for (const att of addedAttachments) {
        const imgSrc = att.dataUrl || att.thumbnailUrl;
        if (imgSrc) {
          insertImageIntoDocsRef.current(imgSrc, att.name);
        }
      }
      return;
    }

    if (insertedMarkdown) {
      if (insertAtCursor && textareaRef.current && (viewMode === 'write' || viewMode === 'split')) {
        insertSyntax(insertedMarkdown, '');
      } else {
        const updated = content + insertedMarkdown;
        setContent(updated);
        triggerAutoSave(
          title,
          updated,
          category,
          folderId,
          projectId,
          tagsInput,
          isPinned,
          newAttachmentsList
        );
      }
    } else {
      triggerAutoSave(
        title,
        content,
        category,
        folderId,
        projectId,
        tagsInput,
        isPinned,
        newAttachmentsList
      );
    }
  };

  // Gestion du copier-coller (Ctrl+V) d'images directement dans la note
  const handleTextareaPaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items || items.length === 0) return;

    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const blob = item.getAsFile();
        if (blob) {
          const nowStr = new Date().toISOString().replace(/[:.]/g, '-').slice(11, 19);
          const ext = blob.type.split('/')[1] || 'png';
          const fileName = blob.name && blob.name !== 'image.png'
            ? blob.name
            : `Capture-${nowStr}.${ext}`;
          const namedFile = typeof window !== 'undefined' && window.File
            ? new window.File([blob], fileName, { type: blob.type })
            : Object.assign(blob, { name: fileName });
          imageFiles.push(namedFile as globalThis.File);
        }
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleInsertImageFiles(imageFiles, true);
    }
  };

  // Importation de fichiers vers la note en cours
  const handleAttachFilesToCurrentNote = async (fileList: FileList | File[]) => {
    if (!currentNote) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const newAttachmentsList: NoteAttachment[] = [...attachments];

    for (const file of files) {
      try {
        const analyzed = await processImportedFile(file);
        newAttachmentsList.push(analyzed.attachment);

        if (analyzed.docType === 'pdf') {
          setActivePdfAttachment(analyzed.attachment);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erreur lecture fichier';
        alert(msg);
        console.error('Erreur lecture fichier:', err);
      }
    }

    setAttachments(newAttachmentsList);
    triggerAutoSave(title, content, category, folderId, projectId, tagsInput, isPinned, newAttachmentsList);
  };

  // Synchronisation manuelle forcée de tous les documents joints vers le Cloud Firestore
  const handleForceSyncAllAttachments = async () => {
    if (!currentNote || attachments.length === 0 || isSyncingAllAttachments) return;
    setIsSyncingAllAttachments(true);
    try {
      const hydrated = await Promise.all(
        attachments.map(async (att) => {
          let dataUrl = att.dataUrl;
          if (!dataUrl || dataUrl.length < 50) {
            const cached = await getAttachmentLocally(att.id);
            if (cached) dataUrl = cached;
          }
          return { ...att, dataUrl: dataUrl || '' };
        })
      );

      await updateNote({
        ...currentNote,
        attachments: hydrated,
        updatedAt: new Date().toISOString(),
      });

      setAttachments((prev) => prev.map((a) => ({ ...a, isCloudSynced: true })));
      setSyncSuccessToast(true);
      setTimeout(() => setSyncSuccessToast(false), 4000);
    } catch (err) {
      console.error('Erreur synchronisation forcée des pièces jointes :', err);
      alert('Erreur lors de la synchronisation vers le Cloud.');
    } finally {
      setIsSyncingAllAttachments(false);
    }
  };

  // Création directe d'une nouvelle note à partir de fichiers importés
  const handleImportFilesAsNewNotes = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    for (const file of files) {
      try {
        const ext = file.name.toLowerCase().split('.').pop() || '';
        // Traitement intelligent spécifique pour les fichiers Markdown (sans pièces jointes binaires)
        if (['md', 'markdown'].includes(ext)) {
          const text = await readMarkdownFileAsText(file);
          const parsed = parseMarkdownContent(text, file.name);
          const targetFolderId = isRealFolderId(selectedFolderFilter)
            ? selectedFolderFilter
            : undefined;

          const created = await addNote({
            title: parsed.title,
            content: parsed.content,
            category: parsed.category,
            folderId: targetFolderId,
            tags: parsed.tags.length > 0 ? parsed.tags : ['Markdown'],
            isPinned: false,
          });

          setSelectedNoteId(created.id);
          continue;
        }

        const analyzed = await processImportedFile(file);

        const targetFolderId = isRealFolderId(selectedFolderFilter)
          ? selectedFolderFilter
          : undefined;

        const created = await addNote({
          title: analyzed.cleanTitle,
          content: analyzed.initialContent,
          category: analyzed.category,
          folderId: targetFolderId,
          tags: analyzed.tags,
          isPinned: false,
          attachments: [analyzed.attachment],
        });

        setSelectedNoteId(created.id);
        if (analyzed.docType === 'pdf') {
          setActivePdfAttachment(analyzed.attachment);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erreur import fichier';
        alert(msg);
        console.error('Erreur import fichier:', err);
      }
    }
  };

  // Importation intelligente de fichier(s) Markdown (.md) avec choix d'insertion
  const handleImportMarkdownFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => {
      const ext = f.name.toLowerCase().split('.').pop() || '';
      return ['md', 'markdown', 'txt'].includes(ext) || f.type.includes('markdown');
    });

    if (files.length === 0) {
      alert('Veuillez sélectionner au moins un fichier Markdown valide (.md ou .markdown).');
      return;
    }

    try {
      // Cas 1 : 1 seul fichier et une note est actuellement ouverte -> Ouvrir la modale de choix
      if (files.length === 1 && currentNote) {
        const text = await readMarkdownFileAsText(files[0]);
        const parsed = parseMarkdownContent(text, files[0].name);
        setMarkdownToImport(parsed);
        setIsMarkdownImportModalOpen(true);
        return;
      }

      // Cas 2 : Plusieurs fichiers OU aucune note ouverte -> Création directe des notes
      const targetFolderId = isRealFolderId(selectedFolderFilter)
        ? selectedFolderFilter
        : folderId || undefined;

      let createdCount = 0;
      let lastCreatedId: string | null = null;

      for (const file of files) {
        const text = await readMarkdownFileAsText(file);
        const parsed = parseMarkdownContent(text, file.name);

        const created = await addNote({
          title: parsed.title,
          content: parsed.content,
          category: parsed.category,
          folderId: targetFolderId,
          tags: parsed.tags.length > 0 ? parsed.tags : ['Markdown'],
          isPinned: false,
        });

        createdCount++;
        lastCreatedId = created.id;
      }

      if (lastCreatedId) {
        setSelectedNoteId(lastCreatedId);
      }

      alert(
        createdCount === 1
          ? `Note Markdown « ${files[0].name} » importée avec succès !`
          : `${createdCount} notes Markdown importées avec succès !`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de l\'import Markdown';
      alert(msg);
      console.error('Erreur import Markdown:', err);
    }
  };

  const handleCreateNewNoteFromMarkdown = async (parsed: ParsedMarkdownNote, customTitle?: string) => {
    try {
      const targetFolderId = isRealFolderId(selectedFolderFilter)
        ? selectedFolderFilter
        : folderId || undefined;

      const created = await addNote({
        title: customTitle || parsed.title,
        content: parsed.content,
        category: parsed.category,
        folderId: targetFolderId,
        tags: parsed.tags.length > 0 ? parsed.tags : ['Markdown'],
        isPinned: false,
      });

      setSelectedNoteId(created.id);
      setIsMarkdownImportModalOpen(false);
      setMarkdownToImport(null);
    } catch (err) {
      console.error('Erreur création note depuis Markdown:', err);
      alert('Impossible de créer la note.');
    }
  };

  const handleInsertAppendMarkdown = (parsed: ParsedMarkdownNote, _customTitle?: string) => {
    if (!currentNote) return;
    const separator = content.trim().length > 0 ? '\n\n---\n\n' : '';
    const nextContent = content + separator + parsed.content;
    setContent(nextContent);
    richContentRef.current = markdownToEditorHtml(nextContent);
    setDocsOverride((prev) => ({
      noteId: currentNote.id,
      html: richContentRef.current!,
      ver: (prev?.ver || 0) + 1,
    }));

    // Fusionner les tags existants avec les tags extraits
    const existingTags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);
    const mergedTags = Array.from(new Set([...existingTags, ...parsed.tags]));
    setTagsInput(mergedTags.join(', '));

    triggerAutoSave(title, nextContent, category, folderId, projectId, mergedTags.join(', '), isPinned, attachments);
    setIsMarkdownImportModalOpen(false);
    setMarkdownToImport(null);
  };

  const handleInsertReplaceMarkdown = (parsed: ParsedMarkdownNote, customTitle?: string) => {
    if (!currentNote) return;
    const nextTitle = customTitle && customTitle !== currentNote.title ? customTitle : title;
    setTitle(nextTitle);
    setContent(parsed.content);
    richContentRef.current = markdownToEditorHtml(parsed.content);
    setDocsOverride((prev) => ({
      noteId: currentNote.id,
      html: richContentRef.current!,
      ver: (prev?.ver || 0) + 1,
    }));

    const existingTags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);
    const mergedTags = Array.from(new Set([...existingTags, ...parsed.tags]));
    setTagsInput(mergedTags.join(', '));

    triggerAutoSave(nextTitle, parsed.content, category, folderId, projectId, mergedTags.join(', '), isPinned, attachments);
    setIsMarkdownImportModalOpen(false);
    setMarkdownToImport(null);
  };

  const folderTree = useMemo(() => buildFolderTree(folders), [folders]);
  const flattenedFolderOptions = useMemo(() => flattenFolderTree(folderTree), [folderTree]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => {
      n.tags?.forEach((t) => set.add(t));
    });
    return Array.from(set);
  }, [notes]);

  const pinnedCount = useMemo(() => notes.filter((n) => n.isPinned).length, [notes]);
  const inkCount = useMemo(() => notes.filter((n) => n.format === 'ink').length, [notes]);
  const unassignedCount = useMemo(() => notes.filter((n) => !n.folderId).length, [notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((note) => {
        // Vues Rapides & Filtre de Dossier
        if (selectedFolderFilter === '__none__') {
          if (note.folderId) return false;
        } else if (selectedFolderFilter === '__pinned__') {
          if (!note.isPinned) return false;
        } else if (selectedFolderFilter === '__ink__') {
          if (note.format !== 'ink') return false;
        } else if (selectedFolderFilter !== null) {
          const descendantIds = getFolderDescendantIds(selectedFolderFilter, folders);
          if (!note.folderId || !descendantIds.has(note.folderId)) return false;
        }
        // Si selectedFolderFilter === null -> "Toutes les notes"

        // Filtre PARA
        if (selectedParaFilter !== 'all' && note.category !== selectedParaFilter) return false;

        // Filtre Tag
        if (selectedTag && !note.tags?.includes(selectedTag)) return false;

        // Recherche
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchTitle = note.title.toLowerCase().includes(query);
          const matchContent = note.content.toLowerCase().includes(query);
          const matchTag = note.tags?.some((t) => t.toLowerCase().includes(query));
          const matchAtt = note.attachments?.some((a) => a.name.toLowerCase().includes(query));
          if (!matchTitle && !matchContent && !matchTag && !matchAtt) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, selectedFolderFilter, folders, selectedParaFilter, selectedTag, searchQuery]);

  return (
    <div className="flex h-screen w-full overflow-hidden animate-in fade-in duration-200 relative">
      <section
        className="flex flex-1 flex-col h-full overflow-hidden bg-transparent relative"
        onDragOver={(e) => {
          if (currentNote && e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            setIsDraggingFile(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDraggingFile(false);
          }
        }}
        onPaste={currentNote ? handleTextareaPaste : undefined}
        onDrop={async (e) => {
          if (!currentNote) return;
          e.preventDefault();
          setIsDraggingFile(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const allFiles = Array.from(e.dataTransfer.files);
            const mdFiles = allFiles.filter((f) => {
              const ext = f.name.toLowerCase().split('.').pop() || '';
              return ['md', 'markdown'].includes(ext);
            });
            const imageFiles = allFiles.filter((f) => {
              const ext = f.name.toLowerCase().split('.').pop() || '';
              return (
                f.type.startsWith('image/') ||
                ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)
              );
            });
            const otherFiles = allFiles.filter(
              (f) => !mdFiles.includes(f) && !imageFiles.includes(f)
            );
            if (mdFiles.length > 0) await handleImportMarkdownFiles(mdFiles);
            if (imageFiles.length > 0) await handleInsertImageFiles(imageFiles, true);
            if (otherFiles.length > 0) await handleAttachFilesToCurrentNote(otherFiles);
          }
        }}
      >
        {isDraggingFile && currentNote && (
          <div
            className="absolute inset-0 z-40 backdrop-blur-sm border-2 border-dashed flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-150"
            style={{
              borderColor: 'var(--accent-primary, #6366f1)',
              backgroundColor: theme === 'dark' ? 'rgba(9,9,11,0.85)' : 'rgba(255,255,255,0.88)',
            }}
          >
            <UploadCloud className="w-14 h-14 animate-bounce mb-3" style={{ color: 'var(--accent-primary, #6366f1)' }} />
            <h3 className="font-bold text-lg">Déposez vos documents ici</h3>
            <p className="text-xs opacity-70 mt-1 max-w-sm">
              Les fichiers Markdown (.md), PDF, images et documents seront automatiquement importés.
            </p>
          </div>
        )}

        {currentNote ? (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Barre supérieure unique et sobre (style Google Docs / Word) */}
            <header
              className={`no-print h-13 px-3 sm:px-4 border-b flex items-center justify-between gap-2 flex-shrink-0 select-none ${
                theme === 'dark'
                  ? 'bg-[#121216] border-zinc-800/80 text-zinc-200'
                  : 'bg-white border-zinc-200 text-zinc-800'
              }`}
            >
              {/* Gauche : Retour + Dossier discret */}
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedNoteId(null)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex-shrink-0 ${
                    theme === 'dark'
                      ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                  }`}
                  title="Retour à la liste des documents"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden xs:inline">Notes</span>
                </button>

                <div className="relative" ref={folderDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsFolderDropdownOpen((prev) => !prev)}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-colors cursor-pointer max-w-[160px] truncate ${
                      theme === 'dark'
                        ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                        : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800'
                    }`}
                    title="Déplacer dans un dossier"
                  >
                    {(() => {
                      const currentF = folders.find((f) => f.id === folderId);
                      const currentEmoji = getFolderEmoji(currentF?.icon);
                      return (
                        <>
                          {currentEmoji ? (
                            <span className="text-xs flex-shrink-0">{currentEmoji}</span>
                          ) : (
                            <Folder
                              className="w-3.5 h-3.5 flex-shrink-0"
                              style={{ color: currentF?.color || undefined }}
                            />
                          )}
                          <span className="truncate">{currentF ? currentF.name : 'Sans dossier'}</span>
                          <ChevronDown className="w-3 h-3 opacity-50 flex-shrink-0" />
                        </>
                      );
                    })()}
                  </button>

                  {isFolderDropdownOpen && (
                    <div
                      className={`absolute left-0 top-full mt-1 w-60 rounded-lg border p-1 shadow-xl z-50 max-h-72 overflow-y-auto scrollbar-thin ${
                        theme === 'dark'
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                          : 'bg-white border-zinc-200 text-zinc-800'
                      }`}
                    >
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider opacity-50 flex items-center justify-between">
                        <span>Dossier</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsFolderDropdownOpen(false);
                            handleOpenCreateFolderModal(null);
                          }}
                          className="cursor-pointer hover:underline"
                          style={{ color: 'var(--accent-text, #818cf8)' }}
                        >
                          + Nouveau
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFolderId('');
                          triggerAutoSave(title, content, category, '', projectId, tagsInput, isPinned, attachments);
                          setIsFolderDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                          theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                        }`}
                      >
                        <span>Sans dossier</span>
                        {!folderId && <Check className="w-3.5 h-3.5" />}
                      </button>
                      {flattenedFolderOptions.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFolderId(f.id);
                            triggerAutoSave(title, content, category, f.id, projectId, tagsInput, isPinned, attachments);
                            setIsFolderDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                            theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                          }`}
                          style={{ paddingLeft: `${10 + f.level * 12}px` }}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            {getFolderEmoji(f.icon) ? (
                              <span>{getFolderEmoji(f.icon)}</span>
                            ) : (
                              <Folder
                                className="w-3.5 h-3.5 flex-shrink-0"
                                style={{ color: f.color || '#6366f1' }}
                              />
                            )}
                            <span className="truncate">{f.name}</span>
                          </span>
                          {folderId === f.id && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {currentNote.format === 'ink' && (
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      const next = e.target.value;
                      setTitle(next);
                      triggerAutoSave(next, content, category, folderId, projectId, tagsInput, isPinned, attachments);
                    }}
                    placeholder="Note manuscrite"
                    className="bg-transparent outline-none text-sm font-semibold truncate max-w-[200px] sm:max-w-[320px] px-2"
                  />
                )}
              </div>

              {/* Droite : Statut sauvegarde + Épingler + PDF + Menu ⋯ */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="text-[11px] opacity-55 hidden sm:inline mr-1">
                  {saveStatus === 'saving' ? 'Enregistrement…' : 'Enregistré'}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const next = !isPinned;
                    setIsPinned(next);
                    triggerAutoSave(title, content, category, folderId, projectId, tagsInput, next, attachments);
                  }}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    isPinned
                      ? 'text-amber-400'
                      : theme === 'dark'
                      ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                      : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                  }`}
                  title={isPinned ? 'Désépingler' : 'Épingler'}
                >
                  <Pin className="w-4 h-4" />
                </button>

                {currentNote.format !== 'ink' && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                        : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                    }`}
                    title="Imprimer ou exporter en PDF (Ctrl+P)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                )}

                <div className="relative" ref={moreMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                        : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                    title="Plus d'actions"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {isMoreMenuOpen && (
                    <div
                      className={`absolute right-0 top-full mt-1.5 w-56 rounded-lg border p-1 shadow-xl z-50 ${
                        theme === 'dark'
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                          : 'bg-white border-zinc-200 text-zinc-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsTemplateModalOpen(true);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                          theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                        }`}
                      >
                        <LayoutTemplate className="w-3.5 h-3.5 opacity-70" />
                        <span>Appliquer un modèle</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          markdownFileInputRef.current?.click();
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                          theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                        }`}
                      >
                        <FileCode className="w-3.5 h-3.5 opacity-70" />
                        <span>Importer Markdown (.md)</span>
                      </button>

                      {currentNote.format !== 'ink' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              window.print();
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                              theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                            }`}
                          >
                            <Download className="w-3.5 h-3.5 opacity-70" />
                            <span>Imprimer / Export PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              handleExportNoteToTex();
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                              theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5 opacity-70" />
                            <span>Exporter en LaTeX (.tex)</span>
                          </button>
                        </>
                      )}

                      <div className={`my-1 border-t ${theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'}`} />

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          handleDeleteNote(currentNote.id);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer ce document</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* Zone principale : Éditeur A4 Word/Docs ou Note Manuscrite existante */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {currentNote.format === 'ink' ? (
                <InkNoteEditor
                  key={currentNote.id}
                  note={currentNote}
                  onSaveInk={handleSaveInk}
                  className="w-full h-full"
                />
              ) : (
                <DocsEditor
                  key={`${currentNote.id}-${docsOverride?.noteId === currentNote.id ? docsOverride.ver : 0}`}
                  noteId={currentNote.id}
                  title={title}
                  onTitleChange={(nextTitle) => {
                    setTitle(nextTitle);
                    triggerAutoSave(nextTitle, content, category, folderId, projectId, tagsInput, isPinned, attachments);
                  }}
                  initialContent={currentNote.content || ''}
                  initialRichContent={
                    docsOverride?.noteId === currentNote.id ? docsOverride.html : currentNote.richContent
                  }
                  onContentChange={({ html, markdown }) => {
                    richContentRef.current = html;
                    setContent(markdown);
                    triggerAutoSave(title, markdown, category, folderId, projectId, tagsInput, isPinned, attachments);
                  }}
                  onRequestImageUpload={() => imageInputRef.current?.click()}
                  onRegisterInsertImage={(fn) => {
                    insertImageIntoDocsRef.current = fn;
                  }}
                />
              )}
            </div>
          </div>
        ) : (
          <NotesLibraryView
            notes={notes}
            folders={folders}
            currentFolderId={isRealFolderId(selectedFolderFilter) ? selectedFolderFilter : null}
            onChangeFolder={(id) => setSelectedFolderFilter(id)}
            onOpenNote={(id) => setSelectedNoteId(id)}
            onQuickCreateTextNote={handleQuickCreateTextNote}
            onOpenCreateNote={() => setIsCreateNoteModalOpen(true)}
            onOpenCreateFolder={(parentId) => handleOpenCreateFolderModal(parentId)}
            onEditFolder={(folder) => handleOpenEditFolderModal(folder)}
            onDeleteFolder={(folder) => handleDeleteFolder(folder.id, folder.name)}
            onOpenTemplates={() => setIsTemplateModalOpen(true)}
            onImportMarkdownClick={() => markdownFileInputRef.current?.click()}
            onImportFiles={(files) => handleImportFilesAsNewNotes(files)}
            onTogglePinNote={handleTogglePinNote}
            onMoveNoteToFolder={handleMoveNoteToFolder}
            onDeleteNote={handleDeleteNote}
          />
        )}
      </section>

      <FolderModal
        isOpen={isFolderModalOpen}
        folders={folders}
        editingFolder={editingFolder}
        defaultParentId={newFolderParentId}
        onClose={() => {
          setIsFolderModalOpen(false);
          setEditingFolder(null);
          setNewFolderParentId(null);
        }}
        onSubmit={handleSaveFolderModal}
      />

      <CreateNoteModal
        isOpen={isCreateNoteModalOpen}
        folders={folders}
        defaultFolderId={isRealFolderId(selectedFolderFilter) ? selectedFolderFilter : null}
        onClose={() => setIsCreateNoteModalOpen(false)}
        onCreate={handleCreateNoteFromModal}
        onOpenTemplates={() => setIsTemplateModalOpen(true)}
        onImportMarkdown={() => markdownFileInputRef.current?.click()}
        onImportDocuments={() => libraryDocImportInputRef.current?.click()}
      />

      <input
        ref={libraryDocImportInputRef}
        type="file"
        multiple
        accept="application/pdf,image/*,.txt,.md,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.ods,.odt,.rtf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportFilesAsNewNotes(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Modal d'Aperçu d'Image Agrandie */}
      {previewImageModal && (
        <div
          onClick={() => setPreviewImageModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
        >
          <div
            className="relative max-w-4xl max-h-[90vh] flex flex-col items-center cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between pb-3 text-white">
              <span className="font-semibold text-sm truncate">{previewImageModal.name}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadAttachment(previewImageModal)}
                  className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger
                </button>
                <button
                  onClick={() => setPreviewImageModal(null)}
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {previewImageModal.dataUrl ? (
              <img
                src={previewImageModal.dataUrl}
                alt={previewImageModal.name}
                className="max-h-[80vh] w-auto rounded-xl object-contain shadow-2xl border border-zinc-700"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-zinc-300 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                <span className="text-sm font-medium">Chargement de l'image haute résolution depuis le Cloud...</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Assistant de Formules LaTeX */}
      <LatexHelperModal
        isOpen={isLatexModalOpen}
        onClose={() => setIsLatexModalOpen(false)}
        onInsert={handleInsertLatexFormula}
      />

      {/* Modal Tutoriel Express LaTeX */}
      <LatexTutorialModal
        isOpen={isLatexTutorialOpen}
        onClose={() => setIsLatexTutorialOpen(false)}
        onCreateExampleNote={handleCreateLatexExampleNote}
      />

      {/* Modal Sélecteur de Modèles de Notes Syntropy */}
      <NoteTemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onSelectTemplate={handleApplyTemplate}
        hasCurrentNote={!!currentNote}
      />

      {/* Input de sélection de fichiers Markdown (.md) */}
      <input
        ref={markdownFileInputRef}
        type="file"
        multiple
        accept=".md,.markdown,text/markdown,text/plain"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportMarkdownFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Input de sélection d'images pour insertion directe dans la note */}
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleInsertImageFiles(e.target.files, true);
            e.target.value = '';
          }
        }}
      />

      {/* Input pour joindre des documents généraux */}
      <input
        ref={editorFilePickerRef}
        type="file"
        multiple
        accept="application/pdf,image/*,.txt,.md,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.ods,.odt,.rtf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleAttachFilesToCurrentNote(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Modal d'Importation & Choix d'Insertion Markdown */}
      <MarkdownImportModal
        isOpen={isMarkdownImportModalOpen}
        onClose={() => {
          setIsMarkdownImportModalOpen(false);
          setMarkdownToImport(null);
        }}
        parsedNote={markdownToImport}
        currentNoteTitle={currentNote?.title}
        onCreateNewNote={handleCreateNewNoteFromMarkdown}
        onInsertAppend={handleInsertAppendMarkdown}
        onInsertReplace={handleInsertReplaceMarkdown}
        isDark={theme === 'dark'}
      />
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
          Chargement de la base de connaissances...
        </div>
      }
    >
      <NotesContent />
    </Suspense>
  );
}
