// ===================================================================
// Syntropy Stylus — moteur de dessin vectoriel (PointerEvents)
// - Rejet de la paume, pinch-to-zoom / pan, surface illimitée
// - Stylos (bille, plume, surligneur), gommes, lasso, formes
// ===================================================================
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
  InkStroke,
  InkTextBlock,
  InkTool,
  InkWidthPreset,
  InkWidthPresetsMap,
} from '@/types';
import {
  Bounds,
  DEFAULT_ERASER_WIDTHS,
  DEFAULT_PEN_WIDTHS,
  PAGE_GAP,
  boundsIntersect,
  buildShapeStrokes,
  drawBackgroundWorld,
  drawPageSheetWorld,
  drawStroke,
  drawTextBlock,
  getPageDimensions,
  getPageRect,
  getPageStride,
  getStrokePageIndex,
  getTextBlockPageIndex,
  inkAllPagesToSvgList,
  inkPageToSvg,
  inkToSvg,
  getDefaultPenColor,
  isAutoInkHex,
  isLightPaper,
  pointInPolygon,
  recognizeShape,
  renderInkAllPagesToBlob,
  renderInkPageToBlob,
  renderInkToBlob,
  simplifyStroke,
  splitStrokeByCircle,
  strokeBounds,
  strokeHitsCircle,
  textBlockBounds,
  uid,
} from '@/lib/ink/ink';

export interface InkSettings {
  tool: InkTool;
  eraserMode: InkEraserMode;
  color: string;
  widthPreset: InkWidthPreset;
  /** Largeur libre courante (si définie, prioritaire sur widthPreset) */
  customWidth?: number;
  /** Tables de préréglages personnalisables (Fin / Moyen / Épais) */
  penWidths?: InkWidthPresetsMap;
  eraserWidths?: InkEraserWidthsMap;
  shapeAssist: boolean;
  fingerDraws: boolean;
  /** Forme active pour l'outil Formes & Flèches */
  shapeKind?: InkShapeKind;
  /** Taille de police (px monde) pour l'outil Zone de Texte */
  textFontSize?: number;
  /** Gras pour l'outil Zone de Texte */
  textBold?: boolean;
}

export interface InkUiState {
  canUndo: boolean;
  canRedo: boolean;
  scale: number;
  hasSelection: boolean;
  selectedCount: number;
  selectionBounds: { x: number; y: number; w: number; h: number } | null;
  hasStrokes: boolean;
  view: { x: number; y: number; scale: number };
  // Mode Pages
  layout: InkLayout;
  pageSize: InkPageSize;
  pageOrientation: InkPageOrientation;
  pageViewMode: InkPageViewMode;
  pageCount: number;
  activePage: number;
  activePageHasStrokes: boolean;
  // Zones de texte
  selectedTextBlock: InkTextBlock | null;
  selectedTextScreenPos: { x: number; y: number; w: number; h: number } | null;
  editingTextId: string | null;
}

interface HistoryEntry {
  strokes: InkStroke[];
  textBlocks: InkTextBlock[];
  pageCount: number;
}

interface InkEngineOptions {
  doc: InkDocument;
  settings: InkSettings;
  onChange: (doc: InkDocument) => void;
  onUiChange: (ui: InkUiState) => void;
  onToolShortcut?: (tool: InkTool) => void;
  onToggleShapeAssist?: () => void;
  onTextEditRequest?: (block: InkTextBlock) => void;
}

export const PEN_WIDTHS: InkWidthPresetsMap = DEFAULT_PEN_WIDTHS;
const MIN_SCALE = 0.2;
const MAX_SCALE = 6;
const HISTORY_MAX = 60;

type Gesture = 'none' | 'draw' | 'shape' | 'textMove' | 'erase' | 'lassoSelect' | 'lassoMove' | 'lassoScale' | 'pan' | 'pinch';

interface Live {
  tool: InkPenTool;
  points: number[];
  lastT: number;
  lastX: number;
  lastY: number;
  p: number;
  pageRect?: Bounds;
}

function clampPointsToBounds(points: number[], b: Bounds): number[] {
  const out = points.slice();
  for (let i = 0; i < out.length; i += 3) {
    out[i] = Math.max(b.minX, Math.min(b.maxX, out[i]));
    out[i + 1] = Math.max(b.minY, Math.min(b.maxY, out[i + 1]));
  }
  return out;
}

interface Transform {
  dx: number;
  dy: number;
  k: number;
  ox: number;
  oy: number;
}
const IDENTITY: Transform = { dx: 0, dy: 0, k: 1, ox: 0, oy: 0 };

function transformStroke(s: InkStroke, t: Transform): InkStroke {
  const pts = s.points.slice();
  for (let i = 0; i < pts.length; i += 3) {
    pts[i] = t.ox + (pts[i] - t.ox) * t.k + t.dx;
    pts[i + 1] = t.oy + (pts[i + 1] - t.oy) * t.k + t.dy;
  }
  return { ...s, points: pts, width: Math.max(0.5, Math.min(200, s.width * t.k)) };
}

function shiftStrokeY(s: InkStroke, dy: number): InkStroke {
  const pts = s.points.slice();
  for (let i = 1; i < pts.length; i += 3) pts[i] += dy;
  return { ...s, points: pts };
}

function transformBounds(b: Bounds, t: Transform): Bounds {
  const x0 = t.ox + (b.minX - t.ox) * t.k + t.dx;
  const x1 = t.ox + (b.maxX - t.ox) * t.k + t.dx;
  const y0 = t.oy + (b.minY - t.oy) * t.k + t.dy;
  const y1 = t.oy + (b.maxY - t.oy) * t.k + t.dy;
  return { minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minY: Math.min(y0, y1), maxY: Math.max(y0, y1) };
}

export class InkEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cache: HTMLCanvasElement;
  private cctx: CanvasRenderingContext2D;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;

  private strokes: InkStroke[];
  private textBlocks: InkTextBlock[] = [];
  private background: InkBackground;
  private paperColor: InkPaperColor = 'dark';
  private layout: InkLayout = 'infinite';
  private pageSize: InkPageSize = 'a4';
  private pageOrientation: InkPageOrientation = 'portrait';
  private pageViewMode: InkPageViewMode = 'vertical';
  private pageCount = 1;
  private activePage = 0;
  private view = { x: 0, y: 0, scale: 1 };
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private settings: InkSettings;
  private onChange: (doc: InkDocument) => void;
  private onUiChange: (ui: InkUiState) => void;
  private onToolShortcut?: (tool: InkTool) => void;
  private onToggleShapeAssist?: () => void;
  private onTextEditRequest?: (block: InkTextBlock) => void;

  private shapeDraft: {
    kind: InkShapeKind;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    constrain: boolean;
    pageRect?: Bounds;
  } | null = null;
  private selectedTextId: string | null = null;
  private editingTextId: string | null = null;
  private textMoveStart: { wx: number; wy: number; origX: number; origY: number; pageRect?: Bounds } | null = null;
  private lastTextClick: { id: string; t: number } = { id: '', t: 0 };

  private cacheDirty = true;
  private raf = 0;
  private destroyed = false;
  private needsFit = false;
  private boundsCache = new WeakMap<InkStroke, Bounds>();
  private lastUi = '';

  private touches = new Map<number, { x: number; y: number }>();
  private ignored = new Set<number>();
  private gesture: Gesture = 'none';
  private activeId = -1;
  private lastPenTime = 0;
  private penDown = false;
  private spacePan = false;
  private panLast = { x: 0, y: 0 };
  private pinch: { d0: number; mid0: { x: number; y: number }; view0: { x: number; y: number; scale: number } } | null = null;

  private live: Live | null = null;
  private liveStyle: { color: string; width: number } = { color: '#fff', width: 3 };
  private eraseStart: InkStroke[] | null = null;
  private eraseTool: InkEraserMode = 'stroke';
  private lastErase: { x: number; y: number } | null = null;
  private hover: { x: number; y: number } | null = null;

  private lassoPoly: number[] = [];
  private selection: Set<string> | null = null;
  private selBox: Bounds | null = null;
  private tf: Transform = IDENTITY;
  private dragStart = { x: 0, y: 0 };
  private scaleAnchor = { x: 0, y: 0 };
  private scaleStartDist = 1;

  constructor(canvas: HTMLCanvasElement, opts: InkEngineOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.cache = document.createElement('canvas');
    this.cctx = this.cache.getContext('2d')!;
    this.strokes = opts.doc.strokes;
    this.textBlocks = opts.doc.textBlocks ? opts.doc.textBlocks.map((b) => ({ ...b })) : [];
    this.background = opts.doc.background;
    this.paperColor = opts.doc.paperColor || 'dark';
    this.layout = opts.doc.layout === 'pages' ? 'pages' : 'infinite';
    this.pageSize = opts.doc.pageSize || 'a4';
    this.pageOrientation = opts.doc.pageOrientation || 'portrait';
    this.pageViewMode = opts.doc.pageViewMode || 'vertical';
    this.pageCount = Math.max(1, Math.round(opts.doc.pageCount || 1));
    this.activePage = 0;
    this.settings = opts.settings;
    this.onChange = opts.onChange;
    this.onUiChange = opts.onUiChange;
    this.onToolShortcut = opts.onToolShortcut;
    this.onToggleShapeAssist = opts.onToggleShapeAssist;
    this.onTextEditRequest = opts.onTextEditRequest;
    this.needsFit = this.layout === 'pages' || this.strokes.length > 0 || this.textBlocks.length > 0;

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('keydown', this.onKeyDown);
    canvas.addEventListener('keyup', this.onKeyUp);
    this.updateCursor();
  }

  // ------------------------------------------------------------------
  // API publique
  // ------------------------------------------------------------------
  destroy() {
    this.destroyed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onPointerDown);
    c.removeEventListener('pointermove', this.onPointerMove);
    c.removeEventListener('pointerup', this.onPointerUp);
    c.removeEventListener('pointercancel', this.onPointerCancel);
    c.removeEventListener('pointerleave', this.onPointerLeave);
    c.removeEventListener('wheel', this.onWheel);
    c.removeEventListener('contextmenu', this.onContextMenu);
    c.removeEventListener('keydown', this.onKeyDown);
    c.removeEventListener('keyup', this.onKeyUp);
  }

  setSettings(s: InkSettings) {
    const prev = this.settings;
    this.settings = s;
    if (prev.tool !== s.tool && prev.tool === 'lasso') this.clearSelection();
    if (prev.tool !== s.tool && prev.tool === 'text') this.clearTextSelection();
    this.updateCursor();
    this.requestRender();
  }

  setBackground(bg: InkBackground) {
    this.background = bg;
    this.cacheDirty = true;
    this.requestRender();
    this.onChange(this.getDocument());
  }

  setPaperColor(paper: InkPaperColor) {
    const prevPaper = this.paperColor;
    this.paperColor = paper;
    const prevLight = isLightPaper(prevPaper);
    const nextLight = isLightPaper(paper);
    if (prevLight !== nextLight) {
      const nextAuto = getDefaultPenColor(paper);
      let strokesChanged = false;
      const nextStrokes = this.strokes.map((s) => {
        if (s.tool === 'highlighter') return s;
        if (isAutoInkHex(s.color, prevPaper)) {
          strokesChanged = true;
          return { ...s, color: nextAuto };
        }
        return s;
      });
      let textChanged = false;
      const nextText = this.textBlocks.map((tb) => {
        if (isAutoInkHex(tb.color, prevPaper)) {
          textChanged = true;
          return { ...tb, color: nextAuto };
        }
        return tb;
      });
      if (strokesChanged || textChanged) {
        this.commit(
          strokesChanged ? nextStrokes : this.strokes,
          undefined,
          undefined,
          textChanged ? nextText : this.textBlocks
        );
        return;
      }
    }
    this.cacheDirty = true;
    this.requestRender();
    this.onChange(this.getDocument());
  }

  setDocument(doc: InkDocument) {
    this.strokes = doc.strokes;
    this.textBlocks = doc.textBlocks ? doc.textBlocks.map((b) => ({ ...b })) : [];
    this.background = doc.background;
    this.paperColor = doc.paperColor || 'dark';
    this.layout = doc.layout === 'pages' ? 'pages' : 'infinite';
    this.pageSize = doc.pageSize || 'a4';
    this.pageOrientation = doc.pageOrientation || 'portrait';
    this.pageViewMode = doc.pageViewMode || 'vertical';
    this.pageCount = Math.max(1, Math.round(doc.pageCount || 1));
    this.activePage = 0;
    this.selectedTextId = null;
    this.editingTextId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.clearSelection(false);
    this.cacheDirty = true;
    this.needsFit = this.layout === 'pages' || doc.strokes.length > 0 || this.textBlocks.length > 0;
    if (this.cssW > 0) this.applyPendingFit();
    this.emitUi();
    this.requestRender();
  }

  getDocument(): InkDocument {
    return {
      version: 1,
      background: this.background,
      paperColor: this.paperColor,
      strokes: this.strokes,
      ...(this.textBlocks.length > 0 ? { textBlocks: this.textBlocks } : {}),
      layout: this.layout,
      ...(this.layout === 'pages'
        ? {
            pageSize: this.pageSize,
            pageOrientation: this.pageOrientation,
            pageCount: this.pageCount,
            pageViewMode: this.pageViewMode,
          }
        : {}),
    };
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.cache.width = pw;
    this.cache.height = ph;
    this.cacheDirty = true;
    if (cssW > 0 && cssH > 0) this.applyPendingFit();
    this.emitUi();
    this.requestRender();
  }

  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push({ strokes: this.strokes, textBlocks: this.textBlocks, pageCount: this.pageCount });
    this.strokes = prev.strokes;
    this.textBlocks = prev.textBlocks;
    this.pageCount = Math.max(1, prev.pageCount);
    this.activePage = Math.min(this.activePage, this.pageCount - 1);
    this.selectedTextId = null;
    this.editingTextId = null;
    this.afterHistoryChange();
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push({ strokes: this.strokes, textBlocks: this.textBlocks, pageCount: this.pageCount });
    this.strokes = next.strokes;
    this.textBlocks = next.textBlocks;
    this.pageCount = Math.max(1, next.pageCount);
    this.activePage = Math.min(this.activePage, this.pageCount - 1);
    this.selectedTextId = null;
    this.editingTextId = null;
    this.afterHistoryChange();
  }

  // ------------------------------------------------------------------
  // Zones de Texte (annotations clavier)
  // ------------------------------------------------------------------
  commitTextBlock(block: InkTextBlock) {
    this.editingTextId = null;
    const trimmed = block.text.replace(/\s+$/g, '');
    const exists = this.textBlocks.some((b) => b.id === block.id);
    if (!trimmed) {
      if (exists) {
        const nextText = this.textBlocks.filter((b) => b.id !== block.id);
        this.selectedTextId = null;
        this.commit(this.strokes, undefined, undefined, nextText);
      } else {
        this.selectedTextId = null;
        this.cacheDirty = true;
        this.emitUi();
        this.requestRender();
      }
      return;
    }
    const clean: InkTextBlock = { ...block, text: trimmed };
    const nextText = exists
      ? this.textBlocks.map((b) => (b.id === clean.id ? clean : b))
      : [...this.textBlocks, clean];
    this.selectedTextId = clean.id;
    this.commit(this.strokes, undefined, undefined, nextText);
  }

  cancelTextEdit() {
    this.editingTextId = null;
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
  }

  editSelectedText() {
    if (!this.selectedTextId) return;
    const b = this.textBlocks.find((tb) => tb.id === this.selectedTextId);
    if (!b) return;
    this.editingTextId = b.id;
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
    this.onTextEditRequest?.({ ...b });
  }

  updateSelectedTextStyle(partial: { color?: string; fontSize?: number; bold?: boolean }) {
    if (!this.selectedTextId) return;
    const id = this.selectedTextId;
    const nextText = this.textBlocks.map((tb) => {
      if (tb.id !== id) return tb;
      return {
        ...tb,
        ...(partial.color !== undefined ? { color: partial.color } : {}),
        ...(partial.fontSize !== undefined
          ? { fontSize: Math.max(8, Math.min(96, Math.round(partial.fontSize))) }
          : {}),
        ...(partial.bold !== undefined ? { bold: partial.bold } : {}),
      };
    });
    this.commit(this.strokes, undefined, undefined, nextText);
  }

  duplicateSelectedText() {
    if (!this.selectedTextId) return;
    const b = this.textBlocks.find((tb) => tb.id === this.selectedTextId);
    if (!b) return;
    const offset = 20 / Math.max(0.25, this.view.scale);
    const clone: InkTextBlock = { ...b, id: uid(), x: b.x + offset, y: b.y + offset };
    this.selectedTextId = clone.id;
    this.commit(this.strokes, undefined, undefined, [...this.textBlocks, clone]);
  }

  deleteSelectedText() {
    if (!this.selectedTextId) return;
    const id = this.selectedTextId;
    this.selectedTextId = null;
    this.editingTextId = null;
    this.commit(this.strokes, undefined, undefined, this.textBlocks.filter((tb) => tb.id !== id));
  }

  clearTextSelection() {
    if (!this.selectedTextId && !this.editingTextId) return;
    this.selectedTextId = null;
    this.emitUi();
    this.requestRender();
  }

  // ------------------------------------------------------------------
  // Mode Pages (Goodnotes)
  // ------------------------------------------------------------------
  setLayout(layout: InkLayout) {
    if (this.layout === layout) return;
    this.layout = layout;
    if (layout === 'pages') {
      // Si des tracés existent déjà, calculer un nombre minimal de pages pour les couvrir
      if (this.strokes.length > 0) {
        let maxY = 0;
        for (const s of this.strokes) {
          const b = this.boundsOf(s);
          if (b.maxY > maxY) maxY = b.maxY;
        }
        const stride = getPageStride(this.pageSize, this.pageOrientation);
        this.pageCount = Math.max(1, Math.min(200, Math.ceil(Math.max(1, maxY) / stride)));
      } else {
        this.pageCount = Math.max(1, this.pageCount);
      }
      this.activePage = 0;
      this.fitPage(0, 'top');
    } else {
      this.cacheDirty = true;
      this.emitUi();
      this.requestRender();
    }
    this.onChange(this.getDocument());
  }

  setPageConfig(size: InkPageSize, orientation: InkPageOrientation) {
    if (this.pageSize === size && this.pageOrientation === orientation) return;
    this.pageSize = size;
    this.pageOrientation = orientation;
    if (this.layout === 'pages') {
      this.fitPage(this.activePage, this.pageViewMode === 'single' ? 'center' : 'top');
    }
    this.onChange(this.getDocument());
  }

  setPageViewMode(mode: InkPageViewMode) {
    if (this.pageViewMode === mode) return;
    this.pageViewMode = mode;
    this.clearSelection(false);
    if (this.layout === 'pages') {
      this.fitPage(this.activePage, mode === 'single' ? 'center' : 'top');
    }
    this.onChange(this.getDocument());
  }

  goToPage(index: number) {
    if (this.layout !== 'pages') return;
    const clamped = Math.max(0, Math.min(this.pageCount - 1, index));
    this.activePage = clamped;
    this.clearSelection(false);
    this.fitPage(clamped, this.pageViewMode === 'single' ? 'center' : 'top');
  }

  nextPage() {
    if (this.activePage < this.pageCount - 1) this.goToPage(this.activePage + 1);
  }

  prevPage() {
    if (this.activePage > 0) this.goToPage(this.activePage - 1);
  }

  addPage(afterIndex?: number) {
    if (this.layout !== 'pages') return;
    const insertAt =
      typeof afterIndex === 'number'
        ? Math.max(0, Math.min(this.pageCount, afterIndex + 1))
        : this.pageCount;
    const stride = getPageStride(this.pageSize, this.pageOrientation);
    let nextStrokes = this.strokes;
    let nextText = this.textBlocks;
    if (insertAt < this.pageCount) {
      nextStrokes = this.strokes.map((s) => {
        const pi = getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount);
        return pi >= insertAt ? shiftStrokeY(s, stride) : s;
      });
      nextText = this.textBlocks.map((tb) => {
        const pi = getTextBlockPageIndex(tb, this.pageSize, this.pageOrientation, this.pageCount);
        return pi >= insertAt ? { ...tb, y: tb.y + stride } : tb;
      });
    }
    this.commit(nextStrokes, undefined, this.pageCount + 1, nextText);
    this.activePage = insertAt;
    this.fitPage(insertAt, this.pageViewMode === 'single' ? 'center' : 'top');
  }

  duplicatePage(index: number) {
    if (this.layout !== 'pages' || index < 0 || index >= this.pageCount) return;
    const stride = getPageStride(this.pageSize, this.pageOrientation);
    const shifted: InkStroke[] = [];
    const clones: InkStroke[] = [];
    for (const s of this.strokes) {
      const pi = getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount);
      if (pi === index) {
        shifted.push(s);
        clones.push({ ...shiftStrokeY(s, stride), id: uid() });
      } else if (pi > index) {
        shifted.push(shiftStrokeY(s, stride));
      } else {
        shifted.push(s);
      }
    }
    const nextText: InkTextBlock[] = [];
    for (const tb of this.textBlocks) {
      const pi = getTextBlockPageIndex(tb, this.pageSize, this.pageOrientation, this.pageCount);
      if (pi === index) {
        nextText.push(tb);
        nextText.push({ ...tb, id: uid(), y: tb.y + stride });
      } else if (pi > index) {
        nextText.push({ ...tb, y: tb.y + stride });
      } else {
        nextText.push(tb);
      }
    }
    this.commit([...shifted, ...clones], undefined, this.pageCount + 1, nextText);
    this.activePage = index + 1;
    this.fitPage(this.activePage, this.pageViewMode === 'single' ? 'center' : 'top');
  }

  deletePage(index: number) {
    if (this.layout !== 'pages' || this.pageCount <= 1 || index < 0 || index >= this.pageCount) return;
    const stride = getPageStride(this.pageSize, this.pageOrientation);
    const nextStrokes: InkStroke[] = [];
    for (const s of this.strokes) {
      const pi = getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount);
      if (pi === index) continue;
      if (pi > index) nextStrokes.push(shiftStrokeY(s, -stride));
      else nextStrokes.push(s);
    }
    const nextText: InkTextBlock[] = [];
    for (const tb of this.textBlocks) {
      const pi = getTextBlockPageIndex(tb, this.pageSize, this.pageOrientation, this.pageCount);
      if (pi === index) continue;
      if (pi > index) nextText.push({ ...tb, y: tb.y - stride });
      else nextText.push(tb);
    }
    this.clearSelection(false);
    this.selectedTextId = null;
    const nextCount = this.pageCount - 1;
    this.commit(nextStrokes, undefined, nextCount, nextText);
    this.activePage = Math.min(index, nextCount - 1);
    this.fitPage(this.activePage, this.pageViewMode === 'single' ? 'center' : 'top');
  }

  getPageThumbnailSvg(index: number): string {
    return inkPageToSvg(this.getDocument(), index);
  }

  async exportPagePng(index = this.activePage): Promise<Blob | null> {
    return renderInkPageToBlob(this.getDocument(), index);
  }

  async exportAllPagesPng(): Promise<Blob | null> {
    return renderInkAllPagesToBlob(this.getDocument());
  }

  exportPageSvg(index = this.activePage): string {
    return inkPageToSvg(this.getDocument(), index);
  }

  exportAllPagesSvgs(): string[] {
    return inkAllPagesToSvgList(this.getDocument());
  }

  clearCanvas() {
    this.clear();
  }

  clear() {
    if (this.strokes.length === 0 && this.textBlocks.length === 0) return;
    this.selectedTextId = null;
    this.editingTextId = null;
    this.commit([], undefined, undefined, []);
    this.clearSelection(false);
  }

  deleteSelection() {
    if (!this.selection) return;
    const sel = this.selection;
    this.clearSelection(false);
    this.commit(this.strokes.filter((s) => !sel.has(s.id)));
  }

  duplicateSelection() {
    if (!this.selection || this.selection.size === 0) return;
    const offset = 24 / Math.max(0.25, this.view.scale);
    const clones: InkStroke[] = [];
    const newIds = new Set<string>();
    let box: Bounds | null = null;
    for (const s of this.strokes) {
      if (!this.selection.has(s.id)) continue;
      const pts: number[] = [];
      for (let i = 0; i < s.points.length; i += 3) {
        pts.push(s.points[i] + offset, s.points[i + 1] + offset, s.points[i + 2]);
      }
      const clone: InkStroke = { ...s, id: uid(), points: pts };
      clones.push(clone);
      newIds.add(clone.id);
      const b = this.boundsOf(clone);
      box = box
        ? {
            minX: Math.min(box.minX, b.minX),
            minY: Math.min(box.minY, b.minY),
            maxX: Math.max(box.maxX, b.maxX),
            maxY: Math.max(box.maxY, b.maxY),
          }
        : { ...b };
    }
    if (clones.length === 0) return;
    this.selection = newIds;
    this.selBox = box;
    this.commit([...this.strokes, ...clones]);
  }

  recolorSelection(color: string) {
    if (!this.selection || this.selection.size === 0) return;
    const sel = this.selection;
    const next = this.strokes.map((s) => (sel.has(s.id) ? { ...s, color } : s));
    this.commit(next);
  }

  zoomBy(factor: number) {
    this.zoomAt(this.cssW / 2, this.cssH / 2, factor);
  }

  resetView() {
    this.fitContent();
  }

  async exportPng(): Promise<Blob | null> {
    return renderInkToBlob(this.getDocument());
  }

  exportSvg(): string {
    return inkToSvg(this.getDocument());
  }

  focus() {
    this.canvas.focus({ preventScroll: true });
  }

  invalidateCache() {
    this.cacheDirty = true;
    this.requestRender();
  }

  getView() {
    return { ...this.view };
  }

  clientToWorld(clientX: number, clientY: number) {
    const p = this.pos({ clientX, clientY });
    return this.toWorld(p);
  }

  worldToScreen(worldX: number, worldY: number) {
    return {
      x: worldX * this.view.scale + this.view.x,
      y: worldY * this.view.scale + this.view.y,
    };
  }

  getCenterWorld() {
    return this.toWorld({ x: this.cssW / 2, y: this.cssH / 2 });
  }

  private getAccentColor(): string {
    if (typeof window === 'undefined') return '#726EFF';
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim()
      || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    return raw || '#726EFF';
  }

  private getActivePenWidth(penTool: InkPenTool): number {
    if (typeof this.settings.customWidth === 'number' && Number.isFinite(this.settings.customWidth)) {
      return this.settings.customWidth;
    }
    const table = this.settings.penWidths || DEFAULT_PEN_WIDTHS;
    return table[penTool][this.settings.widthPreset];
  }

  private getActiveEraserRadius(): number {
    if (typeof this.settings.customWidth === 'number' && Number.isFinite(this.settings.customWidth)) {
      return this.settings.customWidth;
    }
    const table = this.settings.eraserWidths || DEFAULT_ERASER_WIDTHS;
    return table[this.settings.widthPreset];
  }

  // ------------------------------------------------------------------
  // État / historique
  // ------------------------------------------------------------------
  private commit(
    next: InkStroke[],
    prevOverride?: InkStroke[],
    nextPageCount?: number,
    nextTextBlocks?: InkTextBlock[]
  ) {
    this.undoStack.push({
      strokes: prevOverride ?? this.strokes,
      textBlocks: this.textBlocks,
      pageCount: this.pageCount,
    });
    if (this.undoStack.length > HISTORY_MAX) this.undoStack.shift();
    this.redoStack = [];
    this.strokes = next;
    if (nextTextBlocks !== undefined) this.textBlocks = nextTextBlocks;
    if (typeof nextPageCount === 'number') this.pageCount = Math.max(1, nextPageCount);
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
    this.onChange(this.getDocument());
  }

  private afterHistoryChange() {
    this.clearSelection(false);
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
    this.onChange(this.getDocument());
  }

  private clearSelection(render = true) {
    this.selection = null;
    this.selBox = null;
    this.tf = IDENTITY;
    this.cacheDirty = true;
    if (render) {
      this.emitUi();
      this.requestRender();
    }
  }

  private emitUi() {
    let selectionBounds: { x: number; y: number; w: number; h: number } | null = null;
    if (this.selection && this.selBox) {
      const a = this.toScreen(this.selBox.minX, this.selBox.minY);
      const c = this.toScreen(this.selBox.maxX, this.selBox.maxY);
      selectionBounds = {
        x: Math.round(a.x),
        y: Math.round(a.y),
        w: Math.round(c.x - a.x),
        h: Math.round(c.y - a.y),
      };
    }
    let activePageHasStrokes = this.strokes.length > 0 || this.textBlocks.length > 0;
    if (this.layout === 'pages') {
      activePageHasStrokes =
        this.strokes.some(
          (s) => getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount) === this.activePage
        ) ||
        this.textBlocks.some(
          (tb) => getTextBlockPageIndex(tb, this.pageSize, this.pageOrientation, this.pageCount) === this.activePage
        );
    }
    const selectedTextBlock = this.selectedTextId
      ? this.textBlocks.find((tb) => tb.id === this.selectedTextId) ?? null
      : null;
    let selectedTextScreenPos: { x: number; y: number; w: number; h: number } | null = null;
    if (selectedTextBlock) {
      const tbB = textBlockBounds(selectedTextBlock);
      const a = this.toScreen(tbB.minX, tbB.minY);
      const c = this.toScreen(tbB.maxX, tbB.maxY);
      selectedTextScreenPos = {
        x: Math.round(a.x),
        y: Math.round(a.y),
        w: Math.round(c.x - a.x),
        h: Math.round(c.y - a.y),
      };
    }
    const ui: InkUiState = {
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      scale: Math.round(this.view.scale * 100) / 100,
      hasSelection: !!this.selection,
      selectedCount: this.selection ? this.selection.size : 0,
      selectionBounds,
      hasStrokes: this.strokes.length > 0 || this.textBlocks.length > 0,
      view: { ...this.view },
      layout: this.layout,
      pageSize: this.pageSize,
      pageOrientation: this.pageOrientation,
      pageViewMode: this.pageViewMode,
      pageCount: this.pageCount,
      activePage: this.activePage,
      activePageHasStrokes,
      selectedTextBlock,
      selectedTextScreenPos,
      editingTextId: this.editingTextId,
    };
    const key = JSON.stringify(ui);
    if (key === this.lastUi) return;
    this.lastUi = key;
    this.onUiChange(ui);
  }

  // ------------------------------------------------------------------
  // Vue
  // ------------------------------------------------------------------
  private applyPendingFit() {
    if (!this.needsFit) return;
    this.needsFit = false;
    if (this.layout === 'pages') {
      this.fitPage(this.activePage, this.pageViewMode === 'single' ? 'center' : 'top');
    } else {
      this.fitContent(1);
    }
  }

  private fitPage(index: number, align: 'top' | 'center' = 'center') {
    if (this.cssW === 0 || this.cssH === 0) return;
    const { w, h } = getPageDimensions(this.pageSize, this.pageOrientation);
    const rect = getPageRect(index, this.pageSize, this.pageOrientation);
    const padX = Math.min(48, this.cssW * 0.06);
    const padY = Math.min(40, this.cssH * 0.06);
    const scaleByW = (this.cssW - padX * 2) / w;
    const scaleByH = (this.cssH - padY * 2) / h;
    const scale = Math.max(
      MIN_SCALE,
      Math.min(1.35, align === 'top' ? Math.min(scaleByW, 1.15) : Math.min(scaleByW, scaleByH))
    );
    const x = (this.cssW - w * scale) / 2;
    const y = align === 'center' ? (this.cssH - h * scale) / 2 - rect.minY * scale : padY - rect.minY * scale;
    this.view = { scale, x, y };
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
  }

  private syncActivePageFromView() {
    if (this.layout !== 'pages' || this.pageViewMode !== 'vertical' || this.cssH === 0) return;
    const centerWorldY = (this.cssH / 2 - this.view.y) / this.view.scale;
    const stride = getPageStride(this.pageSize, this.pageOrientation);
    const idx = Math.max(0, Math.min(this.pageCount - 1, Math.floor(Math.max(0, centerWorldY + PAGE_GAP / 2) / stride)));
    if (idx !== this.activePage) this.activePage = idx;
  }

  private fitContent(maxScale = 1.5) {
    if (this.layout === 'pages') {
      this.fitPage(this.activePage, this.pageViewMode === 'single' ? 'center' : 'top');
      return;
    }
    if (this.strokes.length === 0 || this.cssW === 0) {
      this.view = { x: 0, y: 0, scale: 1 };
    } else {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const s of this.strokes) {
        const b = this.boundsOf(s);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
      const pad = 48;
      const w = Math.max(1, maxX - minX + pad * 2);
      const h = Math.max(1, maxY - minY + pad * 2);
      const scale = Math.max(MIN_SCALE, Math.min(maxScale, this.cssW / w, this.cssH / h));
      this.view = {
        scale,
        x: (this.cssW - (maxX - minX) * scale) / 2 - minX * scale,
        y: (this.cssH - (maxY - minY) * scale) / 2 - minY * scale,
      };
    }
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
  }

  private zoomAt(sx: number, sy: number, factor: number) {
    const v = this.view;
    const ns = Math.max(MIN_SCALE, Math.min(MAX_SCALE, v.scale * factor));
    const wx = (sx - v.x) / v.scale;
    const wy = (sy - v.y) / v.scale;
    this.view = { scale: ns, x: sx - wx * ns, y: sy - wy * ns };
    this.cacheDirty = true;
    this.emitUi();
    this.requestRender();
  }

  private boundsOf(s: InkStroke): Bounds {
    let b = this.boundsCache.get(s);
    if (!b) {
      b = strokeBounds(s);
      this.boundsCache.set(s, b);
    }
    return b;
  }

  private pos(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    const sx = r.width > 0 ? this.cssW / r.width : 1;
    const sy = r.height > 0 ? this.cssH / r.height : 1;
    return {
      x: (e.clientX - r.left) * sx,
      y: (e.clientY - r.top) * sy,
    };
  }

  private toWorld(p: { x: number; y: number }) {
    return { x: (p.x - this.view.x) / this.view.scale, y: (p.y - this.view.y) / this.view.scale };
  }

  private findPageRectAtPoint(wx: number, wy: number): Bounds | null {
    if (this.layout !== 'pages') return null;
    const startIdx = this.pageViewMode === 'single' ? this.activePage : 0;
    const endIdx = this.pageViewMode === 'single' ? this.activePage : this.pageCount - 1;
    for (let i = startIdx; i <= endIdx; i++) {
      const r = getPageRect(i, this.pageSize, this.pageOrientation);
      if (wx >= r.minX && wx <= r.maxX && wy >= r.minY && wy <= r.maxY) {
        return r;
      }
    }
    return null;
  }

  private toScreen(x: number, y: number) {
    return { x: x * this.view.scale + this.view.x, y: y * this.view.scale + this.view.y };
  }

  private updateCursor() {
    let c = 'crosshair';
    if (this.gesture === 'pan' || this.spacePan) c = this.gesture === 'pan' ? 'grabbing' : 'grab';
    else if (this.settings.tool === 'eraser') c = 'none';
    else if (this.settings.tool === 'lasso') c = 'default';
    else if (this.settings.tool === 'text') c = 'text';
    this.canvas.style.cursor = c;
  }

  private hitTestTextBlock(wx: number, wy: number): InkTextBlock | null {
    const singleOnly = this.layout === 'pages' && this.pageViewMode === 'single';
    for (let i = this.textBlocks.length - 1; i >= 0; i--) {
      const tb = this.textBlocks[i];
      if (singleOnly && getTextBlockPageIndex(tb, this.pageSize, this.pageOrientation, this.pageCount) !== this.activePage) {
        continue;
      }
      const b = textBlockBounds(tb);
      if (wx >= b.minX - 6 && wx <= b.maxX + 6 && wy >= b.minY - 6 && wy <= b.maxY + 6) {
        return tb;
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // Événements
  // ------------------------------------------------------------------
  private onContextMenu = (e: Event) => e.preventDefault();

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (mod && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
    } else if (mod && key === 'y') {
      e.preventDefault();
      this.redo();
    } else if (mod && key === 'd') {
      if (this.selection) {
        e.preventDefault();
        this.duplicateSelection();
      } else if (this.selectedTextId) {
        e.preventDefault();
        this.duplicateSelectedText();
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.selection) {
        e.preventDefault();
        this.deleteSelection();
      } else if (this.selectedTextId) {
        e.preventDefault();
        this.deleteSelectedText();
      }
    } else if (e.key === 'Escape') {
      if (this.selection) this.clearSelection();
      if (this.selectedTextId) this.clearTextSelection();
    } else if (e.key === ' ') {
      e.preventDefault();
      if (!this.spacePan) {
        this.spacePan = true;
        this.updateCursor();
      }
    } else if (e.key === 'PageDown' && this.layout === 'pages') {
      e.preventDefault();
      this.nextPage();
    } else if (e.key === 'PageUp' && this.layout === 'pages') {
      e.preventDefault();
      this.prevPage();
    } else if (!mod && !e.altKey) {
      if (key === 'p') this.onToolShortcut?.('pen');
      else if (key === 'h') this.onToolShortcut?.('highlighter');
      else if (key === 'r') this.onToolShortcut?.('shape');
      else if (key === 't') this.onToolShortcut?.('text');
      else if (key === 'e') this.onToolShortcut?.('eraser');
      else if (key === 'l') this.onToolShortcut?.('lasso');
      else if (key === 's') this.onToggleShapeAssist?.();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.key === ' ') {
      this.spacePan = false;
      this.updateCursor();
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = this.pos(e);
    if (e.ctrlKey || e.metaKey) {
      this.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
    } else {
      this.view = { ...this.view, x: this.view.x - e.deltaX, y: this.view.y - e.deltaY };
      this.syncActivePageFromView();
      this.cacheDirty = true;
      this.emitUi();
      this.requestRender();
    }
  };

  private onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && this.gesture === 'none') {
      this.hover = null;
      this.requestRender();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.focus();
    const p = this.pos(e);

    if (e.pointerType === 'touch') {
      const penRecent = this.penDown || performance.now() - this.lastPenTime < 700;
      if (penRecent || e.width > 40 || e.height > 40) {
        this.ignored.add(e.pointerId); // paume
        return;
      }
      this.touches.set(e.pointerId, p);
      this.capture(e);
      if (this.touches.size === 2) {
        this.live = null;
        this.endLassoGestureSilently();
        const [a, b] = Array.from(this.touches.values());
        this.pinch = {
          d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          view0: { ...this.view },
        };
        this.gesture = 'pinch';
        this.updateCursor();
      } else if (this.touches.size === 1) {
        if (this.settings.fingerDraws) {
          this.startAction(e, p);
        } else {
          this.gesture = 'pan';
          this.activeId = e.pointerId;
          this.panLast = p;
          this.updateCursor();
        }
      }
      return;
    }

    if (e.pointerType === 'pen') {
      this.penDown = true;
      this.lastPenTime = performance.now();
      if (this.touches.size > 0 || this.gesture === 'pan' || this.gesture === 'pinch') {
        // la paume (ou un doigt) était posée avant le stylet : on l'annule
        this.touches.clear();
        this.live = null;
        this.gesture = 'none';
      }
    }

    if (e.pointerType === 'mouse') {
      if (e.button === 2) return;
      if (e.button === 1 || this.spacePan) {
        this.capture(e);
        this.gesture = 'pan';
        this.activeId = e.pointerId;
        this.panLast = p;
        this.updateCursor();
        return;
      }
      if (e.button !== 0) return;
    }

    this.capture(e);
    this.startAction(e, p);
  };

  private capture(e: PointerEvent) {
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  private startAction(e: PointerEvent, p: { x: number; y: number }) {
    let tool: InkTool = this.settings.tool;
    if (e.pointerType === 'pen' && (e.buttons & 32) !== 0) tool = 'eraser';
    const w = this.toWorld(p);
    this.activeId = e.pointerId;

    if (tool === 'eraser') {
      this.gesture = 'erase';
      this.eraseTool = this.settings.eraserMode;
      this.eraseStart = this.strokes;
      this.lastErase = null;
      this.hover = p;
      this.eraseAlong(w.x, w.y);
      return;
    }

    if (tool === 'lasso') {
      if (this.selection && this.selBox) {
        const b = this.selBox;
        const corners: [number, number, number, number][] = [
          [b.minX, b.minY, b.maxX, b.maxY],
          [b.maxX, b.minY, b.minX, b.maxY],
          [b.maxX, b.maxY, b.minX, b.minY],
          [b.minX, b.maxY, b.maxX, b.minY],
        ];
        for (const [cx, cy, ax, ay] of corners) {
          const sc = this.toScreen(cx, cy);
          if (Math.hypot(sc.x - p.x, sc.y - p.y) < 20) {
            this.gesture = 'lassoScale';
            this.scaleAnchor = { x: ax, y: ay };
            this.scaleStartDist = Math.max(1, Math.hypot(w.x - ax, w.y - ay));
            this.dragStart = w;
            return;
          }
        }
        const pad = 6 / this.view.scale;
        if (w.x >= b.minX - pad && w.x <= b.maxX + pad && w.y >= b.minY - pad && w.y <= b.maxY + pad) {
          this.gesture = 'lassoMove';
          this.dragStart = w;
          return;
        }
        this.clearSelection();
      }
      this.gesture = 'lassoSelect';
      this.lassoPoly = [w.x, w.y];
      this.requestRender();
      return;
    }

    if (tool === 'text') {
      const hit = this.hitTestTextBlock(w.x, w.y);
      if (hit) {
        const now = performance.now();
        if (this.lastTextClick.id === hit.id && now - this.lastTextClick.t < 420) {
          this.lastTextClick = { id: '', t: 0 };
          this.selectedTextId = hit.id;
          this.editingTextId = hit.id;
          this.cacheDirty = true;
          this.emitUi();
          this.requestRender();
          this.onTextEditRequest?.({ ...hit });
          return;
        }
        this.lastTextClick = { id: hit.id, t: now };
        this.selectedTextId = hit.id;
        this.gesture = 'textMove';
        const pageRect = this.layout === 'pages' ? (this.findPageRectAtPoint(w.x, w.y) ?? undefined) : undefined;
        this.textMoveStart = { wx: w.x, wy: w.y, origX: hit.x, origY: hit.y, pageRect };
        this.emitUi();
        this.requestRender();
        return;
      }
      // Clic sur zone vide -> créer un nouveau bloc texte inline
      let pageRect: Bounds | undefined;
      if (this.layout === 'pages') {
        const hr = this.findPageRectAtPoint(w.x, w.y);
        if (!hr) {
          this.clearTextSelection();
          return;
        }
        pageRect = hr;
      }
      const x = pageRect ? Math.max(pageRect.minX + 8, Math.min(pageRect.maxX - 40, w.x)) : w.x;
      const y = pageRect ? Math.max(pageRect.minY + 8, Math.min(pageRect.maxY - 28, w.y)) : w.y;
      const fresh: InkTextBlock = {
        id: uid(),
        text: '',
        x,
        y,
        color: this.settings.color,
        fontSize: this.settings.textFontSize ?? 18,
        bold: this.settings.textBold ?? false,
      };
      this.selectedTextId = null;
      this.editingTextId = fresh.id;
      this.emitUi();
      this.requestRender();
      this.onTextEditRequest?.(fresh);
      return;
    }

    // Toute autre action désélectionne le bloc texte actif
    if (this.selectedTextId) {
      this.selectedTextId = null;
      this.emitUi();
    }

    if (tool === 'shape') {
      let pageRect: Bounds | undefined;
      if (this.layout === 'pages') {
        const hitRect = this.findPageRectAtPoint(w.x, w.y);
        if (!hitRect) return;
        pageRect = hitRect;
      }
      this.gesture = 'shape';
      this.shapeDraft = {
        kind: this.settings.shapeKind || 'arrow',
        x0: w.x,
        y0: w.y,
        x1: w.x,
        y1: w.y,
        constrain: e.shiftKey,
        pageRect,
      };
      this.liveStyle = {
        color: this.settings.color,
        width: this.getActivePenWidth('pen'),
      };
      this.requestRender();
      return;
    }

    // Stylos
    const penTool = tool as InkPenTool;
    let pageRect: Bounds | undefined;
    if (this.layout === 'pages') {
      const hitRect = this.findPageRectAtPoint(w.x, w.y);
      if (!hitRect) {
        // Hors de la feuille : ne pas dessiner sur le fond bureau
        return;
      }
      pageRect = hitRect;
    }
    this.gesture = 'draw';
    this.liveStyle = {
      color: this.settings.color,
      width: this.getActivePenWidth(penTool),
    };
    const base = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
    this.live = {
      tool: penTool,
      points: [w.x, w.y, penTool === 'fountain' ? Math.min(1, base * 0.9) : 0.5],
      lastT: e.timeStamp,
      lastX: w.x,
      lastY: w.y,
      p: penTool === 'fountain' ? Math.min(1, base * 0.9) : 0.5,
      pageRect,
    };
    this.requestRender();
  }

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'pen') this.lastPenTime = performance.now();

    if (e.pointerType === 'touch') {
      if (this.ignored.has(e.pointerId)) return;
      const p = this.pos(e);
      if (!this.touches.has(e.pointerId)) return;
      this.touches.set(e.pointerId, p);

      if (this.gesture === 'pinch' && this.pinch && this.touches.size >= 2) {
        const [a, b] = Array.from(this.touches.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const v0 = this.pinch.view0;
        const ns = Math.max(MIN_SCALE, Math.min(MAX_SCALE, (v0.scale * d) / this.pinch.d0));
        const ax = (this.pinch.mid0.x - v0.x) / v0.scale;
        const ay = (this.pinch.mid0.y - v0.y) / v0.scale;
        this.view = { scale: ns, x: mid.x - ax * ns, y: mid.y - ay * ns };
        this.cacheDirty = true;
        this.emitUi();
        this.requestRender();
        return;
      }
      if (this.gesture === 'pan' && e.pointerId === this.activeId) {
        this.view = { ...this.view, x: this.view.x + (p.x - this.panLast.x), y: this.view.y + (p.y - this.panLast.y) };
        this.panLast = p;
        this.syncActivePageFromView();
        this.cacheDirty = true;
        this.emitUi();
        this.requestRender();
        return;
      }
      if (e.pointerId === this.activeId) this.moveAction(e);
      return;
    }

    if (this.gesture === 'none') {
      // survol (souris / stylet) — curseur de la gomme ou indicateur hors page
      if (this.settings.tool === 'eraser') {
        this.hover = this.pos(e);
        this.requestRender();
      } else if (
        this.layout === 'pages' &&
        (this.settings.tool === 'pen' ||
          this.settings.tool === 'fountain' ||
          this.settings.tool === 'highlighter' ||
          this.settings.tool === 'shape')
      ) {
        const w = this.toWorld(this.pos(e));
        const inside = !!this.findPageRectAtPoint(w.x, w.y);
        this.canvas.style.cursor = inside ? 'crosshair' : 'default';
      }
      return;
    }
    if (e.pointerId !== this.activeId) return;
    if (this.gesture === 'pan') {
      const p = this.pos(e);
      this.view = { ...this.view, x: this.view.x + (p.x - this.panLast.x), y: this.view.y + (p.y - this.panLast.y) };
      this.panLast = p;
      this.syncActivePageFromView();
      this.cacheDirty = true;
      this.emitUi();
      this.requestRender();
      return;
    }
    this.moveAction(e);
  };

  private moveAction(e: PointerEvent) {
    const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    const list = coalesced.length > 0 ? coalesced : [e];

    if (this.gesture === 'shape' && this.shapeDraft) {
      const rawW = this.toWorld(this.pos(e));
      const pr = this.shapeDraft.pageRect;
      this.shapeDraft.x1 = pr ? Math.max(pr.minX, Math.min(pr.maxX, rawW.x)) : rawW.x;
      this.shapeDraft.y1 = pr ? Math.max(pr.minY, Math.min(pr.maxY, rawW.y)) : rawW.y;
      this.shapeDraft.constrain = e.shiftKey;
      this.requestRender();
      return;
    }

    if (this.gesture === 'textMove' && this.textMoveStart && this.selectedTextId) {
      const w = this.toWorld(this.pos(e));
      const dx = w.x - this.textMoveStart.wx;
      const dy = w.y - this.textMoveStart.wy;
      const pr = this.textMoveStart.pageRect;
      const nx = pr
        ? Math.max(pr.minX + 4, Math.min(pr.maxX - 24, this.textMoveStart.origX + dx))
        : this.textMoveStart.origX + dx;
      const ny = pr
        ? Math.max(pr.minY + 4, Math.min(pr.maxY - 20, this.textMoveStart.origY + dy))
        : this.textMoveStart.origY + dy;
      const id = this.selectedTextId;
      this.textBlocks = this.textBlocks.map((tb) => (tb.id === id ? { ...tb, x: nx, y: ny } : tb));
      this.cacheDirty = true;
      this.emitUi();
      this.requestRender();
      return;
    }

    if (this.gesture === 'draw' && this.live) {
      const live = this.live;
      for (const ev of list) {
        const rawW = this.toWorld(this.pos(ev));
        const w = live.pageRect
          ? {
              x: Math.max(live.pageRect.minX, Math.min(live.pageRect.maxX, rawW.x)),
              y: Math.max(live.pageRect.minY, Math.min(live.pageRect.maxY, rawW.y)),
            }
          : rawW;
        const dist = Math.hypot(w.x - live.lastX, w.y - live.lastY);
        if (dist * this.view.scale < 1) continue;
        let p = 0.5;
        if (live.tool === 'fountain') {
          const dt = Math.max(1, ev.timeStamp - live.lastT);
          const speed = (dist * this.view.scale) / dt; // px / ms
          const factor = 1.25 - Math.min(speed, 2.2) * 0.4;
          const base = e.pointerType === 'pen' && ev.pressure > 0 ? ev.pressure * 1.3 : 0.55;
          const target = Math.max(0.08, Math.min(1, base * factor));
          live.p = live.p * 0.6 + target * 0.4;
          p = live.p;
        }
        live.points.push(w.x, w.y, Math.round(p * 100) / 100);
        live.lastT = ev.timeStamp;
        live.lastX = w.x;
        live.lastY = w.y;
      }
      this.requestRender();
      return;
    }

    if (this.gesture === 'erase') {
      for (const ev of list) {
        const p = this.pos(ev);
        this.hover = p;
        const w = this.toWorld(p);
        this.eraseAlong(w.x, w.y);
      }
      this.requestRender();
      return;
    }

    const p = this.pos(e);
    const w = this.toWorld(p);

    if (this.gesture === 'lassoSelect') {
      const n = this.lassoPoly.length;
      const lx = this.lassoPoly[n - 2], ly = this.lassoPoly[n - 1];
      if (Math.hypot(w.x - lx, w.y - ly) * this.view.scale > 2) this.lassoPoly.push(w.x, w.y);
      this.requestRender();
    } else if (this.gesture === 'lassoMove') {
      this.tf = { dx: w.x - this.dragStart.x, dy: w.y - this.dragStart.y, k: 1, ox: 0, oy: 0 };
      this.requestRender();
    } else if (this.gesture === 'lassoScale') {
      const d = Math.hypot(w.x - this.scaleAnchor.x, w.y - this.scaleAnchor.y);
      const k = Math.max(0.1, Math.min(10, d / this.scaleStartDist));
      this.tf = { dx: 0, dy: 0, k, ox: this.scaleAnchor.x, oy: this.scaleAnchor.y };
      this.requestRender();
    }
  }

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'pen') {
      this.penDown = false;
      this.lastPenTime = performance.now();
    }
    if (e.pointerType === 'touch') {
      if (this.ignored.delete(e.pointerId)) return;
      this.touches.delete(e.pointerId);
      if (this.gesture === 'pinch') {
        if (this.touches.size < 2) {
          this.gesture = 'none';
          this.pinch = null;
          this.updateCursor();
        }
        return;
      }
      if (e.pointerId !== this.activeId) return;
    } else if (e.pointerId !== this.activeId) {
      return;
    }
    this.finishGesture();
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (e.pointerType === 'pen') this.penDown = false;
    this.ignored.delete(e.pointerId);
    this.touches.delete(e.pointerId);
    if (e.pointerId !== this.activeId && this.gesture !== 'pinch') return;
    if (this.gesture === 'pinch') {
      if (this.touches.size < 2) {
        this.gesture = 'none';
        this.pinch = null;
      }
      return;
    }
    // annule l'action en cours
    this.live = null;
    if (this.eraseStart) {
      this.strokes = this.eraseStart;
      this.eraseStart = null;
      this.cacheDirty = true;
    }
    this.tf = IDENTITY;
    this.lassoPoly = [];
    this.gesture = 'none';
    this.updateCursor();
    this.requestRender();
  };

  private endLassoGestureSilently() {
    if (this.gesture === 'lassoMove' || this.gesture === 'lassoScale') this.tf = IDENTITY;
    if (this.gesture === 'lassoSelect') this.lassoPoly = [];
    if (this.gesture === 'erase' && this.eraseStart) {
      this.strokes = this.eraseStart;
      this.eraseStart = null;
      this.cacheDirty = true;
    }
  }

  private finishGesture() {
    const g = this.gesture;
    this.gesture = 'none';
    this.updateCursor();

    if (g === 'shape' && this.shapeDraft) {
      const d = this.shapeDraft;
      this.shapeDraft = null;
      const built = buildShapeStrokes(
        d.kind,
        d.x0,
        d.y0,
        d.x1,
        d.y1,
        this.liveStyle.color,
        this.liveStyle.width,
        d.constrain
      );
      if (built.length > 0) {
        const clamped = d.pageRect
          ? built.map((s) => ({ ...s, points: clampPointsToBounds(s.points, d.pageRect!) }))
          : built;
        this.commit([...this.strokes, ...clamped]);
      } else {
        this.requestRender();
      }
      return;
    }

    if (g === 'textMove') {
      const hadMove =
        !!this.textMoveStart &&
        !!this.selectedTextId &&
        (() => {
          const b = this.textBlocks.find((tb) => tb.id === this.selectedTextId);
          return b ? Math.hypot(b.x - this.textMoveStart.origX, b.y - this.textMoveStart.origY) > 1.5 : false;
        })();
      this.textMoveStart = null;
      if (hadMove) {
        this.onChange(this.getDocument());
      }
      this.emitUi();
      this.requestRender();
      return;
    }

    if (g === 'draw' && this.live) {
      const live = this.live;
      this.live = null;
      let pts = live.points;
      if (pts.length === 3) pts = [pts[0], pts[1], pts[2], pts[0], pts[1], pts[2]];
      let stroke: InkStroke = {
        id: uid(),
        tool: live.tool,
        color: this.liveStyle.color,
        width: this.liveStyle.width,
        points: pts,
      };
      const recognized = this.settings.shapeAssist ? recognizeShape(stroke, this.view.scale) : null;
      if (recognized) {
        stroke = live.pageRect
          ? { ...recognized, points: clampPointsToBounds(recognized.points, live.pageRect) }
          : recognized;
      } else {
        const simplified = simplifyStroke(pts, 0.45 / Math.max(0.6, this.view.scale));
        stroke = {
          ...stroke,
          points: live.pageRect ? clampPointsToBounds(simplified, live.pageRect) : simplified,
        };
      }
      this.commit([...this.strokes, stroke]);
    } else if (g === 'erase') {
      const start = this.eraseStart;
      this.eraseStart = null;
      this.lastErase = null;
      if (start && this.strokes !== start) {
        const cur = this.strokes;
        this.strokes = start;
        this.commit(cur);
      }
    } else if (g === 'lassoSelect') {
      const poly = this.lassoPoly;
      this.lassoPoly = [];
      if (poly.length >= 6) {
        const ids = new Set<string>();
        let box: Bounds | null = null;
        const singlePageOnly = this.layout === 'pages' && this.pageViewMode === 'single';
        for (const s of this.strokes) {
          if (singlePageOnly && getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount) !== this.activePage) {
            continue;
          }
          const n = s.points.length / 3;
          let inside = 0;
          for (let i = 0; i < n; i++) if (pointInPolygon(s.points[i * 3], s.points[i * 3 + 1], poly)) inside++;
          if (inside / n >= 0.5) {
            ids.add(s.id);
            const b = this.boundsOf(s);
            box = box
              ? {
                  minX: Math.min(box.minX, b.minX),
                  minY: Math.min(box.minY, b.minY),
                  maxX: Math.max(box.maxX, b.maxX),
                  maxY: Math.max(box.maxY, b.maxY),
                }
              : { ...b };
          }
        }
        if (ids.size > 0 && box) {
          this.selection = ids;
          this.selBox = box;
        }
      }
      this.cacheDirty = true;
      this.emitUi();
      this.requestRender();
    } else if (g === 'lassoMove' || g === 'lassoScale') {
      const t = this.tf;
      this.tf = IDENTITY;
      if (this.selection && (t.dx !== 0 || t.dy !== 0 || t.k !== 1)) {
        const sel = this.selection;
        const next = this.strokes.map((s) => (sel.has(s.id) ? transformStroke(s, t) : s));
        if (this.selBox) this.selBox = transformBounds(this.selBox, t);
        this.commit(next);
        // commit() ne touche pas à la sélection ; on garde l'enveloppe mise à jour
      } else {
        this.requestRender();
      }
    } else {
      this.requestRender();
    }
  }

  // ------------------------------------------------------------------
  // Gomme
  // ------------------------------------------------------------------
  private eraseAlong(x: number, y: number) {
    const r = this.getActiveEraserRadius() / this.view.scale;
    const pts: [number, number][] = [];
    if (this.lastErase) {
      const d = Math.hypot(x - this.lastErase.x, y - this.lastErase.y);
      const k = Math.max(1, Math.ceil(d / (r * 0.6)));
      for (let i = 1; i <= k; i++) {
        const t = i / k;
        pts.push([this.lastErase.x + (x - this.lastErase.x) * t, this.lastErase.y + (y - this.lastErase.y) * t]);
      }
    } else {
      pts.push([x, y]);
    }
    this.lastErase = { x, y };

    let changed = false;
    let cur = this.strokes;
    const singlePageOnly = this.layout === 'pages' && this.pageViewMode === 'single';
    for (const [px, py] of pts) {
      if (this.eraseTool === 'stroke') {
        const next = cur.filter((s) => {
          if (singlePageOnly && getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount) !== this.activePage) {
            return true;
          }
          return !strokeHitsCircle(s, px, py, r);
        });
        if (next.length !== cur.length) {
          cur = next;
          changed = true;
        }
      } else {
        const next: InkStroke[] = [];
        let touched = false;
        for (const s of cur) {
          if (singlePageOnly && getStrokePageIndex(s, this.pageSize, this.pageOrientation, this.pageCount) !== this.activePage) {
            next.push(s);
            continue;
          }
          const pieces = splitStrokeByCircle(s, px, py, r);
          if (pieces === null) next.push(s);
          else {
            touched = true;
            next.push(...pieces);
          }
        }
        if (touched) {
          cur = next;
          changed = true;
        }
      }
    }
    if (changed) {
      this.strokes = cur;
      if (this.selection) this.clearSelection(false);
      this.cacheDirty = true;
    }
  }

  // ------------------------------------------------------------------
  // Rendu
  // ------------------------------------------------------------------
  private requestRender() {
    if (this.raf || this.destroyed) return;
    this.raf = requestAnimationFrame(() => this.render());
  }

  private rebuildCache() {
    const c = this.cctx;
    const { x, y, scale } = this.view;
    const d = this.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cache.width, this.cache.height);
    c.setTransform(d * scale, 0, 0, d * scale, d * x, d * y);
    const m = 2 / scale;
    const vis: Bounds = {
      minX: -x / scale - m,
      minY: -y / scale - m,
      maxX: (this.cssW - x) / scale + m,
      maxY: (this.cssH - y) / scale + m,
    };
    if (this.layout === 'pages') {
      const deskIsDark =
        typeof document !== 'undefined'
          ? document.documentElement.classList.contains('dark')
          : !isLightPaper(this.paperColor);
      c.fillStyle = deskIsDark ? '#090a0e' : '#e5e4df';
      c.fillRect(vis.minX, vis.minY, vis.maxX - vis.minX, vis.maxY - vis.minY);

      const startIdx = this.pageViewMode === 'single' ? this.activePage : 0;
      const endIdx = this.pageViewMode === 'single' ? this.activePage : this.pageCount - 1;
      const sel = this.selection;
      for (let i = startIdx; i <= endIdx; i++) {
        const rect = getPageRect(i, this.pageSize, this.pageOrientation);
        if (!boundsIntersect(rect, vis)) continue;
        drawPageSheetWorld(c, rect, this.background, scale, this.paperColor, i, this.pageCount, deskIsDark);

        // Encre strictement clippée dans les bords de la feuille
        c.save();
        c.beginPath();
        c.rect(rect.minX, rect.minY, rect.maxX - rect.minX, rect.maxY - rect.minY);
        c.clip();
        for (const s of this.strokes) {
          if (sel && sel.has(s.id)) continue;
          if (!boundsIntersect(this.boundsOf(s), rect)) continue;
          drawStroke(c, s);
        }
        for (const tb of this.textBlocks) {
          if (tb.id === this.editingTextId) continue;
          if (!boundsIntersect(textBlockBounds(tb), rect)) continue;
          drawTextBlock(c, tb);
        }
        c.restore();
      }
    } else {
      drawBackgroundWorld(c, this.background, vis, scale, this.paperColor);
      const sel = this.selection;
      for (const s of this.strokes) {
        if (sel && sel.has(s.id)) continue;
        if (!boundsIntersect(this.boundsOf(s), vis)) continue;
        drawStroke(c, s);
      }
      for (const tb of this.textBlocks) {
        if (tb.id === this.editingTextId) continue;
        if (!boundsIntersect(textBlockBounds(tb), vis)) continue;
        drawTextBlock(c, tb);
      }
    }
    this.cacheDirty = false;
  }

  private render() {
    this.raf = 0;
    if (this.destroyed || this.cssW === 0) return;
    if (this.cacheDirty) this.rebuildCache();
    const ctx = this.ctx;
    const d = this.dpr;
    const { x, y, scale } = this.view;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.cache, 0, 0);

    // Éléments vivants (espace monde)
    ctx.setTransform(d * scale, 0, 0, d * scale, d * x, d * y);
    const t = this.tf;
    const moving = t.dx !== 0 || t.dy !== 0 || t.k !== 1;
    if (this.selection) {
      if (this.layout === 'pages') {
        const startIdx = this.pageViewMode === 'single' ? this.activePage : 0;
        const endIdx = this.pageViewMode === 'single' ? this.activePage : this.pageCount - 1;
        for (let i = startIdx; i <= endIdx; i++) {
          const rect = getPageRect(i, this.pageSize, this.pageOrientation);
          ctx.save();
          ctx.beginPath();
          ctx.rect(rect.minX, rect.minY, rect.maxX - rect.minX, rect.maxY - rect.minY);
          ctx.clip();
          for (const s of this.strokes) {
            if (this.selection.has(s.id)) drawStroke(ctx, moving ? transformStroke(s, t) : s);
          }
          ctx.restore();
        }
      } else {
        for (const s of this.strokes) {
          if (this.selection.has(s.id)) drawStroke(ctx, moving ? transformStroke(s, t) : s);
        }
      }
    }
    if (this.live && this.live.points.length >= 3) {
      if (this.live.pageRect) {
        const r = this.live.pageRect;
        ctx.save();
        ctx.beginPath();
        ctx.rect(r.minX, r.minY, r.maxX - r.minX, r.maxY - r.minY);
        ctx.clip();
        drawStroke(ctx, {
          id: 'live',
          tool: this.live.tool,
          color: this.liveStyle.color,
          width: this.liveStyle.width,
          points: this.live.points,
        });
        ctx.restore();
      } else {
        drawStroke(ctx, {
          id: 'live',
          tool: this.live.tool,
          color: this.liveStyle.color,
          width: this.liveStyle.width,
          points: this.live.points,
        });
      }
    }
    if (this.shapeDraft) {
      const sd = this.shapeDraft;
      const preview = buildShapeStrokes(
        sd.kind,
        sd.x0,
        sd.y0,
        sd.x1,
        sd.y1,
        this.liveStyle.color,
        this.liveStyle.width,
        sd.constrain
      );
      if (preview.length > 0) {
        ctx.save();
        if (sd.pageRect) {
          const r = sd.pageRect;
          ctx.beginPath();
          ctx.rect(r.minX, r.minY, r.maxX - r.minX, r.maxY - r.minY);
          ctx.clip();
        }
        ctx.globalAlpha = 0.85;
        for (const ps of preview) drawStroke(ctx, ps);
        ctx.restore();
      }
    }

    // Surcouche (espace écran)
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const accent = this.getAccentColor();
    const lightPaper = isLightPaper(this.paperColor);
    if (this.selectedTextId && this.selectedTextId !== this.editingTextId) {
      const tb = this.textBlocks.find((b) => b.id === this.selectedTextId);
      if (tb) {
        const b = textBlockBounds(tb);
        const a = this.toScreen(b.minX, b.minY);
        const c = this.toScreen(b.maxX, b.maxY);
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(a.x, a.y, c.x - a.x, c.y - a.y);
        ctx.restore();
      }
    }
    if (this.selBox && this.selection) {
      const b = moving ? transformBounds(this.selBox, t) : this.selBox;
      const a = this.toScreen(b.minX, b.minY);
      const c = this.toScreen(b.maxX, b.maxY);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(a.x, a.y, c.x - a.x, c.y - a.y);
      ctx.setLineDash([]);
      ctx.fillStyle = lightPaper ? '#ffffff' : '#0F1016';
      for (const [hx, hy] of [[a.x, a.y], [c.x, a.y], [c.x, c.y], [a.x, c.y]]) {
        ctx.beginPath();
        ctx.rect(hx - 5, hy - 5, 10, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.gesture === 'lassoSelect' && this.lassoPoly.length >= 4) {
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i < this.lassoPoly.length; i += 2) {
        const s = this.toScreen(this.lassoPoly[i], this.lassoPoly[i + 1]);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.08;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.restore();
    }
    if (this.settings.tool === 'eraser' && this.hover && this.touches.size === 0) {
      const er = this.getActiveEraserRadius();
      ctx.save();
      // Halo externe contrasté pour visibilité parfaite sur feuilles sombres ET claires
      ctx.strokeStyle = lightPaper ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(this.hover.x, this.hover.y, er, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = lightPaper ? 'rgba(24,24,27,0.88)' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(this.hover.x, this.hover.y, er, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
