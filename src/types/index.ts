// Types et Modèles de données pour Syntropy OS

export type ParaCategory = 'project' | 'area' | 'resource' | 'archive';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived';

export type ThemeMode = 'dark' | 'light';

export type ThemeSetting = 'light' | 'dark' | 'auto';
export type AccentColor = 'indigo' | 'blue' | 'emerald' | 'rose' | 'amber' | 'mono';
export type TypographyStyle = 'sans' | 'serif' | 'mono';
export type DisplayDensity = 'comfortable' | 'compact';
export type AutoSaveDelay = 500 | 2000 | 5000;
export type StartupView = '/' | '/tasks' | '/notes' | '/calendar';
export type FirstDayOfWeek = 'monday' | 'sunday';

export interface AppSettings {
  // 1. Apparence & Personnalisation (Système Professional)
  theme: ThemeSetting;
  accentColor: AccentColor;
  typography: TypographyStyle;
  density: DisplayDensity;
  reducedMotion?: boolean;

  // 2. Éditeur de Notes
  defaultInkPaperColor?: InkPaperColor;
  inkWidthPresets?: InkWidthPresetsMap;
  inkEraserWidths?: InkEraserWidthsMap;
  inkToolPresets?: InkStylusPreset[];
  showWordCount: boolean;
  autoSaveDelay: AutoSaveDelay;

  // 3. Organisation & Productivité
  startupView: StartupView;
  firstDayOfWeek: FirstDayOfWeek;
  defaultTaskPriority: TaskPriority;

  // 4. Gestion des Données & Confidentialité
  showSyncStatusBadge: boolean;

  // 5. Profil
  greetingName: string;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin?: boolean;
  role?: 'admin' | 'user';
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: ParaCategory;
  projectId?: string;
  dueDate?: string; // YYYY-MM-DD
  completedAt?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  userId?: string;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  category: ParaCategory;
  status: ProjectStatus;
  color?: string; // Hex ou nom de couleur
  deadline?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  userId?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startDate: string; // YYYY-MM-DD ou YYYY-MM-DDTHH:mm
  endDate?: string;   // YYYY-MM-DD ou YYYY-MM-DDTHH:mm
  allDay?: boolean;
  color?: string;     // Hex de couleur ou classe
  location?: string;
  category?: ParaCategory | 'event';
  source?: 'manual' | 'ical' | 'google';
  externalId?: string; // UID iCal ou Google pour déduplication
  createdAt: string;
  updatedAt: string;
  userId?: string;
}

export interface ICalSyncFeed {
  id: string;
  name: string;
  url: string;
  color?: string;
  lastSyncedAt?: string;
  eventsCount?: number;
  autoSync?: boolean;
  error?: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string | null; // Données base64 (peut être omis dans Firestore pour respecter la limite de 1 Mo)
  thumbnailUrl?: string | null; // Miniature ultralégère pour affichage instantané
  uploadedAt: string;
  chunksCount?: number; // Nombre de fragments stockés en sous-collection Firestore
  isCloudSynced?: boolean; // Indique si le fichier est répliqué sur le cloud
}

export interface NoteFolder {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  createdAt: string;
  userId?: string;
  parentId?: string | null; // ID du dossier parent (pour les sous-dossiers imbriqués)
}

// ===== Syntropy Stylus & Star Canvas =====
export type InkPenTool = 'pen' | 'fountain' | 'highlighter';
export type InkShapeKind = 'line' | 'arrow' | 'double_arrow' | 'rect' | 'ellipse' | 'triangle' | 'diamond';
export type InkTool = InkPenTool | 'eraser' | 'lasso' | 'shape' | 'text';
export type InkEraserMode = 'stroke' | 'pixel';
export type InkBackground = 'dark' | 'lined' | 'grid' | 'dots';
export type InkPaperColor = 'dark' | 'white' | 'sepia' | 'slate';
export type InkWidthPreset = 'thin' | 'medium' | 'thick';
export type InkWidthPresetsMap = Record<InkPenTool, Record<InkWidthPreset, number>>;
export type InkEraserWidthsMap = Record<InkWidthPreset, number>;
export type InkLayout = 'infinite' | 'pages';
export type InkPageSize = 'a4' | 'a5' | 'letter';
export type InkPageOrientation = 'portrait' | 'landscape';
export type InkPageViewMode = 'vertical' | 'single';

export interface InkTextBlock {
  id: string;
  text: string;
  x: number; // coordonnée monde (coin haut-gauche)
  y: number;
  color: string;
  fontSize: number; // px monde
  bold?: boolean;
}

/** Stylet pré-enregistré dans la Trousse manuscrite (synchronisé dans AppSettings / Firestore). */
export interface InkStylusPreset {
  id: string;
  name: string;
  tool: InkPenTool;
  /** Couleur hex (#RRGGBB) ou 'auto' pour s'adapter automatiquement au papier (noir sur clair / ivoire sur sombre). */
  color: string;
  width: number;
  shapeAssist?: boolean;
}

export interface InkStroke {
  id: string;
  tool: InkPenTool;
  color: string;
  width: number; // en unités "monde"
  points: number[]; // [x, y, pressure, x, y, pressure, ...]
  /** Tracé à segments droits et angles vifs (formes géométriques, flèches). */
  sharp?: boolean;
}

export interface InkDocument {
  version: 1;
  background: InkBackground;
  paperColor?: InkPaperColor;
  strokes: InkStroke[];
  textBlocks?: InkTextBlock[];
  // Métadonnées optionnelles du mode Pages (absentes => 'infinite' pour rétrocompatibilité)
  layout?: InkLayout;
  pageSize?: InkPageSize;
  pageOrientation?: InkPageOrientation;
  pageCount?: number;
  pageViewMode?: InkPageViewMode;
}

// Emplacement manuscrit intégré dans une note classique (référencé dans le texte par @@ink:<id>@@)
export interface InkBlockData {
  ink: string; // Encre encodée (voir inkCodec) — chaîne vide si l'emplacement est vierge
  h: number; // Hauteur d'affichage en pixels
}

export interface Note {
  id: string;
  title: string;
  content: string; // Markdown (fallback & recherche)
  richContent?: string; // HTML structuré TipTap (WYSIWYG)
  category: ParaCategory;
  folderId?: string; // ID du dossier parent
  projectId?: string;
  tags: string[];
  isPinned?: boolean;
  attachments?: NoteAttachment[]; // Documents importés (PDF, images, etc.)
  format?: 'text' | 'ink'; // Mode d'affichage courant (texte ou manuscrit)
  ink?: string | null; // Données vectorielles encodées (compressées) — inline
  inkChunks?: number; // Nombre de chunks si stocké en sous-collection
  inkBlocks?: string | null; // JSON { [blockId]: InkBlockData } des emplacements manuscrits intégrés au texte — inline
  inkBlocksChunks?: number; // Nombre de chunks si stocké en sous-collection
  createdAt: string;
  updatedAt: string;
  userId?: string;
}

export interface ParaStats {
  projectsCount: number;
  areasCount: number;
  resourcesCount: number;
  archivesCount: number;
  completedTasksCount: number;
  pendingTasksCount: number;
  totalNotesCount: number;
  notesCount: number;
  classicNotesCount: number;
  inkNotesCount: number;
}
