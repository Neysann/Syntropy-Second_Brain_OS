'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Pen,
  Feather,
  Highlighter,
  Eraser,
  Lasso,
  Undo2,
  Redo2,
  Download,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Scan,
  Sparkles,
  Hand,
  Trash2,
  Image as ImageIcon,
  FileCode,
  Printer,
  Copy,
  FileText,
  AlignJustify,
  Grid3x3,
  MoreHorizontal,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Plus,
  ChevronLeft,
  ChevronRight,
  Layers,
  Infinity as InfinityIcon,
  FilePlus2,
  ScrollText,
  Square,
  X,
  Briefcase,
  Pencil,
  Check,
  Minus,
  ArrowUpRight,
  MoveHorizontal,
  Circle,
  Triangle,
  Diamond,
  Type,
  Bold,
  Shapes,
} from 'lucide-react';
import type {
  InkBackground,
  InkDocument,
  InkEraserMode,
  InkEraserWidthsMap,
  InkLayout,
  InkPageOrientation,
  InkPageSize,
  InkPageViewMode,
  InkPaperColor,
  InkPenTool,
  InkShapeKind,
  InkStylusPreset,
  InkTextBlock,
  InkTool,
  InkWidthPreset,
  InkWidthPresetsMap,
} from '@/types';
import { InkEngine, InkUiState } from '@/lib/ink/inkEngine';
import {
  AUTO_COLOR_TOKEN,
  DEFAULT_ERASER_WIDTHS,
  DEFAULT_INK_TOOL_PRESETS,
  DEFAULT_PEN_WIDTHS,
  HIGHLIGHTER_COLORS,
  INK_COLORS_DARK,
  INK_COLORS_LIGHT,
  PAPER_COLORS,
  TEXT_LINE_HEIGHT,
  TOOL_WIDTH_RANGE,
  getDefaultPenColor,
  getPageDimensions,
  isAutoInkHex,
  isLightPaper,
  resolvePresetColor,
  uid,
} from '@/lib/ink/ink';
import { useSettings } from '@/context/SettingsContext';
import { useTheme } from '@/context/ThemeContext';

export interface StylusCanvasProps {
  initialDocument: InkDocument;
  onChange: (doc: InkDocument) => void;
  exportName?: string;
  className?: string;
  /** Hauteur fixe en px (sinon remplit son conteneur parent). */
  height?: number;
}

type PopoverId = 'kit' | 'style' | 'paper' | 'actions' | null;

const PRESET_LABELS: Record<InkWidthPreset, string> = {
  thin: 'Fin',
  medium: 'Moyen',
  thick: 'Épais',
};
const PRESET_ORDER: InkWidthPreset[] = ['thin', 'medium', 'thick'];

const PAPER_OPTIONS: { id: InkPaperColor; label: string; short: string }[] = [
  { id: 'dark', label: 'Fond sombre', short: 'Sombre' },
  { id: 'white', label: 'Blanc pur', short: 'Blanc' },
  { id: 'sepia', label: 'Crème (confort)', short: 'Crème' },
  { id: 'slate', label: 'Ardoise sombre', short: 'Ardoise' },
];

const PATTERN_OPTIONS: { id: InkBackground; label: string }[] = [
  { id: 'dark', label: 'Uni' },
  { id: 'lined', label: 'Ligné' },
  { id: 'grid', label: 'Quadrillé' },
  { id: 'dots', label: 'Pointillé' },
];

const SHAPE_OPTIONS: { id: InkShapeKind; label: string; icon: React.ReactNode }[] = [
  { id: 'line', label: 'Ligne', icon: <Minus className="w-4 h-4 -rotate-45" /> },
  { id: 'arrow', label: 'Flèche', icon: <ArrowUpRight className="w-4 h-4" /> },
  { id: 'double_arrow', label: 'Double', icon: <MoveHorizontal className="w-4 h-4" /> },
  { id: 'rect', label: 'Rectangle', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-3.5 h-3.5" /> },
  { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-3.5 h-3.5" /> },
  { id: 'diamond', label: 'Losange', icon: <Diamond className="w-3.5 h-3.5" /> },
];

function computePopoverCoords(triggerEl: HTMLElement | null, panelW: number, align: 'left' | 'right' = 'left') {
  if (!triggerEl || typeof window === 'undefined') {
    return { top: 56, left: 12 };
  }
  const rect = triggerEl.getBoundingClientRect();
  const margin = 8;
  const top = Math.min(window.innerHeight - 120, rect.bottom + 6);
  let left = align === 'right' ? rect.right - panelW : rect.left;
  left = Math.max(margin, Math.min(window.innerWidth - panelW - margin, left));
  return { top, left };
}

function formatWidth(val: number): string {
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

export const StylusCanvas: React.FC<StylusCanvasProps> = ({
  initialDocument,
  onChange,
  exportName = 'note-manuscrite',
  className = '',
  height,
}) => {
  const { settings, updateSetting } = useSettings();
  const { theme } = useTheme();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<InkEngine | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const kitBtnRef = useRef<HTMLButtonElement>(null);
  const styleBtnRef = useRef<HTMLButtonElement>(null);
  const paperBtnRef = useRef<HTMLButtonElement>(null);
  const actionsBtnRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Outils & état visuel
  const [tool, setTool] = useState<InkTool>('pen');
  const [eraserMode, setEraserMode] = useState<InkEraserMode>('stroke');
  const [paperColor, setPaperColor] = useState<InkPaperColor>(initialDocument.paperColor || 'dark');
  const [colorChoice, setColorChoice] = useState<string>(AUTO_COLOR_TOKEN);
  const color = useMemo(
    () => (colorChoice === AUTO_COLOR_TOKEN ? getDefaultPenColor(paperColor) : colorChoice),
    [colorChoice, paperColor]
  );
  const [widthPreset, setWidthPreset] = useState<InkWidthPreset>('medium');
  const [customWidth, setCustomWidth] = useState<number | undefined>(undefined);
  const [shapeAssist, setShapeAssist] = useState<boolean>(true);
  const [fingerDraws, setFingerDraws] = useState<boolean>(false);
  const [background, setBackground] = useState<InkBackground>(initialDocument.background || 'dark');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Popovers anti-rognage (position: fixed)
  const [openPopover, setOpenPopover] = useState<PopoverId>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number }>({ top: 56, left: 12 });
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [thumbsOpen, setThumbsOpen] = useState<boolean>(false);
  const [confirmDeletePage, setConfirmDeletePage] = useState<number | null>(null);
  const [thumbRevision, setThumbRevision] = useState<number>(0);

  // État Trousse (stylets enregistrés)
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [editingPreset, setEditingPreset] = useState<InkStylusPreset | null>(null);
  const [isNewPreset, setIsNewPreset] = useState<boolean>(false);
  const [confirmDeletePresetId, setConfirmDeletePresetId] = useState<string | null>(null);
  const [confirmResetKit, setConfirmResetKit] = useState<boolean>(false);

  // État Formes & Zones de Texte
  const [shapeKind, setShapeKind] = useState<InkShapeKind>('arrow');
  const [textFontSize, setTextFontSize] = useState<number>(18);
  const [textBold, setTextBold] = useState<boolean>(false);
  const [textEditor, setTextEditor] = useState<InkTextBlock | null>(null);
  const textEditorRef = useRef<HTMLTextAreaElement>(null);

  const [uiState, setUiState] = useState<InkUiState>({
    canUndo: false,
    canRedo: false,
    scale: 1,
    hasSelection: false,
    selectedCount: 0,
    selectionBounds: null,
    hasStrokes: initialDocument.strokes.length > 0 || (initialDocument.textBlocks?.length ?? 0) > 0,
    view: { x: 0, y: 0, scale: 1 },
    layout: initialDocument.layout === 'pages' ? 'pages' : 'infinite',
    pageSize: initialDocument.pageSize || 'a4',
    pageOrientation: initialDocument.pageOrientation || 'portrait',
    pageViewMode: initialDocument.pageViewMode || 'vertical',
    pageCount: Math.max(1, initialDocument.pageCount || 1),
    activePage: 0,
    activePageHasStrokes: false,
    selectedTextBlock: null,
    selectedTextScreenPos: null,
    editingTextId: null,
  });

  // Préréglages d'épaisseur synchronisés avec AppSettings (Firestore)
  const penWidths: InkWidthPresetsMap = useMemo(
    () => settings.inkWidthPresets || DEFAULT_PEN_WIDTHS,
    [settings.inkWidthPresets]
  );
  const eraserWidths: InkEraserWidthsMap = useMemo(
    () => settings.inkEraserWidths || DEFAULT_ERASER_WIDTHS,
    [settings.inkEraserWidths]
  );
  const toolPresets: InkStylusPreset[] = useMemo(
    () => settings.inkToolPresets ?? DEFAULT_INK_TOOL_PRESETS,
    [settings.inkToolPresets]
  );
  const isKitCustomized = useMemo(() => {
    if (toolPresets.length !== DEFAULT_INK_TOOL_PRESETS.length) return true;
    return toolPresets.some((p, idx) => {
      const d = DEFAULT_INK_TOOL_PRESETS[idx];
      return (
        p.id !== d.id ||
        p.name !== d.name ||
        p.tool !== d.tool ||
        p.color !== d.color ||
        p.width !== d.width ||
        Boolean(p.shapeAssist) !== Boolean(d.shapeAssist)
      );
    });
  }, [toolPresets]);

  // Outil pertinent pour les réglages d'épaisseur (lasso hérite de pen en affichage discret)
  const widthToolKey: InkPenTool | 'eraser' =
    tool === 'eraser' ? 'eraser' : tool === 'fountain' ? 'fountain' : tool === 'highlighter' ? 'highlighter' : 'pen';

  const widthRange = TOOL_WIDTH_RANGE[widthToolKey];
  const presetValueForActive =
    widthToolKey === 'eraser' ? eraserWidths[widthPreset] : penWidths[widthToolKey][widthPreset];
  const effectiveWidth = customWidth ?? presetValueForActive;
  const isCustomModified = Math.abs(effectiveWidth - presetValueForActive) >= 0.01;

  const isCustomPresetsSaved = useMemo(() => {
    const penDiff = (Object.keys(DEFAULT_PEN_WIDTHS) as InkPenTool[]).some((t) =>
      PRESET_ORDER.some((p) => penWidths[t][p] !== DEFAULT_PEN_WIDTHS[t][p])
    );
    const erDiff = PRESET_ORDER.some((p) => eraserWidths[p] !== DEFAULT_ERASER_WIDTHS[p]);
    return penDiff || erDiff;
  }, [penWidths, eraserWidths]);

  const swatches = useMemo(() => {
    if (tool === 'highlighter') return HIGHLIGHTER_COLORS;
    return isLightPaper(paperColor) ? INK_COLORS_LIGHT : INK_COLORS_DARK;
  }, [tool, paperColor]);

  // Ref stable pour le changement d'outil depuis les raccourcis clavier du moteur
  const handleSelectTool = useCallback(
    (newTool: InkTool) => {
      setActivePresetId(null);
      setTool((prev) => {
        if (prev === newTool) return prev;
        if (newTool === 'highlighter') {
          setColorChoice((c) => (c === AUTO_COLOR_TOKEN || isAutoInkHex(c, paperColor) ? '#facc15' : c));
        } else if (newTool === 'pen' || newTool === 'fountain' || newTool === 'shape' || newTool === 'text') {
          setColorChoice((c) => (c.toLowerCase() === '#facc15' ? AUTO_COLOR_TOKEN : c));
        }
        return newTool;
      });
      setCustomWidth(undefined);
    },
    [paperColor]
  );

  const handleSelectToolRef = useRef(handleSelectTool);
  useEffect(() => {
    handleSelectToolRef.current = handleSelectTool;
  }, [handleSelectTool]);

  // Initialisation du moteur
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new InkEngine(canvas, {
      doc: initialDocument,
      settings: {
        tool,
        eraserMode,
        color,
        widthPreset,
        customWidth,
        penWidths,
        eraserWidths,
        shapeAssist,
        fingerDraws,
      },
      onChange: (nextDoc) => {
        onChangeRef.current(nextDoc);
        setThumbRevision((r) => r + 1);
      },
      onUiChange: (nextUi) => setUiState(nextUi),
      onToolShortcut: (shortcutTool) => handleSelectToolRef.current(shortcutTool),
      onToggleShapeAssist: () => setShapeAssist((v) => !v),
      onTextEditRequest: (block) => {
        setTextEditor(block);
        setOpenPopover(null);
      },
    });

    engineRef.current = engine;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const toolbarH = 48;
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height - toolbarH);
      engine.resize(w, h, window.devicePixelRatio || 1);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronisation des réglages vers le moteur
  useEffect(() => {
    engineRef.current?.setSettings({
      tool,
      eraserMode,
      color,
      widthPreset,
      customWidth,
      penWidths,
      eraserWidths,
      shapeAssist,
      fingerDraws,
      shapeKind,
      textFontSize,
      textBold,
    });
  }, [tool, eraserMode, color, widthPreset, customWidth, penWidths, eraserWidths, shapeAssist, fingerDraws, shapeKind, textFontSize, textBold]);

  // Focus automatique de la zone de texte inline à l'ouverture
  const activeTextEditorId = textEditor?.id ?? null;
  useEffect(() => {
    if (!activeTextEditorId) return;
    const raf = requestAnimationFrame(() => {
      const el = textEditorRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTextEditorId]);

  // Synchronisation du thème (rafraîchit le fond bureau autour des pages)
  useEffect(() => {
    engineRef.current?.invalidateCache();
  }, [theme]);

  // Fermeture popovers au clic extérieur / Escape / resize
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (
        kitBtnRef.current?.contains(target) ||
        styleBtnRef.current?.contains(target) ||
        paperBtnRef.current?.contains(target) ||
        actionsBtnRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPopover(null);
      setConfirmClear(false);
      setEditingPreset(null);
      setConfirmDeletePresetId(null);
      setConfirmResetKit(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
        setConfirmClear(false);
        setEditingPreset(null);
        setConfirmDeletePresetId(null);
        setConfirmResetKit(false);
      }
    };
    const onResize = () => {
      setOpenPopover(null);
      setConfirmClear(false);
      setEditingPreset(null);
      setConfirmDeletePresetId(null);
      setConfirmResetKit(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [openPopover]);

  const togglePopover = (id: Exclude<PopoverId, null>) => {
    if (openPopover === id) {
      setOpenPopover(null);
      setConfirmClear(false);
      setEditingPreset(null);
      setConfirmDeletePresetId(null);
      setConfirmResetKit(false);
      return;
    }
    const trigger =
      id === 'kit'
        ? kitBtnRef.current
        : id === 'style'
        ? styleBtnRef.current
        : id === 'paper'
        ? paperBtnRef.current
        : actionsBtnRef.current;
    const panelW = id === 'kit' ? 316 : id === 'style' ? 276 : id === 'paper' ? 278 : 236;
    setPopoverCoords(computePopoverCoords(trigger, panelW, id === 'actions' ? 'right' : 'left'));
    setConfirmClear(false);
    setEditingPreset(null);
    setConfirmDeletePresetId(null);
    setConfirmResetKit(false);
    setOpenPopover(id);
  };

  // Actions Trousse (stylets enregistrés -> AppSettings / Firestore)
  const applyStylusPreset = useCallback((preset: InkStylusPreset) => {
    setTool(preset.tool);
    setColorChoice(preset.color === AUTO_COLOR_TOKEN ? AUTO_COLOR_TOKEN : preset.color);
    setCustomWidth(preset.width);
    if (typeof preset.shapeAssist === 'boolean') {
      setShapeAssist(preset.shapeAssist);
    }
    setActivePresetId(preset.id);
  }, []);

  const handleStartNewPreset = () => {
    const baseTool: InkPenTool =
      tool === 'fountain' || tool === 'highlighter' ? tool : 'pen';
    setIsNewPreset(true);
    setConfirmDeletePresetId(null);
    setConfirmResetKit(false);
    setEditingPreset({
      id: `preset-${uid()}`,
      name: '',
      tool: baseTool,
      color: baseTool === 'highlighter' ? '#facc15' : 'auto',
      width: baseTool === 'highlighter' ? 20 : baseTool === 'fountain' ? 5.5 : 2.5,
      shapeAssist: false,
    });
  };

  const handleCaptureCurrentAsPreset = () => {
    if (tool !== 'pen' && tool !== 'fountain' && tool !== 'highlighter') return;
    const isDefaultAuto = (colorChoice === AUTO_COLOR_TOKEN || isAutoInkHex(colorChoice, paperColor)) && tool !== 'highlighter';
    const nextName =
      tool === 'highlighter'
        ? 'Surligneur'
        : tool === 'fountain'
        ? 'Ma plume'
        : 'Mon stylo';
    setIsNewPreset(true);
    setConfirmDeletePresetId(null);
    setConfirmResetKit(false);
    setEditingPreset({
      id: `preset-${uid()}`,
      name: nextName,
      tool,
      color: isDefaultAuto ? AUTO_COLOR_TOKEN : color,
      width: Math.round(effectiveWidth * 2) / 2,
      shapeAssist,
    });
  };

  const handleSaveEditedPreset = () => {
    if (!editingPreset) return;
    const range = TOOL_WIDTH_RANGE[editingPreset.tool];
    const clean: InkStylusPreset = {
      ...editingPreset,
      name: editingPreset.name.trim() || (editingPreset.tool === 'highlighter' ? 'Surligneur' : editingPreset.tool === 'fountain' ? 'Plume' : 'Stylo'),
      width: Math.max(range.min, Math.min(range.max, Math.round(editingPreset.width * 2) / 2)),
    };
    const nextList = isNewPreset
      ? [...toolPresets, clean]
      : toolPresets.map((p) => (p.id === clean.id ? clean : p));
    updateSetting('inkToolPresets', nextList);
    if (activePresetId === clean.id || isNewPreset) {
      applyStylusPreset(clean);
    }
    setEditingPreset(null);
    setIsNewPreset(false);
  };

  const handleDeletePreset = (id: string) => {
    if (confirmDeletePresetId !== id) {
      setConfirmDeletePresetId(id);
      return;
    }
    const nextList = toolPresets.filter((p) => p.id !== id);
    updateSetting('inkToolPresets', nextList);
    if (activePresetId === id) setActivePresetId(null);
    setConfirmDeletePresetId(null);
  };

  const handleResetKit = () => {
    if (!confirmResetKit) {
      setConfirmResetKit(true);
      return;
    }
    updateSetting('inkToolPresets', DEFAULT_INK_TOOL_PRESETS);
    setActivePresetId(null);
    setConfirmResetKit(false);
  };

  const renderToolMiniIcon = (t: InkPenTool, cls = 'w-3.5 h-3.5') =>
    t === 'fountain' ? (
      <Feather className={cls} />
    ) : t === 'highlighter' ? (
      <Highlighter className={cls} />
    ) : (
      <Pen className={cls} />
    );

  // Remplacement d'un préréglage d'épaisseur -> sauvegardé dans AppSettings (Firestore)
  const handleSavePresetWidth = () => {
    const rounded = Math.round(effectiveWidth * 2) / 2;
    if (widthToolKey === 'eraser') {
      const next: InkEraserWidthsMap = {
        ...eraserWidths,
        [widthPreset]: rounded,
      };
      updateSetting('inkEraserWidths', next);
    } else {
      const next: InkWidthPresetsMap = {
        pen: { ...penWidths.pen },
        fountain: { ...penWidths.fountain },
        highlighter: { ...penWidths.highlighter },
      };
      next[widthToolKey][widthPreset] = rounded;
      updateSetting('inkWidthPresets', next);
    }
    setCustomWidth(undefined);
  };

  const handleResetWidthPresets = () => {
    updateSetting('inkWidthPresets', DEFAULT_PEN_WIDTHS);
    updateSetting('inkEraserWidths', DEFAULT_ERASER_WIDTHS);
    setCustomWidth(undefined);
  };

  const handleBackgroundChange = (bg: InkBackground) => {
    setBackground(bg);
    engineRef.current?.setBackground(bg);
  };

  const handlePaperColorChange = (pc: InkPaperColor) => {
    const prevPaper = paperColor;
    setPaperColor(pc);
    engineRef.current?.setPaperColor(pc);

    // Si la couleur courante n'était pas déjà 'auto' mais correspondait à l'ancienne couleur auto, basculer en 'auto'
    if (colorChoice !== AUTO_COLOR_TOKEN && isAutoInkHex(colorChoice, prevPaper) && tool !== 'highlighter') {
      setColorChoice(AUTO_COLOR_TOKEN);
    }
  };

  // Plein écran robuste
  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement && !isFullscreen) {
      try {
        if (el.requestFullscreen) await el.requestFullscreen();
      } catch {
        // Fallback CSS plein écran
      }
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Exports (adaptés au mode Pages et au mode Tableau infini)
  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = async () => {
    if (!engineRef.current) return;
    const isPages = uiState.layout === 'pages';
    const blob = isPages
      ? await engineRef.current.exportPagePng(uiState.activePage)
      : await engineRef.current.exportPng();
    if (!blob) return;
    const suffix = isPages && uiState.pageCount > 1 ? `-p${uiState.activePage + 1}` : '';
    triggerBlobDownload(blob, `${exportName}${suffix}.png`);
    setOpenPopover(null);
  };

  const handleExportAllPagesPng = async () => {
    if (!engineRef.current) return;
    const blob = await engineRef.current.exportAllPagesPng();
    if (!blob) return;
    triggerBlobDownload(blob, `${exportName}-complet.png`);
    setOpenPopover(null);
  };

  const handleExportSvg = () => {
    if (!engineRef.current) return;
    const isPages = uiState.layout === 'pages';
    const svgStr = isPages
      ? engineRef.current.exportPageSvg(uiState.activePage)
      : engineRef.current.exportSvg();
    const suffix = isPages && uiState.pageCount > 1 ? `-p${uiState.activePage + 1}` : '';
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${exportName}${suffix}.svg`);
    setOpenPopover(null);
  };

  const handlePrintPdf = () => {
    if (!engineRef.current) return;
    const isPages = uiState.layout === 'pages';
    const svgs = isPages
      ? engineRef.current.exportAllPagesSvgs()
      : [engineRef.current.exportSvg()];
    const dims = getPageDimensions(uiState.pageSize, uiState.pageOrientation);
    const pageCss = isPages
      ? `@page{size:${dims.w}px ${dims.h}px;margin:0}body{margin:0}.sheet{width:${dims.w}px;height:${dims.h}px;page-break-after:always;break-after:page;overflow:hidden}.sheet:last-child{page-break-after:auto;break-after:auto}.sheet svg{display:block;width:100%;height:100%}`
      : `@page{margin:12mm}body{margin:0;display:flex;justify-content:center;align-items:flex-start}svg{max-width:100%;height:auto}`;
    const bodyHtml = isPages
      ? svgs.map((s) => `<div class="sheet">${s}</div>`).join('')
      : svgs[0];

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    const doc = win?.document;
    if (doc && win) {
      doc.open();
      doc.write(`<!doctype html><html><head><title>${exportName}</title><style>${pageCss}</style></head><body>${bodyHtml}</body></html>`);
      doc.close();
      win.focus();
      win.print();
    }
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
    setOpenPopover(null);
  };

  // Miniatures vectorielles (data URL SVG sûre, calculées hors render dans un effet)
  const [thumbnails, setThumbnails] = useState<{ index: number; src: string }[]>([]);
  useEffect(() => {
    if (!thumbsOpen || uiState.layout !== 'pages') return;
    const engine = engineRef.current;
    if (!engine) return;
    const list = Array.from({ length: uiState.pageCount }, (_, i) => {
      const svg = engine.getPageThumbnailSvg(i) || '';
      return {
        index: i,
        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      };
    });
    setThumbnails(list);
  }, [thumbsOpen, uiState.layout, uiState.pageCount, uiState.pageSize, uiState.pageOrientation, background, paperColor, thumbRevision]);

  const handleClearCanvas = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    engineRef.current?.clearCanvas();
    setConfirmClear(false);
    setOpenPopover(null);
  };

  // Position sécurisée de la mini-barre flottante de sélection lasso
  const selectionBarPos = useMemo(() => {
    if (!uiState.hasSelection || !uiState.selectionBounds) return null;
    const b = uiState.selectionBounds;
    const top = Math.max(8, b.y - 46);
    const left = Math.max(12, b.x + b.w / 2);
    return { top, left };
  }, [uiState.hasSelection, uiState.selectionBounds]);

  const tools: { id: InkTool; label: string; shortcut: string; icon: React.ReactNode }[] = [
    { id: 'pen', label: 'Stylo', shortcut: 'P', icon: <Pen className="w-4 h-4" /> },
    { id: 'highlighter', label: 'Surligneur', shortcut: 'H', icon: <Highlighter className="w-4 h-4" /> },
    { id: 'shape', label: 'Formes & Flèches', shortcut: 'R', icon: <Shapes className="w-4 h-4" /> },
    { id: 'text', label: 'Zone de Texte', shortcut: 'T', icon: <Type className="w-4 h-4" /> },
    { id: 'eraser', label: 'Gomme', shortcut: 'E', icon: <Eraser className="w-4 h-4" /> },
    { id: 'lasso', label: 'Lasso', shortcut: 'L', icon: <Lasso className="w-4 h-4" /> },
  ];

  const activeShapeOption = SHAPE_OPTIONS.find((s) => s.id === shapeKind) || SHAPE_OPTIONS[1];

  const commitInlineText = () => {
    if (!textEditor) return;
    engineRef.current?.commitTextBlock(textEditor);
    setTextEditor(null);
  };

  const cancelInlineText = () => {
    if (!textEditor) return;
    engineRef.current?.cancelTextEdit();
    setTextEditor(null);
  };

  const activePatternLabel = PATTERN_OPTIONS.find((p) => p.id === background)?.label || 'Uni';
  const zoomPercent = Math.round(uiState.scale * 100);
  const paperBg = PAPER_COLORS[paperColor]?.bg || '#0F1016';
  const paperIsLight = isLightPaper(paperColor);

  return (
    <div
      ref={containerRef}
      style={height && !isFullscreen ? { height: `${height}px` } : undefined}
      className={`flex flex-col border border-line bg-surface overflow-hidden select-none ${
        isFullscreen
          ? 'fixed inset-0 z-[100] rounded-none border-0 h-screen w-screen'
          : `${height ? '' : 'h-full'} rounded-[var(--radius-md)] shadow-[var(--shadow-sm)]`
      } ${className}`}
    >
      {/* Barre supérieure compacte Goodnotes / Excalidraw (1 seule ligne) */}
      <div className="flex items-center justify-between gap-2 h-12 px-2.5 bg-surface border-b border-line flex-shrink-0 z-20">
        {/* Gauche : Outils */}
        <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-none min-w-0">
          <div className="flex items-center gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line flex-shrink-0">
            {tools.map((t) => {
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTool(t.id)}
                  title={`${t.label} (${t.shortcut})`}
                  aria-label={t.label}
                  aria-pressed={active}
                  className={`anim-press relative flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg shadow-[var(--shadow-sm)]'
                      : 'text-fg-secondary hover:text-fg hover:bg-subtle'
                  }`}
                >
                  {t.icon}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-line mx-1 flex-shrink-0" />

          {/* Accès rapide Trousse : 4 premiers stylets sur desktop */}
          <div className="hidden lg:flex items-center gap-0.5 flex-shrink-0">
            {toolPresets.slice(0, 4).map((preset) => {
              const resolved = resolvePresetColor(preset.color, paperColor);
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyStylusPreset(preset)}
                  title={`${preset.name} · ${formatWidth(preset.width)}px${preset.shapeAssist ? ' · Formes' : ''}`}
                  aria-label={preset.name}
                  aria-pressed={isActive}
                  className={`anim-press relative flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-accent-soft border-accent-border text-accent-text ring-1 ring-accent'
                      : 'bg-elevated border-line text-fg-secondary hover:text-fg hover:bg-subtle'
                  }`}
                >
                  {renderToolMiniIcon(preset.tool)}
                  <span
                    className="absolute bottom-1 left-1.5 right-1.5 h-[2.5px] rounded-full"
                    style={{
                      backgroundColor: resolved,
                      opacity: preset.tool === 'highlighter' ? 0.75 : 1,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Bouton Trousse (gestion complète des stylets) */}
          <button
            ref={kitBtnRef}
            type="button"
            onClick={() => togglePopover('kit')}
            title="Caisse à outils : stylets enregistrés et personnalisables"
            aria-label="Trousse de stylets"
            className={`anim-press flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer flex-shrink-0 ${
              openPopover === 'kit'
                ? 'bg-accent-soft border-accent-border text-accent-text'
                : 'bg-elevated border-line text-fg hover:bg-subtle'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-accent-text" />
            <span className="hidden xl:inline">Trousse</span>
          </button>

          <div className="h-5 w-px bg-line mx-0.5 flex-shrink-0" />

          {/* Trigger Popover : Couleur, Forme, Taille & Texte */}
          <button
            ref={styleBtnRef}
            type="button"
            disabled={tool === 'lasso'}
            onClick={() => togglePopover('style')}
            title={
              tool === 'shape'
                ? 'Forme, couleur et épaisseur'
                : tool === 'text'
                ? 'Style de texte (couleur, taille, gras)'
                : 'Couleur et épaisseur du trait'
            }
            className={`anim-press flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer flex-shrink-0 disabled:opacity-40 disabled:pointer-events-none ${
              openPopover === 'style'
                ? 'bg-accent-soft border-accent-border text-accent-text'
                : 'bg-elevated border-line text-fg hover:bg-subtle'
            }`}
          >
            {tool === 'eraser' ? (
              <span className="flex items-center justify-center w-4 h-4 rounded-full border-2 border-fg-secondary" />
            ) : tool === 'shape' ? (
              <span className="flex items-center gap-1">
                <span
                  className="w-3 h-3 rounded-full border border-black/20 flex-shrink-0"
                  style={{ backgroundColor: color }}
                />
                {activeShapeOption.icon}
              </span>
            ) : (
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                style={{ backgroundColor: color, opacity: tool === 'highlighter' ? 0.65 : 1 }}
              />
            )}
            <span className="font-mono text-[11px] tabular-nums">
              {tool === 'text' ? `${textFontSize}px` : `${formatWidth(effectiveWidth)}px`}
            </span>
          </button>

          {/* Trigger Popover : Papier & Options */}
          <button
            ref={paperBtnRef}
            type="button"
            onClick={() => togglePopover('paper')}
            title="Feuille, quadrillage et options du stylet"
            className={`anim-press flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer flex-shrink-0 ${
              openPopover === 'paper'
                ? 'bg-accent-soft border-accent-border text-accent-text'
                : 'bg-elevated border-line text-fg hover:bg-subtle'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-fg-secondary" />
            <span className="hidden sm:inline">{activePatternLabel}</span>
            {shapeAssist && (
              <span
                className="hidden md:inline-flex w-1.5 h-1.5 rounded-full bg-accent"
                title="Assistance formes active"
              />
            )}
          </button>
        </div>

        {/* Droite : Historique, Export/Actions, Plein écran */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            disabled={!uiState.canUndo}
            onClick={() => engineRef.current?.undo()}
            title="Annuler (Ctrl+Z)"
            aria-label="Annuler"
            className="anim-press flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border border-line bg-elevated text-fg-secondary hover:text-fg hover:bg-subtle disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!uiState.canRedo}
            onClick={() => engineRef.current?.redo()}
            title="Rétablir (Ctrl+Y)"
            aria-label="Rétablir"
            className="anim-press flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border border-line bg-elevated text-fg-secondary hover:text-fg hover:bg-subtle disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            ref={actionsBtnRef}
            type="button"
            onClick={() => togglePopover('actions')}
            title="Exporter et actions du canevas"
            aria-label="Export et actions"
            className={`anim-press flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer ${
              openPopover === 'actions'
                ? 'bg-accent-soft border-accent-border text-accent-text'
                : 'bg-elevated border-line text-fg hover:bg-subtle'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-accent-text" />
            <span className="hidden lg:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            className={`anim-press flex items-center justify-center w-8 h-8 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
              isFullscreen
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-elevated border-line text-fg-secondary hover:text-fg hover:bg-subtle'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Popovers anti-rognage (position: fixed) */}
      {openPopover === 'kit' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 316 }}
          className="fixed z-[150] p-3.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-3 anim-modal-in max-h-[75vh] overflow-y-auto scrollbar-thin"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-fg">Trousse de stylets</div>
              <div className="text-[10px] text-fg-muted">
                Synchronisée avec votre compte · {toolPresets.length} enregistré{toolPresets.length > 1 ? 's' : ''}
              </div>
            </div>
            {editingPreset && (
              <button
                type="button"
                onClick={() => {
                  setEditingPreset(null);
                  setIsNewPreset(false);
                }}
                className="p-1 rounded-[var(--radius-sm)] text-fg-muted hover:text-fg hover:bg-elevated cursor-pointer"
                aria-label="Annuler l'édition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {editingPreset ? (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Nom</label>
                <input
                  type="text"
                  maxLength={32}
                  value={editingPreset.name}
                  onChange={(e) => setEditingPreset({ ...editingPreset, name: e.target.value })}
                  placeholder="Ex : Stylo cours, Plume titre…"
                  className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-elevated border border-line text-xs text-fg placeholder:text-fg-muted outline-none focus:border-accent"
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Type de stylet</div>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
                  {([
                    { id: 'pen' as InkPenTool, label: 'Stylo' },
                    { id: 'highlighter' as InkPenTool, label: 'Surligneur' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        const r = TOOL_WIDTH_RANGE[opt.id];
                        const clampedW = Math.max(r.min, Math.min(r.max, editingPreset.width));
                        setEditingPreset({
                          ...editingPreset,
                          tool: opt.id,
                          width: clampedW,
                          color:
                            opt.id === 'highlighter' && editingPreset.color === 'auto'
                              ? '#facc15'
                              : editingPreset.color,
                        });
                      }}
                      className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                        editingPreset.tool === opt.id
                          ? 'bg-accent text-accent-fg'
                          : 'text-fg-secondary hover:text-fg'
                      }`}
                    >
                      {renderToolMiniIcon(opt.id, 'w-3 h-3')}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Couleur</span>
                  <label className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline cursor-pointer">
                    <Plus className="w-3 h-3" />
                    <span>Libre</span>
                    <input
                      type="color"
                      value={resolvePresetColor(editingPreset.color, paperColor)}
                      onChange={(e) => setEditingPreset({ ...editingPreset, color: e.target.value })}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {editingPreset.tool !== 'highlighter' && (
                    <button
                      type="button"
                      onClick={() => setEditingPreset({ ...editingPreset, color: AUTO_COLOR_TOKEN })}
                      title="Auto : ivoire sur fond sombre / encre noire sur fond clair"
                      className={`relative flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] border cursor-pointer ${
                        editingPreset.color === AUTO_COLOR_TOKEN
                          ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent'
                          : 'border-line-strong'
                      }`}
                      style={{
                        backgroundColor: getDefaultPenColor(paperColor),
                        color: isLightPaper(paperColor) ? '#f4f4f5' : '#18181b',
                      }}
                    >
                      <span className="font-mono text-[9px] font-bold leading-none">A</span>
                    </button>
                  )}
                  {(editingPreset.tool === 'highlighter'
                    ? HIGHLIGHTER_COLORS
                    : isLightPaper(paperColor)
                    ? INK_COLORS_LIGHT
                    : INK_COLORS_DARK
                  ).map((sw) => {
                    const selected = editingPreset.color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setEditingPreset({ ...editingPreset, color: sw.hex })}
                        title={sw.label}
                        className={`w-6 h-6 rounded-[var(--radius-sm)] border cursor-pointer ${
                          selected
                            ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent'
                            : 'border-line-strong'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Épaisseur</span>
                  <span className="font-mono text-xs text-fg tabular-nums">{formatWidth(editingPreset.width)} px</span>
                </div>
                <div
                  className="flex items-center justify-center h-9 rounded-[var(--radius-sm)] border border-line"
                  style={{ backgroundColor: paperBg }}
                >
                  <div
                    className="w-3/4 rounded-full"
                    style={{
                      height: Math.min(28, Math.max(1.5, editingPreset.width)),
                      backgroundColor: resolvePresetColor(editingPreset.color, paperColor),
                      opacity: editingPreset.tool === 'highlighter' ? 0.5 : 1,
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={TOOL_WIDTH_RANGE[editingPreset.tool].min}
                  max={TOOL_WIDTH_RANGE[editingPreset.tool].max}
                  step={TOOL_WIDTH_RANGE[editingPreset.tool].step}
                  value={editingPreset.width}
                  onChange={(e) => setEditingPreset({ ...editingPreset, width: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--accent)] cursor-pointer h-1.5"
                />
              </div>

              <button
                type="button"
                onClick={() => setEditingPreset({ ...editingPreset, shapeAssist: !editingPreset.shapeAssist })}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer ${
                  editingPreset.shapeAssist
                    ? 'bg-accent-soft border-accent-border text-accent-text'
                    : 'bg-elevated border-line text-fg-secondary'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Assistance formes
                </span>
                <span className="font-mono text-[10px]">{editingPreset.shapeAssist ? 'ON' : 'OFF'}</span>
              </button>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleSaveEditedPreset}
                  className="anim-press flex-1 flex items-center justify-center gap-1.5 h-8 rounded-[var(--radius-sm)] bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isNewPreset ? 'Ajouter' : 'Enregistrer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPreset(null);
                    setIsNewPreset(false);
                  }}
                  className="h-8 px-3 rounded-[var(--radius-sm)] bg-elevated border border-line text-xs font-medium text-fg-secondary hover:text-fg cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                {toolPresets.length === 0 ? (
                  <div className="py-5 text-center text-xs text-fg-muted border border-dashed border-line rounded-[var(--radius-sm)]">
                    Aucun stylet enregistré.
                  </div>
                ) : (
                  toolPresets.map((preset) => {
                    const resolved = resolvePresetColor(preset.color, paperColor);
                    const isActive = activePresetId === preset.id;
                    const confirming = confirmDeletePresetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`flex items-center gap-2 p-1.5 rounded-[var(--radius-sm)] border transition-colors ${
                          isActive
                            ? 'bg-accent-soft border-accent-border'
                            : 'bg-elevated/60 border-line hover:bg-elevated'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            applyStylusPreset(preset);
                            setOpenPopover(null);
                          }}
                          className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                        >
                          <span
                            className="relative flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border border-line-strong flex-shrink-0"
                            style={{ backgroundColor: paperBg, color: resolved }}
                          >
                            {renderToolMiniIcon(preset.tool)}
                            {preset.color === 'auto' && (
                              <span className="absolute -top-1 -right-1 px-1 rounded-[3px] bg-surface border border-line text-[8px] font-mono text-fg-muted leading-tight">
                                A
                              </span>
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-medium text-fg truncate">{preset.name}</span>
                              {preset.shapeAssist && (
                                <Sparkles className="w-3 h-3 text-accent-text flex-shrink-0" />
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-fg-muted tabular-nums">
                              {preset.tool === 'highlighter'
                                ? 'Surligneur'
                                : preset.tool === 'fountain'
                                ? 'Plume'
                                : 'Stylo'}{' '}
                              · {formatWidth(preset.width)} px
                            </div>
                          </div>
                        </button>

                        {confirming ? (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(preset.id)}
                              className="px-1.5 py-1 rounded-[var(--radius-sm)] bg-danger text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Suppr.
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePresetId(null)}
                              className="px-1.5 py-1 rounded-[var(--radius-sm)] bg-surface border border-line text-[10px] text-fg cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewPreset(false);
                                setConfirmDeletePresetId(null);
                                setEditingPreset({ ...preset });
                              }}
                              title="Modifier ce stylet"
                              className="p-1.5 rounded-[var(--radius-sm)] text-fg-muted hover:text-fg hover:bg-subtle cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(preset.id)}
                              title="Supprimer ce stylet"
                              className="p-1.5 rounded-[var(--radius-sm)] text-fg-muted hover:text-danger hover:bg-danger/10 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-line">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleStartNewPreset}
                    className="anim-press flex items-center justify-center gap-1 h-8 rounded-[var(--radius-sm)] bg-accent hover:bg-accent-hover text-accent-fg text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nouveau</span>
                  </button>
                  <button
                    type="button"
                    disabled={tool !== 'pen' && tool !== 'fountain' && tool !== 'highlighter'}
                    onClick={handleCaptureCurrentAsPreset}
                    title="Enregistrer le stylet actuellement configuré"
                    className="anim-press flex items-center justify-center gap-1 h-8 rounded-[var(--radius-sm)] bg-elevated border border-line text-fg text-[11px] font-medium hover:bg-subtle disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Outil actuel</span>
                  </button>
                </div>

                {isKitCustomized && (
                  confirmResetKit ? (
                    <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--radius-sm)] bg-danger/10 border border-danger/30">
                      <span className="text-[10px] font-medium text-danger">Restaurer les 6 par défaut ?</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleResetKit}
                          className="px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-danger text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Oui
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetKit(false)}
                          className="px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-surface border border-line text-[10px] text-fg cursor-pointer"
                        >
                          Non
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetKit(true)}
                      className="w-full flex items-center justify-center gap-1.5 py-1 text-[11px] text-fg-muted hover:text-fg transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Réinitialiser la trousse</span>
                    </button>
                  )
                )}
              </div>
            </>
          )}
        </div>
      )}

      {openPopover === 'style' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: tool === 'shape' ? 296 : 276 }}
          className="fixed z-[150] p-3.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-3.5 anim-modal-in"
        >
          {tool === 'shape' && (
            <div className="space-y-1.5 pb-2.5 border-b border-line">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Forme géométrique</span>
                <span className="text-[10px] font-mono text-fg-muted">Maj = 45°/carré</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {SHAPE_OPTIONS.map((opt) => {
                  const active = shapeKind === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShapeKind(opt.id)}
                      title={opt.label}
                      className={`anim-press flex flex-col items-center gap-0.5 py-1.5 rounded-[var(--radius-sm)] border text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-elevated border-line text-fg-secondary hover:text-fg hover:bg-subtle'
                      }`}
                    >
                      {opt.icon}
                      <span className="truncate w-full text-center px-0.5">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tool === 'text' ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Couleur du texte</span>
                  <label className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline cursor-pointer">
                    <Plus className="w-3 h-3" />
                    <span>Personnaliser</span>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColorChoice(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setColorChoice(AUTO_COLOR_TOKEN)}
                    title="Auto : ivoire sur fond sombre / encre noire sur fond clair"
                    className={`anim-press relative flex items-center justify-center w-full h-8 rounded-[var(--radius-sm)] border cursor-pointer ${
                      colorChoice === AUTO_COLOR_TOKEN
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent scale-105'
                        : 'border-line-strong hover:scale-105'
                    }`}
                    style={{
                      backgroundColor: getDefaultPenColor(paperColor),
                      color: isLightPaper(paperColor) ? '#f4f4f5' : '#18181b',
                    }}
                  >
                    <span className="font-mono text-[10px] font-bold leading-none">A</span>
                  </button>
                  {(isLightPaper(paperColor) ? INK_COLORS_LIGHT : INK_COLORS_DARK).map((sw) => {
                    const selected = colorChoice !== AUTO_COLOR_TOKEN && color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setColorChoice(sw.hex)}
                        title={sw.label}
                        className={`anim-press w-full h-8 rounded-[var(--radius-sm)] border cursor-pointer ${
                          selected
                            ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent scale-105'
                            : 'border-line-strong hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2.5 border-t border-line">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Taille</span>
                  <span className="font-mono text-xs font-medium text-fg tabular-nums">{textFontSize} px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={72}
                  step={1}
                  value={textFontSize}
                  onChange={(e) => setTextFontSize(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--accent)] cursor-pointer h-1.5"
                />
                <button
                  type="button"
                  onClick={() => setTextBold((v) => !v)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer ${
                    textBold
                      ? 'bg-accent-soft border-accent-border text-accent-text'
                      : 'bg-elevated border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Bold className="w-3.5 h-3.5" />
                    Texte en gras
                  </span>
                  <span className="font-mono text-[10px]">{textBold ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>
          ) : tool === 'eraser' ? (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Mode de gomme</div>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
                <button
                  type="button"
                  onClick={() => setEraserMode('stroke')}
                  className={`py-1.5 text-xs font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                    eraserMode === 'stroke' ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                  }`}
                >
                  Trait entier
                </button>
                <button
                  type="button"
                  onClick={() => setEraserMode('pixel')}
                  className={`py-1.5 text-xs font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                    eraserMode === 'pixel' ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                  }`}
                >
                  Précision
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Couleur</span>
                <label
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline cursor-pointer"
                  title="Choisir une couleur personnalisée"
                >
                  <Plus className="w-3 h-3" />
                  <span>Personnaliser</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColorChoice(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className={tool === 'highlighter' ? 'grid grid-cols-6 gap-2' : 'grid grid-cols-4 gap-2'}>
                {tool !== 'highlighter' && (
                  <button
                    type="button"
                    onClick={() => setColorChoice(AUTO_COLOR_TOKEN)}
                    title="Auto : ivoire sur fond sombre / encre noire sur fond clair"
                    className={`anim-press relative flex items-center justify-center w-full h-8 rounded-[var(--radius-sm)] border transition-all cursor-pointer ${
                      colorChoice === AUTO_COLOR_TOKEN
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent scale-105'
                        : 'border-line-strong hover:scale-105'
                    }`}
                    style={{
                      backgroundColor: getDefaultPenColor(paperColor),
                      color: isLightPaper(paperColor) ? '#f4f4f5' : '#18181b',
                    }}
                  >
                    <span className="font-mono text-[10px] font-bold leading-none">A</span>
                  </button>
                )}
                {swatches.map((sw) => {
                  const selected = colorChoice !== AUTO_COLOR_TOKEN && color.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setColorChoice(sw.hex)}
                      title={sw.label}
                      className={`anim-press w-full h-8 rounded-[var(--radius-sm)] border transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface border-transparent scale-105'
                          : 'border-line-strong hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Préréglages + slider libre + remplacement (masqués pour l'outil Texte) */}
          {tool !== 'text' && (
          <div className="space-y-2.5 pt-2.5 border-t border-line">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                {tool === 'eraser' ? 'Rayon de gomme' : 'Épaisseur du trait'}
              </span>
              <span className="font-mono text-xs font-medium text-fg tabular-nums">
                {formatWidth(effectiveWidth)} px
              </span>
            </div>

            {/* Aperçu temps réel */}
            <div
              className="flex items-center justify-center h-11 rounded-[var(--radius-sm)] border border-line"
              style={{ backgroundColor: paperBg }}
            >
              {tool === 'eraser' ? (
                <div
                  className="rounded-full border-2 transition-all duration-75"
                  style={{
                    width: Math.min(40, Math.max(6, effectiveWidth * 1.1)),
                    height: Math.min(40, Math.max(6, effectiveWidth * 1.1)),
                    borderColor: paperIsLight ? '#18181b' : '#f4f4f5',
                  }}
                />
              ) : (
                <div
                  className="w-3/4 rounded-full transition-all duration-75"
                  style={{
                    height: Math.min(34, Math.max(1.5, effectiveWidth)),
                    backgroundColor: color,
                    opacity: tool === 'highlighter' ? 0.5 : 1,
                  }}
                />
              )}
            </div>

            {/* 3 tailles prédéfinies */}
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
              {PRESET_ORDER.map((preset) => {
                const active = widthPreset === preset;
                const val = widthToolKey === 'eraser' ? eraserWidths[preset] : penWidths[widthToolKey][preset];
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setWidthPreset(preset);
                      setCustomWidth(undefined);
                    }}
                    className={`flex flex-col items-center py-1 rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                      active ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg hover:bg-subtle'
                    }`}
                  >
                    <span className="text-[11px] font-medium leading-tight">{PRESET_LABELS[preset]}</span>
                    <span className="font-mono text-[10px] opacity-85 tabular-nums">{formatWidth(val)}</span>
                  </button>
                );
              })}
            </div>

            {/* Slider libre */}
            <input
              type="range"
              min={widthRange.min}
              max={widthRange.max}
              step={widthRange.step}
              value={effectiveWidth}
              onChange={(e) => setCustomWidth(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer h-1.5"
              aria-label="Épaisseur libre"
            />

            {/* Remplacer la taille prédéfinie active */}
            {isCustomModified && (
              <button
                type="button"
                onClick={handleSavePresetWidth}
                className="anim-press w-full flex items-center justify-center gap-1.5 h-8 rounded-[var(--radius-sm)] bg-accent-soft border border-accent-border text-accent-text text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Remplacer « {PRESET_LABELS[widthPreset]} » ({formatWidth(effectiveWidth)} px)</span>
              </button>
            )}

            {isCustomPresetsSaved && (
              <button
                type="button"
                onClick={handleResetWidthPresets}
                className="w-full flex items-center justify-center gap-1.5 py-1 text-[11px] text-fg-muted hover:text-fg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Réinitialiser les tailles par défaut</span>
              </button>
            )}
          </div>
          )}
        </div>
      )}

      {openPopover === 'paper' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 278 }}
          className="fixed z-[150] p-3.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-3.5 anim-modal-in"
        >
          {/* Disposition : Pages (Goodnotes) vs Tableau infini */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Disposition</div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
              {([
                { id: 'pages' as InkLayout, label: 'Pages', icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'infinite' as InkLayout, label: 'Infini', icon: <InfinityIcon className="w-3.5 h-3.5" /> },
              ]).map((opt) => {
                const active = uiState.layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => engineRef.current?.setLayout(opt.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                      active ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {uiState.layout === 'pages' && (
            <div className="space-y-2.5 pb-2.5 border-b border-line">
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Format de page</div>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
                  {([
                    { id: 'a4' as InkPageSize, label: 'A4' },
                    { id: 'a5' as InkPageSize, label: 'A5' },
                    { id: 'letter' as InkPageSize, label: 'Letter' },
                  ]).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => engineRef.current?.setPageConfig(sz.id, uiState.pageOrientation)}
                      className={`py-1 text-[11px] font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                        uiState.pageSize === sz.id ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Orientation</div>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
                    {([
                      { id: 'portrait' as InkPageOrientation, label: 'Port.' },
                      { id: 'landscape' as InkPageOrientation, label: 'Pays.' },
                    ]).map((or) => (
                      <button
                        key={or.id}
                        type="button"
                        onClick={() => engineRef.current?.setPageConfig(uiState.pageSize, or.id)}
                        className={`py-1 text-[10px] font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                          uiState.pageOrientation === or.id ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                        }`}
                      >
                        {or.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Navigation</div>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[var(--radius-sm)] bg-elevated border border-line">
                    {([
                      { id: 'vertical' as InkPageViewMode, label: 'Défil.' },
                      { id: 'single' as InkPageViewMode, label: '1 page' },
                    ]).map((vm) => (
                      <button
                        key={vm.id}
                        type="button"
                        onClick={() => engineRef.current?.setPageViewMode(vm.id)}
                        className={`py-1 text-[10px] font-medium rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                          uiState.pageViewMode === vm.id ? 'bg-accent text-accent-fg' : 'text-fg-secondary hover:text-fg'
                        }`}
                      >
                        {vm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Couleur de feuille */}
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Couleur de feuille</div>
            <div className="grid grid-cols-4 gap-1.5">
              {PAPER_OPTIONS.map((opt) => {
                const active = paperColor === opt.id;
                const pc = PAPER_COLORS[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handlePaperColorChange(opt.id)}
                    title={opt.label}
                    className={`anim-press flex flex-col items-center gap-1 p-1.5 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
                      active ? 'border-accent bg-accent-soft text-fg' : 'border-line bg-elevated text-fg-secondary hover:border-line-strong'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-[3px] border border-line-strong"
                      style={{ backgroundColor: pc.bg }}
                    />
                    <span className="text-[10px] font-medium truncate w-full text-center">{opt.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Motif */}
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Motif du fond</div>
            <div className="grid grid-cols-4 gap-1.5">
              {PATTERN_OPTIONS.map((opt) => {
                const active = background === opt.id;
                const icon =
                  opt.id === 'dark' ? (
                    <FileText className="w-3.5 h-3.5" />
                  ) : opt.id === 'lined' ? (
                    <AlignJustify className="w-3.5 h-3.5" />
                  ) : opt.id === 'grid' ? (
                    <Grid3x3 className="w-3.5 h-3.5" />
                  ) : (
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  );
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleBackgroundChange(opt.id)}
                    className={`anim-press flex flex-col items-center gap-1 py-1.5 rounded-[var(--radius-sm)] border transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft text-accent-text'
                        : 'border-line bg-elevated text-fg-secondary hover:text-fg hover:border-line-strong'
                    }`}
                  >
                    {icon}
                    <span className="text-[10px] font-medium">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-1.5 pt-2.5 border-t border-line">
            <button
              type="button"
              onClick={() => setShapeAssist((v) => !v)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer ${
                shapeAssist
                  ? 'bg-accent-soft border-accent-border text-accent-text'
                  : 'bg-elevated border-line text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" />
                Assistance formes (S)
              </span>
              <span className="font-mono text-[10px]">{shapeAssist ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFingerDraws((v) => !v)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer ${
                fingerDraws
                  ? 'bg-accent-soft border-accent-border text-accent-text'
                  : 'bg-elevated border-line text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="flex items-center gap-2">
                <Hand className="w-3.5 h-3.5" />
                Doigt = dessiner
              </span>
              <span className="font-mono text-[10px]">{fingerDraws ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      )}

      {openPopover === 'actions' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 236 }}
          className="fixed z-[150] p-1.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-0.5 anim-modal-in"
        >
          <button
            type="button"
            onClick={handleExportPng}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-accent-text" />
            <span>
              {uiState.layout === 'pages' && uiState.pageCount > 1
                ? `PNG (page ${uiState.activePage + 1})`
                : 'Exporter en PNG'}
            </span>
          </button>
          {uiState.layout === 'pages' && uiState.pageCount > 1 && (
            <button
              type="button"
              onClick={handleExportAllPagesPng}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-fg-secondary" />
              <span>PNG (toutes les pages)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportSvg}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-accent-text" />
            <span>
              {uiState.layout === 'pages' && uiState.pageCount > 1
                ? `SVG (page ${uiState.activePage + 1})`
                : 'Exporter en SVG'}
            </span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-fg-secondary" />
            <span>
              {uiState.layout === 'pages' && uiState.pageCount > 1
                ? `Imprimer / PDF (${uiState.pageCount} pages)`
                : 'Imprimer / PDF'}
            </span>
          </button>

          <div className="my-1 border-t border-line" />

          {confirmClear ? (
            <div className="p-1.5 rounded-[var(--radius-sm)] bg-danger/10 border border-danger/30 space-y-1.5">
              <div className="text-[11px] font-medium text-danger px-1">Effacer tous les tracés ?</div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="flex-1 py-1 rounded-[var(--radius-sm)] bg-danger text-white text-[11px] font-semibold cursor-pointer hover:opacity-90"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="flex-1 py-1 rounded-[var(--radius-sm)] bg-elevated text-fg text-[11px] font-medium cursor-pointer hover:bg-subtle"
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={!uiState.hasStrokes}
              onClick={handleClearCanvas}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vider le canevas</span>
            </button>
          )}
        </div>
      )}

      {/* Surface de dessin */}
      <div className="relative flex-1 w-full overflow-hidden" style={{ backgroundColor: paperBg }}>
        <canvas ref={canvasRef} tabIndex={0} className="block w-full h-full outline-none touch-none" />

        {/* Indice d'état vide discret */}
        {!uiState.hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div
              className={`flex flex-col items-center gap-1.5 text-center px-4 py-3 rounded-[var(--radius-md)] border ${
                paperIsLight
                  ? 'border-black/10 bg-white/60 text-zinc-600'
                  : 'border-white/10 bg-black/25 text-zinc-400'
              }`}
            >
              <Pen className="w-5 h-5 opacity-60" />
              <span className="text-xs font-medium">Commencez à dessiner au stylet ou à la souris</span>
              <span className="text-[11px] opacity-70 font-mono">
                P Stylo · R Formes · T Texte · E Gomme · L Lasso
              </span>
            </div>
          </div>
        )}

        {/* Éditeur inline pour Zone de Texte (zéro window.prompt) */}
        {textEditor && (
          <textarea
            ref={textEditorRef}
            value={textEditor.text}
            onChange={(e) => setTextEditor({ ...textEditor, text: e.target.value })}
            onBlur={commitInlineText}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                e.preventDefault();
                cancelInlineText();
              } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                commitInlineText();
              }
            }}
            rows={Math.max(1, textEditor.text.split('\n').length)}
            placeholder="Tapez votre texte…"
            style={{
              left: textEditor.x * uiState.view.scale + uiState.view.x,
              top: textEditor.y * uiState.view.scale + uiState.view.y,
              fontSize: Math.max(10, textEditor.fontSize * uiState.view.scale),
              lineHeight: TEXT_LINE_HEIGHT,
              fontWeight: textEditor.bold ? 700 : 400,
              color: textEditor.color,
              minWidth: Math.max(120, 180 * uiState.view.scale),
            }}
            className="absolute z-40 px-1 py-0 bg-transparent border border-dashed border-accent rounded-[3px] outline-none resize-none overflow-hidden whitespace-pre font-sans shadow-xs"
          />
        )}

        {/* Mini-barre flottante pour bloc Texte sélectionné */}
        {uiState.selectedTextBlock && uiState.selectedTextScreenPos && !textEditor && (
          <div
            style={{
              top: Math.max(8, uiState.selectedTextScreenPos.y - 44),
              left: Math.max(12, uiState.selectedTextScreenPos.x + uiState.selectedTextScreenPos.w / 2),
              transform: 'translateX(-50%)',
            }}
            className="absolute z-30 flex items-center gap-1 px-1.5 py-1 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-md)] anim-modal-in"
          >
            <button
              type="button"
              onClick={() => engineRef.current?.editSelectedText()}
              title="Modifier le texte"
              className="anim-press flex items-center gap-1 px-2 h-7 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.duplicateSelectedText()}
              title="Dupliquer (Ctrl+D)"
              className="anim-press flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] text-fg hover:bg-elevated cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                engineRef.current?.updateSelectedTextStyle({ bold: !uiState.selectedTextBlock?.bold })
              }
              title="Gras"
              className={`anim-press flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] cursor-pointer ${
                uiState.selectedTextBlock.bold
                  ? 'bg-accent-soft text-accent-text'
                  : 'text-fg-secondary hover:bg-elevated'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() =>
                engineRef.current?.updateSelectedTextStyle({
                  fontSize: (uiState.selectedTextBlock?.fontSize ?? 18) - 2,
                })
              }
              title="Réduire la taille"
              className="flex items-center justify-center w-6 h-7 rounded-[var(--radius-sm)] text-fg-secondary hover:bg-elevated cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono text-[10px] text-fg tabular-nums min-w-[26px] text-center">
              {Math.round(uiState.selectedTextBlock.fontSize)}
            </span>
            <button
              type="button"
              onClick={() =>
                engineRef.current?.updateSelectedTextStyle({
                  fontSize: (uiState.selectedTextBlock?.fontSize ?? 18) + 2,
                })
              }
              title="Augmenter la taille"
              className="flex items-center justify-center w-6 h-7 rounded-[var(--radius-sm)] text-fg-secondary hover:bg-elevated cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() =>
                engineRef.current?.updateSelectedTextStyle({ color: getDefaultPenColor(paperColor) })
              }
              title="Couleur : Auto (ivoire sur sombre / noir sur clair)"
              className="flex items-center justify-center w-4 h-4 rounded-full border border-line-strong hover:scale-110 transition-transform cursor-pointer"
              style={{
                backgroundColor: getDefaultPenColor(paperColor),
                color: paperIsLight ? '#f4f4f5' : '#18181b',
              }}
            >
              <span className="font-mono text-[8px] font-bold leading-none">A</span>
            </button>
            {(paperIsLight ? INK_COLORS_LIGHT : INK_COLORS_DARK).slice(0, 3).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => engineRef.current?.updateSelectedTextStyle({ color: sw.hex })}
                title={`Couleur : ${sw.label}`}
                className="w-4 h-4 rounded-full border border-line-strong hover:scale-110 transition-transform cursor-pointer"
                style={{ backgroundColor: sw.hex }}
              />
            ))}
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() => engineRef.current?.deleteSelectedText()}
              title="Supprimer (Suppr)"
              className="anim-press flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] text-danger hover:bg-danger/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Mini-barre flottante de sélection lasso */}
        {selectionBarPos && uiState.selectedCount > 0 && (
          <div
            style={{ top: selectionBarPos.top, left: selectionBarPos.left, transform: 'translateX(-50%)' }}
            className="absolute z-30 flex items-center gap-1 px-1.5 py-1 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-md)] anim-modal-in"
          >
            <button
              type="button"
              onClick={() => engineRef.current?.duplicateSelection()}
              title="Dupliquer la sélection (Ctrl+D)"
              className="anim-press flex items-center gap-1 px-2 h-7 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dupliquer</span>
            </button>
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() => engineRef.current?.recolorSelection(getDefaultPenColor(paperColor))}
              title="Recolorer : Auto (ivoire sur sombre / noir sur clair)"
              className="flex items-center justify-center w-5 h-5 rounded-full border border-line-strong hover:scale-110 transition-transform cursor-pointer"
              style={{
                backgroundColor: getDefaultPenColor(paperColor),
                color: paperIsLight ? '#f4f4f5' : '#18181b',
              }}
            >
              <span className="font-mono text-[9px] font-bold leading-none">A</span>
            </button>
            {(paperIsLight ? INK_COLORS_LIGHT : INK_COLORS_DARK).slice(0, 3).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => engineRef.current?.recolorSelection(sw.hex)}
                title={`Recolorer : ${sw.label}`}
                className="w-5 h-5 rounded-full border border-line-strong hover:scale-110 transition-transform cursor-pointer"
                style={{ backgroundColor: sw.hex }}
              />
            ))}
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() => engineRef.current?.deleteSelection()}
              title="Supprimer la sélection (Suppr)"
              className="anim-press flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] text-danger hover:bg-danger/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tiroir de miniatures (mode Pages) */}
        {thumbsOpen && uiState.layout === 'pages' && (
          <aside className="absolute left-0 top-0 bottom-0 w-44 z-30 bg-surface border-r border-line shadow-[var(--shadow-md)] flex flex-col anim-rail-in">
            <div className="flex items-center justify-between px-3 py-2 border-b border-line">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Pages ({uiState.pageCount})
              </span>
              <button
                type="button"
                onClick={() => {
                  setThumbsOpen(false);
                  setConfirmDeletePage(null);
                }}
                aria-label="Fermer les miniatures"
                className="p-1 rounded-[var(--radius-sm)] text-fg-muted hover:text-fg hover:bg-elevated cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 scrollbar-thin">
              {thumbnails.map((th) => {
                const isActive = th.index === uiState.activePage;
                const confirming = confirmDeletePage === th.index;
                return (
                  <div key={th.index} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.goToPage(th.index);
                        setConfirmDeletePage(null);
                      }}
                      className={`group relative w-full rounded-[var(--radius-sm)] overflow-hidden border transition-all cursor-pointer ${
                        isActive
                          ? 'border-accent ring-1 ring-accent'
                          : 'border-line hover:border-line-strong'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={th.src}
                        alt={`Page ${th.index + 1}`}
                        className="block w-full h-auto"
                        draggable={false}
                      />
                      <span
                        className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded-[3px] font-mono text-[10px] font-semibold ${
                          isActive
                            ? 'bg-accent text-accent-fg'
                            : 'bg-black/55 text-white'
                        }`}
                      >
                        {th.index + 1}
                      </span>
                    </button>
                    <div className="flex items-center justify-end gap-1">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              engineRef.current?.deletePage(th.index);
                              setConfirmDeletePage(null);
                            }}
                            className="px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-danger text-white text-[10px] font-semibold cursor-pointer"
                          >
                            Suppr.
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePage(null)}
                            className="px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-elevated text-fg text-[10px] cursor-pointer"
                          >
                            Non
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.duplicatePage(th.index)}
                            title="Dupliquer la page"
                            className="p-1 rounded-[var(--radius-sm)] text-fg-muted hover:text-fg hover:bg-elevated cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {uiState.pageCount > 1 && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePage(th.index)}
                              title="Supprimer la page"
                              className="p-1 rounded-[var(--radius-sm)] text-fg-muted hover:text-danger hover:bg-danger/10 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="p-2 border-t border-line">
              <button
                type="button"
                onClick={() => engineRef.current?.addPage(uiState.activePage)}
                className="anim-press w-full flex items-center justify-center gap-1.5 h-8 rounded-[var(--radius-sm)] bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Nouvelle page</span>
              </button>
            </div>
          </aside>
        )}

        {/* Pilule compacte de navigation Pages (bas-centre, visible uniquement en mode Pages) */}
        {uiState.layout === 'pages' && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 px-1 h-8 rounded-[var(--radius-md)] bg-surface/95 border border-line shadow-[var(--shadow-sm)]">
            <button
              type="button"
              disabled={uiState.activePage <= 0}
              onClick={() => engineRef.current?.prevPage()}
              title="Page précédente (PageUp)"
              aria-label="Page précédente"
              className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setThumbsOpen((v) => !v);
                setConfirmDeletePage(null);
              }}
              title="Afficher les miniatures des pages"
              className={`px-2 h-6 rounded-[var(--radius-sm)] font-mono text-[11px] font-medium tabular-nums cursor-pointer ${
                thumbsOpen
                  ? 'bg-accent-soft text-accent-text'
                  : 'text-fg hover:bg-elevated'
              }`}
            >
              {uiState.activePage + 1} / {uiState.pageCount}
            </button>
            <button
              type="button"
              disabled={uiState.activePage >= uiState.pageCount - 1}
              onClick={() => engineRef.current?.nextPage()}
              title="Page suivante (PageDown)"
              aria-label="Page suivante"
              className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div className="h-4 w-px bg-line mx-0.5" />
            <button
              type="button"
              onClick={() => engineRef.current?.addPage()}
              title="Ajouter une page"
              aria-label="Ajouter une page"
              className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-accent-text hover:bg-accent-soft cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                engineRef.current?.setPageViewMode(
                  uiState.pageViewMode === 'vertical' ? 'single' : 'vertical'
                )
              }
              title={
                uiState.pageViewMode === 'vertical'
                  ? 'Passer en vue 1 page à la fois'
                  : 'Passer en défilement vertical'
              }
              aria-label="Basculer le mode d'affichage des pages"
              className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated cursor-pointer"
            >
              {uiState.pageViewMode === 'vertical' ? (
                <ScrollText className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}

        {/* Pilule compacte de zoom (bas-gauche) */}
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 px-1 h-8 rounded-[var(--radius-md)] bg-surface/95 border border-line shadow-[var(--shadow-sm)]">
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(0.8)}
            title="Dézoomer"
            aria-label="Dézoomer"
            className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.resetView()}
            title="Recentrer / réinitialiser le zoom"
            className="px-1.5 h-6 rounded-[var(--radius-sm)] font-mono text-[11px] font-medium text-fg hover:bg-elevated tabular-nums cursor-pointer min-w-[44px]"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(1.25)}
            title="Zoomer"
            aria-label="Zoomer"
            className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="h-4 w-px bg-line mx-0.5" />
          <button
            type="button"
            onClick={() => engineRef.current?.resetView()}
            title="Ajuster au contenu"
            aria-label="Ajuster au contenu"
            className="flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] text-fg-secondary hover:text-fg hover:bg-elevated cursor-pointer"
          >
            <Scan className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default StylusCanvas;
