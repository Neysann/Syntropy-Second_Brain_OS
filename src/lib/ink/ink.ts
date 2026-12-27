// ===================================================================
// Syntropy Stylus — helpers purs (géométrie, rendu, export, formes)
// Tout est exprimé en coordonnées "monde" (surface infinie).
// ===================================================================
import type {
  InkStroke,
  InkDocument,
  InkBackground,
  InkPaperColor,
  InkPenTool,
  InkWidthPresetsMap,
  InkEraserWidthsMap,
  InkPageSize,
  InkPageOrientation,
  InkShapeKind,
  InkStylusPreset,
  InkTextBlock,
} from '@/types';

export const BG_COLOR = '#09090b'; // zinc-950
export const HIGHLIGHT_ALPHA = 0.38;
export const GRID = 32;
export const PAGE_GAP = 40;

export const PAGE_DIMENSIONS: Record<InkPageSize, { label: string; w: number; h: number }> = {
  a4: { label: 'A4', w: 794, h: 1123 },
  a5: { label: 'A5', w: 559, h: 794 },
  letter: { label: 'US Letter', w: 816, h: 1056 },
};

export function getPageDimensions(size: InkPageSize = 'a4', orientation: InkPageOrientation = 'portrait') {
  const base = PAGE_DIMENSIONS[size] || PAGE_DIMENSIONS.a4;
  return orientation === 'landscape' ? { w: base.h, h: base.w } : { w: base.w, h: base.h };
}

export function getPageStride(size: InkPageSize = 'a4', orientation: InkPageOrientation = 'portrait'): number {
  return getPageDimensions(size, orientation).h + PAGE_GAP;
}

export function getPageRect(
  index: number,
  size: InkPageSize = 'a4',
  orientation: InkPageOrientation = 'portrait'
): Bounds {
  const { w, h } = getPageDimensions(size, orientation);
  const y0 = index * (h + PAGE_GAP);
  return { minX: 0, minY: y0, maxX: w, maxY: y0 + h };
}

export function getStrokePageIndex(
  s: InkStroke,
  size: InkPageSize = 'a4',
  orientation: InkPageOrientation = 'portrait',
  pageCount = 1
): number {
  const b = strokeBounds(s);
  const cy = (b.minY + b.maxY) / 2;
  const stride = getPageStride(size, orientation);
  if (stride <= 0) return 0;
  return Math.max(0, Math.min(Math.max(0, pageCount - 1), Math.floor(Math.max(0, cy + PAGE_GAP / 2) / stride)));
}

export const PAPER_COLORS: Record<InkPaperColor, { bg: string; line: string; dot: string; name: string }> = {
  dark: { bg: '#0F1016', line: 'rgba(255,255,255,0.08)', dot: 'rgba(255,255,255,0.20)', name: 'Fond sombre' },
  white: { bg: '#ffffff', line: 'rgba(0,0,0,0.08)', dot: 'rgba(0,0,0,0.22)', name: 'Blanc pur' },
  sepia: { bg: '#fbf0d9', line: 'rgba(120,53,15,0.11)', dot: 'rgba(120,53,15,0.24)', name: 'Crème (confort)' },
  slate: { bg: '#1e293b', line: 'rgba(255,255,255,0.09)', dot: 'rgba(255,255,255,0.22)', name: 'Ardoise sombre' },
};

export const DEFAULT_PEN_WIDTHS: InkWidthPresetsMap = {
  pen: { thin: 2, medium: 3.5, thick: 7 },
  fountain: { thin: 3, medium: 5.5, thick: 10 },
  highlighter: { thin: 12, medium: 20, thick: 34 },
};

export const DEFAULT_ERASER_WIDTHS: InkEraserWidthsMap = {
  thin: 8,
  medium: 16,
  thick: 30,
};

/** 6 stylets pré-enregistrés par défaut dans la Trousse (4 écriture + 2 surligneurs). */
export const DEFAULT_INK_TOOL_PRESETS: InkStylusPreset[] = [
  { id: 'preset-pen-main', name: 'Stylo fin', tool: 'pen', color: 'auto', width: 2.5, shapeAssist: false },
  { id: 'preset-pen-indigo', name: 'Stylo indigo', tool: 'pen', color: '#4f46e5', width: 3.5, shapeAssist: false },
  { id: 'preset-pen-red', name: 'Correction', tool: 'pen', color: '#e11d48', width: 2.5, shapeAssist: false },
  { id: 'preset-pen-green', name: 'Schéma', tool: 'pen', color: '#059669', width: 3.5, shapeAssist: true },
  { id: 'preset-hl-yellow', name: 'Surligneur jaune', tool: 'highlighter', color: '#facc15', width: 20, shapeAssist: false },
  { id: 'preset-hl-blue', name: 'Surligneur bleu', tool: 'highlighter', color: '#38bdf8', width: 20, shapeAssist: false },
];

export function resolvePresetColor(color: string, paper: InkPaperColor): string {
  if (color === 'auto') return getDefaultPenColor(paper);
  return /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : getDefaultPenColor(paper);
}

export const TOOL_WIDTH_RANGE: Record<InkPenTool | 'eraser', { min: number; max: number; step: number }> = {
  pen: { min: 1, max: 20, step: 0.5 },
  fountain: { min: 1.5, max: 24, step: 0.5 },
  highlighter: { min: 6, max: 60, step: 1 },
  eraser: { min: 4, max: 64, step: 1 },
};

export const AUTO_COLOR_TOKEN = 'auto';

export function isAutoInkHex(hex: string, paper: InkPaperColor): boolean {
  const c = hex.toLowerCase();
  if (isLightPaper(paper)) {
    return c === '#18181b' || c === '#000000' || c === '#000' || c === '#09090b';
  }
  return c === '#f4f4f5' || c === '#ffffff' || c === '#fff';
}

export const INK_COLORS_DARK: { hex: string; label: string }[] = [
  { hex: '#94a3b8', label: 'Gris ardoise' },
  { hex: '#818cf8', label: 'Indigo clair' },
  { hex: '#38bdf8', label: 'Bleu ciel' },
  { hex: '#34d399', label: 'Émeraude' },
  { hex: '#fbbf24', label: 'Ambre' },
  { hex: '#fb7185', label: 'Corail' },
  { hex: '#f472b6', label: 'Rose' },
];

export const INK_COLORS_LIGHT: { hex: string; label: string }[] = [
  { hex: '#475569', label: 'Ardoise' },
  { hex: '#4f46e5', label: 'Indigo' },
  { hex: '#0284c7', label: 'Bleu océan' },
  { hex: '#059669', label: 'Émeraude' },
  { hex: '#d97706', label: 'Ocre' },
  { hex: '#e11d48', label: 'Carmin' },
  { hex: '#7c3aed', label: 'Violet' },
];

export const HIGHLIGHTER_COLORS: { hex: string; label: string }[] = [
  { hex: '#facc15', label: 'Jaune' },
  { hex: '#4ade80', label: 'Vert' },
  { hex: '#38bdf8', label: 'Bleu' },
  { hex: '#fb7185', label: 'Corail' },
  { hex: '#c084fc', label: 'Lilas' },
  { hex: '#fb923c', label: 'Orange' },
];

export function isLightPaper(paper: InkPaperColor): boolean {
  return paper === 'white' || paper === 'sepia';
}

/** Renvoie la couleur de base optimale du stylo (Noir sur feuille claire, Ivoire sur feuille sombre) */
export function getDefaultPenColor(paper: InkPaperColor): string {
  return isLightPaper(paper) ? '#18181b' : '#f4f4f5';
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface PathLike {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  closePath(): void;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function safeColor(c: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : '#ffffff';
}

// -------------------------------------------------------------------
// Géométrie
// -------------------------------------------------------------------
export function distPointToSegment(
  px: number, py: number, ax: number, ay: number, bx: number, by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function pointInPolygon(x: number, y: number, poly: number[]): boolean {
  let inside = false;
  const n = poly.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i * 2], yi = poly[i * 2 + 1];
    const xj = poly[j * 2], yj = poly[j * 2 + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function strokeBounds(s: InkStroke): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < s.points.length; i += 3) {
    const x = s.points[i], y = s.points[i + 1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const pad = s.width * 0.8;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export function docBounds(doc: InkDocument): Bounds | null {
  const hasStrokes = doc.strokes.length > 0;
  const hasText = !!(doc.textBlocks && doc.textBlocks.length > 0);
  if (!hasStrokes && !hasText) return null;
  let b: Bounds | null = null;
  for (const s of doc.strokes) {
    if (s.points.length < 3) continue;
    const sb = strokeBounds(s);
    b = b
      ? {
          minX: Math.min(b.minX, sb.minX),
          minY: Math.min(b.minY, sb.minY),
          maxX: Math.max(b.maxX, sb.maxX),
          maxY: Math.max(b.maxY, sb.maxY),
        }
      : sb;
  }
  if (doc.textBlocks) {
    for (const tb of doc.textBlocks) {
      const tbBounds = textBlockBounds(tb);
      b = b
        ? {
            minX: Math.min(b.minX, tbBounds.minX),
            minY: Math.min(b.minY, tbBounds.minY),
            maxX: Math.max(b.maxX, tbBounds.maxX),
            maxY: Math.max(b.maxY, tbBounds.maxY),
          }
        : tbBounds;
    }
  }
  return b;
}

// -------------------------------------------------------------------
// Zones de Texte (annotations clavier dans l'espace monde)
// -------------------------------------------------------------------
export const TEXT_LINE_HEIGHT = 1.3;

export function textBlockBounds(tb: InkTextBlock): Bounds {
  const lines = (tb.text || ' ').split('\n');
  const maxChars = Math.max(1, ...lines.map((l) => l.length));
  const charW = tb.fontSize * (tb.bold ? 0.61 : 0.56);
  const w = Math.max(tb.fontSize * 1.5, maxChars * charW + 8);
  const h = Math.max(tb.fontSize * TEXT_LINE_HEIGHT, lines.length * tb.fontSize * TEXT_LINE_HEIGHT);
  return { minX: tb.x - 2, minY: tb.y - 2, maxX: tb.x + w + 2, maxY: tb.y + h + 2 };
}

export function getTextBlockPageIndex(
  tb: InkTextBlock,
  size: InkPageSize = 'a4',
  orientation: InkPageOrientation = 'portrait',
  pageCount = 1
): number {
  const b = textBlockBounds(tb);
  const cy = (b.minY + b.maxY) / 2;
  const stride = getPageStride(size, orientation);
  if (stride <= 0) return 0;
  return Math.max(0, Math.min(Math.max(0, pageCount - 1), Math.floor(Math.max(0, cy + PAGE_GAP / 2) / stride)));
}

export function drawTextBlock(ctx: CanvasRenderingContext2D, tb: InkTextBlock) {
  if (!tb.text) return;
  const lines = tb.text.split('\n');
  const lh = tb.fontSize * TEXT_LINE_HEIGHT;
  ctx.save();
  ctx.font = `${tb.bold ? '700' : '400'} ${tb.fontSize}px "Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = safeColor(tb.color);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], tb.x, tb.y + i * lh);
  }
  ctx.restore();
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function textBlocksToSvgMarkup(blocks: InkTextBlock[]): string {
  const out: string[] = [];
  for (const tb of blocks) {
    if (!tb.text) continue;
    const lines = tb.text.split('\n');
    const lh = tb.fontSize * TEXT_LINE_HEIGHT;
    const weight = tb.bold ? '700' : '400';
    const color = safeColor(tb.color);
    const tspans = lines
      .map((line, i) => `<tspan x="${f2(tb.x)}" y="${f2(tb.y + i * lh)}">${escapeXml(line || ' ')}</tspan>`)
      .join('');
    out.push(
      `<text font-family="Poppins, -apple-system, Segoe UI, sans-serif" font-size="${f2(tb.fontSize)}" font-weight="${weight}" fill="${color}" dominant-baseline="text-before-edge">${tspans}</text>`
    );
  }
  return out.join('');
}

// -------------------------------------------------------------------
// Générateur de Formes & Flèches vectorielles (cliquer-glisser)
// -------------------------------------------------------------------
function toTriplets(xy: [number, number][]): number[] {
  const pts: number[] = [];
  for (const [x, y] of xy) pts.push(x, y, 0.5);
  return pts;
}

function arrowHeadStroke(
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  width: number,
  color: string
): InkStroke {
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const len = Math.max(12, width * 4.2);
  const spread = Math.PI / 6;
  const x1 = tipX - len * Math.cos(angle - spread);
  const y1 = tipY - len * Math.sin(angle - spread);
  const x2 = tipX - len * Math.cos(angle + spread);
  const y2 = tipY - len * Math.sin(angle + spread);
  return {
    id: uid(),
    tool: 'pen',
    color,
    width,
    sharp: true,
    points: toTriplets([
      [x1, y1],
      [tipX, tipY],
      [x2, y2],
    ]),
  };
}

export function buildShapeStrokes(
  kind: InkShapeKind,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
  constrain = false
): InkStroke[] {
  let ex = x1;
  let ey = y1;
  if (constrain) {
    if (kind === 'line' || kind === 'arrow' || kind === 'double_arrow') {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      const snapAngle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      ex = x0 + Math.cos(snapAngle) * dist;
      ey = y0 + Math.sin(snapAngle) * dist;
    } else {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const size = Math.max(Math.abs(dx), Math.abs(dy));
      ex = x0 + Math.sign(dx || 1) * size;
      ey = y0 + Math.sign(dy || 1) * size;
    }
  }

  if (Math.hypot(ex - x0, ey - y0) < 2) return [];

  if (kind === 'line') {
    return [{ id: uid(), tool: 'pen', color, width, sharp: true, points: toTriplets([[x0, y0], [ex, ey]]) }];
  }
  if (kind === 'arrow') {
    return [
      { id: uid(), tool: 'pen', color, width, sharp: true, points: toTriplets([[x0, y0], [ex, ey]]) },
      arrowHeadStroke(ex, ey, x0, y0, width, color),
    ];
  }
  if (kind === 'double_arrow') {
    return [
      { id: uid(), tool: 'pen', color, width, sharp: true, points: toTriplets([[x0, y0], [ex, ey]]) },
      arrowHeadStroke(ex, ey, x0, y0, width, color),
      arrowHeadStroke(x0, y0, ex, ey, width, color),
    ];
  }

  const minX = Math.min(x0, ex);
  const maxX = Math.max(x0, ex);
  const minY = Math.min(y0, ey);
  const maxY = Math.max(y0, ey);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  if (kind === 'rect') {
    return [{
      id: uid(),
      tool: 'pen',
      color,
      width,
      sharp: true,
      points: toTriplets([
        [minX, minY],
        [maxX, minY],
        [maxX, maxY],
        [minX, maxY],
        [minX, minY],
      ]),
    }];
  }
  if (kind === 'triangle') {
    return [{
      id: uid(),
      tool: 'pen',
      color,
      width,
      sharp: true,
      points: toTriplets([
        [midX, minY],
        [maxX, maxY],
        [minX, maxY],
        [midX, minY],
      ]),
    }];
  }
  if (kind === 'diamond') {
    return [{
      id: uid(),
      tool: 'pen',
      color,
      width,
      sharp: true,
      points: toTriplets([
        [midX, minY],
        [maxX, midY],
        [midX, maxY],
        [minX, midY],
        [midX, minY],
      ]),
    }];
  }

  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;
  const segs = 36;
  const pts: [number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([midX + Math.cos(a) * rx, midY + Math.sin(a) * ry]);
  }
  return [{ id: uid(), tool: 'pen', color, width, points: toTriplets(pts) }];
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

/** Ramer-Douglas-Peucker itératif. `stride` = 2 (xy) ou 3 (xyp). Retourne les indices conservés. */
function rdpKeep(arr: number[], stride: number, eps: number): Uint8Array {
  const n = Math.floor(arr.length / stride);
  const keep = new Uint8Array(n);
  if (n === 0) return keep;
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let maxD = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distPointToSegment(
        arr[i * stride], arr[i * stride + 1],
        arr[a * stride], arr[a * stride + 1],
        arr[b * stride], arr[b * stride + 1]
      );
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx > 0 && maxD > eps) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return keep;
}

/** Simplifie un tracé [x,y,p,...] en conservant les variations de pression. */
export function simplifyStroke(points: number[], eps = 0.4): number[] {
  const n = points.length / 3;
  if (n <= 2) return points.slice();
  const keep = rdpKeep(points, 3, eps);
  let lastP = points[2];
  for (let i = 1; i < n; i++) {
    const p = points[i * 3 + 2];
    if (keep[i]) lastP = p;
    else if (Math.abs(p - lastP) > 0.12) {
      keep[i] = 1;
      lastP = p;
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if (keep[i]) out.push(points[i * 3], points[i * 3 + 1], Math.round(points[i * 3 + 2] * 100) / 100);
  }
  return out;
}

/** Insère des points intermédiaires pour que l'espacement ≤ maxStep. */
export function densify(points: number[], maxStep: number): number[] {
  const n = points.length / 3;
  if (n < 2) return points.slice();
  const out: number[] = [points[0], points[1], points[2]];
  for (let i = 1; i < n; i++) {
    const x0 = points[(i - 1) * 3], y0 = points[(i - 1) * 3 + 1], p0 = points[(i - 1) * 3 + 2];
    const x1 = points[i * 3], y1 = points[i * 3 + 1], p1 = points[i * 3 + 2];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const k = Math.ceil(d / maxStep);
    for (let j = 1; j <= k; j++) {
      const t = j / k;
      out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, p0 + (p1 - p0) * t);
    }
  }
  return out;
}

function densifyXY(xy: number[], maxStep: number, pressure = 0.6): number[] {
  const p3: number[] = [];
  for (let i = 0; i < xy.length; i += 2) p3.push(xy[i], xy[i + 1], pressure);
  return densify(p3, maxStep);
}

function resampleXY(xy: number[], count: number): number[] {
  const n = xy.length / 2;
  if (n < 2) return xy.slice();
  const cum: number[] = [0];
  for (let i = 1; i < n; i++) {
    cum.push(cum[i - 1] + Math.hypot(xy[i * 2] - xy[(i - 1) * 2], xy[i * 2 + 1] - xy[(i - 1) * 2 + 1]));
  }
  const total = cum[n - 1];
  const out: number[] = [];
  let seg = 1;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    while (seg < n - 1 && cum[seg] < target) seg++;
    const segLen = cum[seg] - cum[seg - 1] || 1;
    const t = (target - cum[seg - 1]) / segLen;
    out.push(
      xy[(seg - 1) * 2] + (xy[seg * 2] - xy[(seg - 1) * 2]) * t,
      xy[(seg - 1) * 2 + 1] + (xy[seg * 2 + 1] - xy[(seg - 1) * 2 + 1]) * t
    );
  }
  return out;
}

// -------------------------------------------------------------------
// Gomme
// -------------------------------------------------------------------
function eraseReach(s: InkStroke, r: number): number {
  return r + s.width * 0.35;
}

export function strokeHitsCircle(s: InkStroke, cx: number, cy: number, r: number): boolean {
  const reach = eraseReach(s, r);
  const b = strokeBounds(s);
  if (cx < b.minX - reach || cx > b.maxX + reach || cy < b.minY - reach || cy > b.maxY + reach) return false;
  const n = s.points.length / 3;
  if (n === 1) return Math.hypot(s.points[0] - cx, s.points[1] - cy) <= reach;
  for (let i = 1; i < n; i++) {
    const d = distPointToSegment(
      cx, cy,
      s.points[(i - 1) * 3], s.points[(i - 1) * 3 + 1],
      s.points[i * 3], s.points[i * 3 + 1]
    );
    if (d <= reach) return true;
  }
  return false;
}

/** Gomme par pixel : renvoie les morceaux restants, ou null si le tracé n'est pas touché. */
export function splitStrokeByCircle(s: InkStroke, cx: number, cy: number, r: number): InkStroke[] | null {
  if (!strokeHitsCircle(s, cx, cy, r)) return null;
  const reach = eraseReach(s, r);
  const dense = densify(s.points, Math.max(0.8, reach * 0.5));
  const pieces: InkStroke[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 3) {
      let pts = run;
      if (pts.length === 3) pts = [pts[0], pts[1], pts[2], pts[0], pts[1], pts[2]];
      pieces.push({ ...s, id: uid(), points: simplifyStroke(pts, 0.35) });
    }
    run = [];
  };
  for (let i = 0; i < dense.length; i += 3) {
    const inside = Math.hypot(dense[i] - cx, dense[i + 1] - cy) <= reach;
    if (inside) flush();
    else run.push(dense[i], dense[i + 1], dense[i + 2]);
  }
  flush();
  return pieces;
}

// -------------------------------------------------------------------
// Rendu des tracés
// -------------------------------------------------------------------
function traceSharp(p: PathLike, xy: number[]) {
  const n = xy.length / 2;
  if (n === 0) return;
  p.moveTo(xy[0], xy[1]);
  const closed = n >= 4 && Math.hypot(xy[(n - 1) * 2] - xy[0], xy[(n - 1) * 2 + 1] - xy[1]) < 0.5;
  const limit = closed ? n - 1 : n;
  for (let i = 1; i < limit; i++) {
    p.lineTo(xy[i * 2], xy[i * 2 + 1]);
  }
  if (closed) p.closePath();
}

function isSharpStroke(s: InkStroke): boolean {
  if (s.sharp) return true;
  // Rétrocompatibilité : polygones fermés à 4-5 sommets déjà enregistrés (triangle, rectangle, losange)
  const n = s.points.length / 3;
  if (n === 4 || n === 5) {
    const dx = s.points[(n - 1) * 3] - s.points[0];
    const dy = s.points[(n - 1) * 3 + 1] - s.points[1];
    if (Math.hypot(dx, dy) < 0.5) return true;
  }
  return false;
}

function traceSmooth(p: PathLike, xy: number[], moveFirst: boolean) {
  const n = xy.length / 2;
  if (n === 0) return;
  if (moveFirst) p.moveTo(xy[0], xy[1]);
  else p.lineTo(xy[0], xy[1]);
  if (n === 1) return;
  if (n === 2) {
    p.lineTo(xy[2], xy[3]);
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const mx = (xy[i * 2] + xy[i * 2 + 2]) / 2;
    const my = (xy[i * 2 + 1] + xy[i * 2 + 3]) / 2;
    p.quadraticCurveTo(xy[i * 2], xy[i * 2 + 1], mx, my);
  }
  p.lineTo(xy[n * 2 - 2], xy[n * 2 - 1]);
}

function toXY(points: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i += 3) out.push(points[i], points[i + 1]);
  return out;
}

function reversePairs(xy: number[]): number[] {
  const out: number[] = [];
  for (let i = xy.length - 2; i >= 0; i -= 2) out.push(xy[i], xy[i + 1]);
  return out;
}

interface FountainGeometry {
  left: number[];
  right: number[];
  caps: [number, number, number][];
}

function fountainGeometry(s: InkStroke): FountainGeometry {
  const n = s.points.length / 3;
  let w: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, Math.min(1, s.points[i * 3 + 2]));
    w.push(s.width * (0.3 + 1.2 * p));
  }
  // lissage de la largeur (2 passes)
  for (let pass = 0; pass < 2; pass++) {
    const w2 = w.slice();
    for (let i = 1; i < n - 1; i++) w2[i] = (w[i - 1] + 2 * w[i] + w[i + 1]) / 4;
    w = w2;
  }
  const left: number[] = [];
  const right: number[] = [];
  let nx = 0, ny = 1;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const tx = s.points[b * 3] - s.points[a * 3];
    const ty = s.points[b * 3 + 1] - s.points[a * 3 + 1];
    const l = Math.hypot(tx, ty);
    if (l > 1e-6) {
      nx = -ty / l;
      ny = tx / l;
    }
    const x = s.points[i * 3], y = s.points[i * 3 + 1];
    left.push(x + (nx * w[i]) / 2, y + (ny * w[i]) / 2);
    right.push(x - (nx * w[i]) / 2, y - (ny * w[i]) / 2);
  }
  const caps: [number, number, number][] = [
    [s.points[0], s.points[1], w[0] / 2],
    [s.points[(n - 1) * 3], s.points[(n - 1) * 3 + 1], w[n - 1] / 2],
  ];
  return { left, right, caps };
}

function tracePolygon(p: PathLike, g: FountainGeometry) {
  traceSmooth(p, g.left, true);
  traceSmooth(p, reversePairs(g.right), false);
  p.closePath();
}

export function drawStroke(ctx: CanvasRenderingContext2D, s: InkStroke) {
  const n = s.points.length / 3;
  if (n < 1) return;
  ctx.save();
  if (s.tool === 'fountain') {
    const g = fountainGeometry(s);
    ctx.fillStyle = s.color;
    if (n > 1) {
      ctx.beginPath();
      tracePolygon(ctx, g);
      ctx.fill();
    }
    for (const [cx, cy, r] of g.caps) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    if (s.tool === 'highlighter') ctx.globalAlpha = HIGHLIGHT_ALPHA;
    if (n === 1) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.points[0], s.points[1], s.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sharp = isSharpStroke(s);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = sharp ? 'miter' : 'round';
      if (sharp) ctx.miterLimit = 6;
      ctx.beginPath();
      if (sharp) traceSharp(ctx, toXY(s.points));
      else traceSmooth(ctx, toXY(s.points), true);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Dessine le fond dans l'espace monde (le contexte porte déjà la transformation de vue). */
export function drawBackgroundWorld(
  ctx: CanvasRenderingContext2D, bg: InkBackground, r: Bounds, pxScale: number, paper: InkPaperColor = 'dark'
) {
  const p = PAPER_COLORS[paper] || PAPER_COLORS.dark;
  ctx.fillStyle = p.bg;
  ctx.fillRect(r.minX, r.minY, r.maxX - r.minX, r.maxY - r.minY);
  if (bg === 'dark') return;
  let step = GRID;
  const minPx = bg === 'dots' ? 14 : 12;
  while (step * pxScale < minPx) step *= 2;
  const x0 = Math.floor(r.minX / step) * step;
  const y0 = Math.floor(r.minY / step) * step;
  if (bg === 'lined') {
    ctx.fillStyle = p.line;
    const t = 1 / pxScale;
    for (let y = y0; y <= r.maxY; y += step) ctx.fillRect(r.minX, y, r.maxX - r.minX, t);
  } else if (bg === 'grid') {
    ctx.fillStyle = p.line;
    const t = 1 / pxScale;
    for (let y = y0; y <= r.maxY; y += step) ctx.fillRect(r.minX, y, r.maxX - r.minX, t);
    for (let x = x0; x <= r.maxX; x += step) ctx.fillRect(x, r.minY, t, r.maxY - r.minY);
  } else {
    ctx.fillStyle = p.dot;
    const d = 2.4 / Math.sqrt(pxScale);
    for (let y = y0; y <= r.maxY; y += step) {
      for (let x = x0; x <= r.maxX; x += step) ctx.fillRect(x + 1.5 - d / 2, y + 1.5 - d / 2, d, d);
    }
  }
}

/** Dessine une feuille de page délimitée avec ombre portée, motif clippé et badge numéro discret. */
export function drawPageSheetWorld(
  ctx: CanvasRenderingContext2D,
  rect: Bounds,
  bg: InkBackground,
  pxScale: number,
  paper: InkPaperColor,
  pageIndex: number,
  totalPages: number,
  deskIsDark: boolean
) {
  const w = rect.maxX - rect.minX;
  const h = rect.maxY - rect.minY;
  const p = PAPER_COLORS[paper] || PAPER_COLORS.dark;

  ctx.save();
  // Ombre portée douce sous la feuille
  ctx.shadowColor = deskIsDark ? 'rgba(0,0,0,0.48)' : 'rgba(17,24,39,0.16)';
  ctx.shadowBlur = Math.max(8, 22 / Math.max(0.4, pxScale));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(2, 6 / Math.max(0.4, pxScale));
  ctx.fillStyle = p.bg;
  ctx.fillRect(rect.minX, rect.minY, w, h);
  ctx.restore();

  // Trame papier strictement clippée dans les bords de la feuille
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.minX, rect.minY, w, h);
  ctx.clip();
  drawBackgroundWorld(ctx, bg, rect, pxScale, paper);
  ctx.restore();

  // Bordure fine
  ctx.save();
  ctx.strokeStyle = isLightPaper(paper) ? 'rgba(17,24,39,0.14)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(0.75, 1 / pxScale);
  ctx.strokeRect(rect.minX, rect.minY, w, h);

  // Numéro de page discret au-dessus à droite
  if (totalPages > 1) {
    const fontSize = Math.max(11, Math.min(18, 12 / pxScale));
    ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = deskIsDark ? 'rgba(161,161,170,0.75)' : 'rgba(82,82,91,0.75)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${pageIndex + 1} / ${totalPages}`, rect.maxX, rect.minY - 6 / pxScale);
  }
  ctx.restore();
}

// -------------------------------------------------------------------
// Export PNG / SVG
// -------------------------------------------------------------------
function exportBounds(doc: InkDocument): Bounds {
  const b = docBounds(doc) ?? { minX: 0, minY: 0, maxX: 800, maxY: 600 };
  const pad = 32;
  let out = { minX: b.minX - pad, minY: b.minY - pad, maxX: b.maxX + pad, maxY: b.maxY + pad };
  const w = out.maxX - out.minX;
  const h = out.maxY - out.minY;
  if (w < 320) {
    const e = (320 - w) / 2;
    out = { ...out, minX: out.minX - e, maxX: out.maxX + e };
  }
  if (h < 240) {
    const e = (240 - h) / 2;
    out = { ...out, minY: out.minY - e, maxY: out.maxY + e };
  }
  return out;
}

export function renderInkToBlob(doc: InkDocument): Promise<Blob | null> {
  const b = exportBounds(doc);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const scale = Math.min(2, 4096 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.scale(scale, scale);
  ctx.translate(-b.minX, -b.minY);
  drawBackgroundWorld(ctx, doc.background, b, 1, doc.paperColor || 'dark');
  for (const s of doc.strokes) drawStroke(ctx, s);
  if (doc.textBlocks) {
    for (const tb of doc.textBlocks) drawTextBlock(ctx, tb);
  }
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export function renderInkPageToBlob(doc: InkDocument, pageIndex: number): Promise<Blob | null> {
  const size = doc.pageSize || 'a4';
  const orientation = doc.pageOrientation || 'portrait';
  const rect = getPageRect(pageIndex, size, orientation);
  const w = rect.maxX - rect.minX;
  const h = rect.maxY - rect.minY;
  const scale = Math.min(2, 4096 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.scale(scale, scale);
  ctx.translate(-rect.minX, -rect.minY);
  drawBackgroundWorld(ctx, doc.background, rect, 1, doc.paperColor || 'dark');
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.minX, rect.minY, w, h);
  ctx.clip();
  for (const s of doc.strokes) {
    if (boundsIntersect(strokeBounds(s), rect)) drawStroke(ctx, s);
  }
  if (doc.textBlocks) {
    for (const tb of doc.textBlocks) {
      if (boundsIntersect(textBlockBounds(tb), rect)) drawTextBlock(ctx, tb);
    }
  }
  ctx.restore();
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export function renderInkAllPagesToBlob(doc: InkDocument): Promise<Blob | null> {
  const size = doc.pageSize || 'a4';
  const orientation = doc.pageOrientation || 'portrait';
  const count = Math.max(1, doc.pageCount || 1);
  const { w, h } = getPageDimensions(size, orientation);
  const gap = 24;
  const totalH = count * h + (count - 1) * gap;
  const scale = Math.min(2, 4096 / Math.max(w, totalH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(totalH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.scale(scale, scale);
  ctx.fillStyle = isLightPaper(doc.paperColor || 'dark') ? '#e5e7eb' : '#090a0e';
  ctx.fillRect(0, 0, w, totalH);
  for (let i = 0; i < count; i++) {
    const srcRect = getPageRect(i, size, orientation);
    const dstY = i * (h + gap);
    ctx.save();
    ctx.translate(0, dstY - srcRect.minY);
    ctx.beginPath();
    ctx.rect(srcRect.minX, srcRect.minY, w, h);
    ctx.clip();
    drawBackgroundWorld(ctx, doc.background, srcRect, 1, doc.paperColor || 'dark');
    for (const s of doc.strokes) {
      if (boundsIntersect(strokeBounds(s), srcRect)) drawStroke(ctx, s);
    }
    if (doc.textBlocks) {
      for (const tb of doc.textBlocks) {
        if (boundsIntersect(textBlockBounds(tb), srcRect)) drawTextBlock(ctx, tb);
      }
    }
    ctx.restore();
  }
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

function strokesToSvgMarkup(strokes: InkStroke[]): string {
  const out: string[] = [];
  for (const s of strokes) {
    const n = s.points.length / 3;
    if (n < 1) continue;
    const color = safeColor(s.color);
    if (s.tool === 'fountain') {
      const g = fountainGeometry(s);
      if (n > 1) {
        const sp = new SvgPath();
        tracePolygon(sp, g);
        out.push(`<path d="${sp.d}" fill="${color}"/>`);
      }
      for (const [cx, cy, r] of g.caps) {
        out.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(Math.max(0.1, r))}" fill="${color}"/>`);
      }
    } else {
      const op = s.tool === 'highlighter' ? ` opacity="${HIGHLIGHT_ALPHA}"` : '';
      if (n === 1) {
        out.push(`<circle cx="${f2(s.points[0])}" cy="${f2(s.points[1])}" r="${f2(s.width / 2)}" fill="${color}"${op}/>`);
      } else {
        const sp = new SvgPath();
        const sharp = isSharpStroke(s);
        if (sharp) traceSharp(sp, toXY(s.points));
        else traceSmooth(sp, toXY(s.points), true);
        const join = sharp ? 'miter' : 'round';
        out.push(
          `<path d="${sp.d}" fill="none" stroke="${color}" stroke-width="${f2(s.width)}" stroke-linecap="round" stroke-linejoin="${join}"${op}/>`
        );
      }
    }
  }
  return out.join('');
}

export function inkPageToSvg(doc: InkDocument, pageIndex: number): string {
  const size = doc.pageSize || 'a4';
  const orientation = doc.pageOrientation || 'portrait';
  const rect = getPageRect(pageIndex, size, orientation);
  const w = rect.maxX - rect.minX;
  const h = rect.maxY - rect.minY;
  const paper = doc.paperColor || 'dark';
  const p = PAPER_COLORS[paper] || PAPER_COLORS.dark;
  const clipId = `page-clip-${pageIndex}`;
  const visibleStrokes = doc.strokes.filter((s) => boundsIntersect(strokeBounds(s), rect));
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f2(rect.minX)} ${f2(rect.minY)} ${f2(w)} ${f2(h)}" width="${Math.round(w)}" height="${Math.round(h)}">`
  );
  parts.push(
    `<defs>` +
      `<clipPath id="${clipId}"><rect x="${f2(rect.minX)}" y="${f2(rect.minY)}" width="${f2(w)}" height="${f2(h)}"/></clipPath>` +
      `<pattern id="lined" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect width="${GRID}" height="1" fill="${p.line}"/></pattern>` +
      `<pattern id="grid" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect width="${GRID}" height="1" fill="${p.line}"/><rect width="1" height="${GRID}" fill="${p.line}"/></pattern>` +
      `<pattern id="dots" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect x="0.3" y="0.3" width="2.4" height="2.4" fill="${p.dot}"/></pattern>` +
      `</defs>`
  );
  parts.push(`<rect x="${f2(rect.minX)}" y="${f2(rect.minY)}" width="${f2(w)}" height="${f2(h)}" fill="${p.bg}"/>`);
  if (doc.background !== 'dark') {
    parts.push(
      `<rect x="${f2(rect.minX)}" y="${f2(rect.minY)}" width="${f2(w)}" height="${f2(h)}" fill="url(#${doc.background})"/>`
    );
  }
  const visibleText = (doc.textBlocks || []).filter((tb) => boundsIntersect(textBlockBounds(tb), rect));
  parts.push(`<g clip-path="url(#${clipId})">${strokesToSvgMarkup(visibleStrokes)}${textBlocksToSvgMarkup(visibleText)}</g>`);
  parts.push('</svg>');
  return parts.join('');
}

export function inkAllPagesToSvgList(doc: InkDocument): string[] {
  const count = Math.max(1, doc.pageCount || 1);
  return Array.from({ length: count }, (_, i) => inkPageToSvg(doc, i));
}

class SvgPath implements PathLike {
  d = '';
  private f(n: number) {
    return (Math.round(n * 100) / 100).toString();
  }
  moveTo(x: number, y: number) {
    this.d += `M${this.f(x)} ${this.f(y)}`;
  }
  lineTo(x: number, y: number) {
    this.d += `L${this.f(x)} ${this.f(y)}`;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    this.d += `Q${this.f(cx)} ${this.f(cy)} ${this.f(x)} ${this.f(y)}`;
  }
  closePath() {
    this.d += 'Z';
  }
}

const f2 = (n: number) => (Math.round(n * 100) / 100).toString();

export function inkToSvg(doc: InkDocument): string {
  const b = exportBounds(doc);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const paper = doc.paperColor || 'dark';
  const p = PAPER_COLORS[paper] || PAPER_COLORS.dark;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f2(b.minX)} ${f2(b.minY)} ${f2(w)} ${f2(h)}" width="${Math.round(w)}" height="${Math.round(h)}">`
  );
  parts.push(
    `<defs>` +
      `<pattern id="lined" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect width="${GRID}" height="1" fill="${p.line}"/></pattern>` +
      `<pattern id="grid" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect width="${GRID}" height="1" fill="${p.line}"/><rect width="1" height="${GRID}" fill="${p.line}"/></pattern>` +
      `<pattern id="dots" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse"><rect x="0.3" y="0.3" width="2.4" height="2.4" fill="${p.dot}"/></pattern>` +
      `</defs>`
  );
  parts.push(`<rect x="${f2(b.minX)}" y="${f2(b.minY)}" width="${f2(w)}" height="${f2(h)}" fill="${p.bg}"/>`);
  if (doc.background !== 'dark') {
    parts.push(
      `<rect x="${f2(b.minX)}" y="${f2(b.minY)}" width="${f2(w)}" height="${f2(h)}" fill="url(#${doc.background})"/>`
    );
  }
  for (const s of doc.strokes) {
    const n = s.points.length / 3;
    if (n < 1) continue;
    const color = safeColor(s.color);
    if (s.tool === 'fountain') {
      const g = fountainGeometry(s);
      if (n > 1) {
        const sp = new SvgPath();
        tracePolygon(sp, g);
        parts.push(`<path d="${sp.d}" fill="${color}"/>`);
      }
      for (const [cx, cy, r] of g.caps) {
        parts.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(Math.max(0.1, r))}" fill="${color}"/>`);
      }
    } else {
      const op = s.tool === 'highlighter' ? ` opacity="${HIGHLIGHT_ALPHA}"` : '';
      if (n === 1) {
        parts.push(
          `<circle cx="${f2(s.points[0])}" cy="${f2(s.points[1])}" r="${f2(s.width / 2)}" fill="${color}"${op}/>`
        );
      } else {
        const sp = new SvgPath();
        const sharp = isSharpStroke(s);
        if (sharp) traceSharp(sp, toXY(s.points));
        else traceSmooth(sp, toXY(s.points), true);
        const join = sharp ? 'miter' : 'round';
        parts.push(
          `<path d="${sp.d}" fill="none" stroke="${color}" stroke-width="${f2(s.width)}" stroke-linecap="round" stroke-linejoin="${join}"${op}/>`
        );
      }
    }
  }
  if (doc.textBlocks && doc.textBlocks.length > 0) {
    parts.push(textBlocksToSvgMarkup(doc.textBlocks));
  }

  parts.push('</svg>');
  return parts.join('');
}

// -------------------------------------------------------------------
// Reconnaissance de formes (ligne, rectangle, cercle/ellipse, flèche)
// -------------------------------------------------------------------
export function recognizeShape(s: InkStroke, scale = 1): InkStroke | null {
  const n = s.points.length / 3;
  if (n < 6) return null;
  const xy = toXY(s.points);

  let pathLen = 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = xy[i * 2], y = xy[i * 2 + 1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (i > 0) pathLen += Math.hypot(x - xy[(i - 1) * 2], y - xy[(i - 1) * 2 + 1]);
  }
  if (pathLen < 60 / scale) return null;

  const w = maxX - minX;
  const h = maxY - minY;
  const gap = Math.hypot(xy[n * 2 - 2] - xy[0], xy[n * 2 - 1] - xy[1]);
  const mk = (pts: number[]): InkStroke => ({ ...s, id: uid(), points: densifyXY(pts, 8, 0.6) });

  // ---------- Formes fermées ----------
  if (gap < 0.2 * pathLen) {
    if (Math.min(w, h) < 0.12 * Math.max(w, h)) return null;
    const rs = resampleXY(xy, 64);
    const m = rs.length / 2;

    // Rectangularité : distance moyenne au périmètre de la boîte + ratio d'aire
    let sumD = 0;
    for (let i = 0; i < m; i++) {
      const x = rs[i * 2], y = rs[i * 2 + 1];
      sumD += Math.max(0, Math.min(x - minX, maxX - x, y - minY, maxY - y));
    }
    const rectScore = sumD / m / ((w + h) / 2);
    let area = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      area += rs[i * 2] * rs[j * 2 + 1] - rs[j * 2] * rs[i * 2 + 1];
    }
    const areaRatio = Math.abs(area / 2) / (w * h);

    // Ellipticité : écart-type du rayon normalisé
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const a = w / 2, b = h / 2;
    const rads: number[] = [];
    for (let i = 0; i < m; i++) rads.push(Math.hypot((rs[i * 2] - cx) / a, (rs[i * 2 + 1] - cy) / b));
    const mean = rads.reduce((p, c) => p + c, 0) / m;
    const std = Math.sqrt(rads.reduce((p, c) => p + (c - mean) * (c - mean), 0) / m);
    const ellScore = std / mean;

    if (areaRatio > 0.87 && rectScore < 0.06) {
      return mk([minX, minY, maxX, minY, maxX, maxY, minX, maxY, minX, minY]);
    }
    if (ellScore < 0.12 && areaRatio < 0.9) {
      const aspect = Math.max(w, h) / Math.min(w, h);
      const ra = aspect < 1.18 ? (w + h) / 4 : a;
      const rb = aspect < 1.18 ? (w + h) / 4 : b;
      const pts: number[] = [];
      for (let i = 0; i <= 72; i++) {
        const t = (Math.PI * 2 * i) / 72;
        pts.push(cx + ra * Math.cos(t), cy + rb * Math.sin(t));
      }
      return mk(pts);
    }
    return null;
  }

  // ---------- Formes ouvertes : ligne / flèche ----------
  const keep = rdpKeep(xy, 2, 0.06 * pathLen);
  const v: [number, number][] = [];
  for (let i = 0; i < n; i++) if (keep[i]) v.push([xy[i * 2], xy[i * 2 + 1]]);

  if (v.length === 2) {
    let [x0, y0] = v[0];
    let [x1, y1] = v[1];
    const ang = (Math.atan2(Math.abs(y1 - y0), Math.abs(x1 - x0)) * 180) / Math.PI;
    if (ang < 6) {
      const my = (y0 + y1) / 2;
      y0 = my;
      y1 = my;
    } else if (ang > 84) {
      const mx = (x0 + x1) / 2;
      x0 = mx;
      x1 = mx;
    }
    return mk([x0, y0, x1, y1]);
  }

  if (v.length >= 3 && v.length <= 6) {
    const lens: number[] = [];
    for (let i = 0; i < v.length - 1; i++) lens.push(Math.hypot(v[i + 1][0] - v[i][0], v[i + 1][1] - v[i][1]));
    let li = 0;
    for (let i = 1; i < lens.length; i++) if (lens[i] > lens[li]) li = i;
    const L = lens[li];
    if (L < 0.5 * pathLen) return null;

    let tip: [number, number];
    let tail: [number, number];
    let others: [number, number][];
    if (li === 0) {
      tail = v[0];
      tip = v[1];
      others = v.slice(2);
    } else if (li === v.length - 2) {
      tip = v[li];
      tail = v[li + 1];
      others = v.slice(0, li);
    } else {
      return null;
    }
    if (!others.every((o) => Math.hypot(o[0] - tip[0], o[1] - tip[1]) <= 0.5 * L)) return null;

    const back = Math.atan2(tail[1] - tip[1], tail[0] - tip[0]);
    const barb = Math.max(14, Math.min(64, 0.28 * L));
    const da = (28 * Math.PI) / 180;
    const b1: [number, number] = [tip[0] + barb * Math.cos(back + da), tip[1] + barb * Math.sin(back + da)];
    const b2: [number, number] = [tip[0] + barb * Math.cos(back - da), tip[1] + barb * Math.sin(back - da)];
    return mk([tail[0], tail[1], tip[0], tip[1], b1[0], b1[1], tip[0], tip[1], b2[0], b2[1]]);
  }

  return null;
}
