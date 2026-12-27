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
} from 'lucide-react';
import type {
  InkBackground,
  InkDocument,
  InkEraserMode,
  InkEraserWidthsMap,
  InkPaperColor,
  InkPenTool,
  InkTool,
  InkWidthPreset,
  InkWidthPresetsMap,
} from '@/types';
import { InkEngine, InkUiState } from '@/lib/ink/inkEngine';
import {
  DEFAULT_ERASER_WIDTHS,
  DEFAULT_PEN_WIDTHS,
  HIGHLIGHTER_COLORS,
  INK_COLORS_DARK,
  INK_COLORS_LIGHT,
  PAPER_COLORS,
  TOOL_WIDTH_RANGE,
  getDefaultPenColor,
  isLightPaper,
} from '@/lib/ink/ink';
import { useSettings } from '@/context/SettingsContext';

export interface StylusCanvasProps {
  initialDocument: InkDocument;
  onChange: (doc: InkDocument) => void;
  exportName?: string;
  className?: string;
  /** Hauteur fixe en px (sinon remplit son conteneur parent). */
  height?: number;
}

type PopoverId = 'style' | 'paper' | 'actions' | null;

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

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<InkEngine | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const styleBtnRef = useRef<HTMLButtonElement>(null);
  const paperBtnRef = useRef<HTMLButtonElement>(null);
  const actionsBtnRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Outils & état visuel
  const [tool, setTool] = useState<InkTool>('pen');
  const [eraserMode, setEraserMode] = useState<InkEraserMode>('stroke');
  const [paperColor, setPaperColor] = useState<InkPaperColor>(initialDocument.paperColor || 'dark');
  const [color, setColor] = useState<string>(() => getDefaultPenColor(initialDocument.paperColor || 'dark'));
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

  const [uiState, setUiState] = useState<InkUiState>({
    canUndo: false,
    canRedo: false,
    scale: 1,
    hasSelection: false,
    selectedCount: 0,
    selectionBounds: null,
    hasStrokes: initialDocument.strokes.length > 0,
    view: { x: 0, y: 0, scale: 1 },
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
      setTool((prev) => {
        if (prev === newTool) return prev;
        if (newTool === 'highlighter') {
          setColor((c) => {
            const lc = c.toLowerCase();
            return lc === '#18181b' || lc === '#f4f4f5' || lc === '#ffffff' ? '#facc15' : c;
          });
        } else if (newTool === 'pen' || newTool === 'fountain') {
          setColor((c) => (c.toLowerCase() === '#facc15' ? getDefaultPenColor(paperColor) : c));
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
      onChange: (nextDoc) => onChangeRef.current(nextDoc),
      onUiChange: (nextUi) => setUiState(nextUi),
      onToolShortcut: (shortcutTool) => handleSelectToolRef.current(shortcutTool),
      onToggleShapeAssist: () => setShapeAssist((v) => !v),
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
    });
  }, [tool, eraserMode, color, widthPreset, customWidth, penWidths, eraserWidths, shapeAssist, fingerDraws]);

  // Fermeture popovers au clic extérieur / Escape / resize
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (
        styleBtnRef.current?.contains(target) ||
        paperBtnRef.current?.contains(target) ||
        actionsBtnRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPopover(null);
      setConfirmClear(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
        setConfirmClear(false);
      }
    };
    const onResize = () => {
      setOpenPopover(null);
      setConfirmClear(false);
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
      return;
    }
    const trigger = id === 'style' ? styleBtnRef.current : id === 'paper' ? paperBtnRef.current : actionsBtnRef.current;
    const panelW = id === 'style' ? 276 : id === 'paper' ? 268 : 216;
    setPopoverCoords(computePopoverCoords(trigger, panelW, id === 'actions' ? 'right' : 'left'));
    setConfirmClear(false);
    setOpenPopover(id);
  };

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
    const prevDefault = getDefaultPenColor(paperColor);
    const nextDefault = getDefaultPenColor(pc);
    setPaperColor(pc);
    engineRef.current?.setPaperColor(pc);

    const lc = color.toLowerCase();
    const isContrastIssue =
      (isLightPaper(pc) && (lc === '#ffffff' || lc === '#fff' || lc === '#f4f4f5')) ||
      (!isLightPaper(pc) && (lc === '#18181b' || lc === '#000000' || lc === '#09090b'));

    if (lc === prevDefault.toLowerCase() || isContrastIssue) {
      setColor(nextDefault);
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

  // Exports
  const handleExportPng = async () => {
    if (!engineRef.current) return;
    const blob = await engineRef.current.exportPng();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setOpenPopover(null);
  };

  const handleExportSvg = () => {
    if (!engineRef.current) return;
    const svgStr = engineRef.current.exportSvg();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setOpenPopover(null);
  };

  const handlePrintPdf = () => {
    if (!engineRef.current) return;
    const svgStr = engineRef.current.exportSvg();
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
      doc.write(
        `<!doctype html><html><head><title>${exportName}</title>` +
          `<style>@page{margin:12mm}body{margin:0;display:flex;justify-content:center;align-items:flex-start}svg{max-width:100%;height:auto}</style>` +
          `</head><body>${svgStr}</body></html>`
      );
      doc.close();
      win.focus();
      win.print();
    }
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1000);
    setOpenPopover(null);
  };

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
    { id: 'fountain', label: 'Plume', shortcut: 'F', icon: <Feather className="w-4 h-4" /> },
    { id: 'highlighter', label: 'Surligneur', shortcut: 'H', icon: <Highlighter className="w-4 h-4" /> },
    { id: 'eraser', label: 'Gomme', shortcut: 'E', icon: <Eraser className="w-4 h-4" /> },
    { id: 'lasso', label: 'Lasso', shortcut: 'L', icon: <Lasso className="w-4 h-4" /> },
  ];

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

          {/* Trigger Popover : Couleur & Épaisseur */}
          <button
            ref={styleBtnRef}
            type="button"
            disabled={tool === 'lasso'}
            onClick={() => togglePopover('style')}
            title="Couleur et épaisseur du trait"
            className={`anim-press flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-sm)] border text-xs font-medium transition-colors cursor-pointer flex-shrink-0 disabled:opacity-40 disabled:pointer-events-none ${
              openPopover === 'style'
                ? 'bg-accent-soft border-accent-border text-accent-text'
                : 'bg-elevated border-line text-fg hover:bg-subtle'
            }`}
          >
            {tool === 'eraser' ? (
              <span className="flex items-center justify-center w-4 h-4 rounded-full border-2 border-fg-secondary" />
            ) : (
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                style={{ backgroundColor: color, opacity: tool === 'highlighter' ? 0.65 : 1 }}
              />
            )}
            <span className="font-mono text-[11px] tabular-nums">{formatWidth(effectiveWidth)}px</span>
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
      {openPopover === 'style' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 276 }}
          className="fixed z-[150] p-3.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-3.5 anim-modal-in"
        >
          {tool === 'eraser' ? (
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
                    onChange={(e) => setColor(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {swatches.map((sw) => {
                  const selected = color.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setColor(sw.hex)}
                      title={sw.label}
                      className={`anim-press w-8 h-8 rounded-[var(--radius-sm)] border transition-all cursor-pointer ${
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

          {/* Préréglages + slider libre + remplacement */}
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
        </div>
      )}

      {openPopover === 'paper' && (
        <div
          ref={popoverRef}
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 268 }}
          className="fixed z-[150] p-3.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-3.5 anim-modal-in"
        >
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
          style={{ top: popoverCoords.top, left: popoverCoords.left, width: 216 }}
          className="fixed z-[150] p-1.5 rounded-[var(--radius-md)] bg-surface border border-line-strong shadow-[var(--shadow-modal)] space-y-0.5 anim-modal-in"
        >
          <button
            type="button"
            onClick={handleExportPng}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-accent-text" />
            <span>Exporter en PNG</span>
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-accent-text" />
            <span>Exporter en SVG</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-xs font-medium text-fg hover:bg-elevated transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-fg-secondary" />
            <span>Imprimer / PDF</span>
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
                P Stylo · E Gomme · L Lasso · Espace Déplacer
              </span>
            </div>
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
            {(paperIsLight ? INK_COLORS_LIGHT : INK_COLORS_DARK).slice(0, 4).map((sw) => (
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
