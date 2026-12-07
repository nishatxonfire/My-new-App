import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ClipboardPaste,
  Hand,
  PenTool,
  Redo2,
  RotateCcw,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CustomTemplateModal } from './components/CustomTemplateModal';
import { EditorSidebar } from './components/EditorSidebar';
import { EditorTopBar } from './components/EditorTopBar';
import { InspectorPanel, type InspectorPanelProps } from './components/InspectorPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoCropModal } from './components/PhotoCropModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ToastContainer } from './components/ToastContainer';
import { WelcomeModal } from './components/WelcomeModal';
import {
  BASE_LAYER_ORDER,
  BUILTIN_FONTS,
  CARD_TEMPLATES,
  DEFAULT_BACKGROUND_GRADIENT,
  DEFAULT_NEWS_PHOTO_SRC,
  DEFAULT_PHOTO_SRC,
  DEFAULT_WATERMARK_SETTINGS,
  SOCIAL_ICON_PRESETS,
  buildQuoteSettings,
  createDefaultProjects,
  createSnapshotFromTemplate,
  deepCloneSnapshot,
  getDefaultPhotoForCategory,
  getExportDimensions,
  getTemplateById,
  isBuiltinDefaultPhotoSrc,
  toBengaliNumber,
} from './data/templates';
import { HomePage } from './pages/HomePage';
import { LearnPage } from './pages/LearnPage';
import { MyWorkPage } from './pages/MyWorkPage';
import { TemplatesPage, type TemplateSortMode } from './pages/TemplatesPage';
import type {
  BackgroundGradient,
  CardSnapshot,
  CardTemplate,
  CustomTextItem,
  DecorShapeItem,
  DecorShapeType,
  DownloadHistoryItem,
  EditorTab,
  ExportFormat,
  ExportResolution,
  ExtraImageItem,
  FontPreset,
  LayerId,
  RectBox,
  RenderResult,
  SavedProject,
  SnapState,
  SocialIconItem,
  SocialPlatform,
  ToastItem,
  ToastVariant,
  ViewMode,
} from './types';
import {
  exportCanvasToBlob,
  renderCardToContext,
  resolveLayerOrder,
  triggerAndroidSafeDownload,
  waitForImageReady,
} from './utils/canvasRenderer';
import { validateAndReadImageFile, validateFontFile } from './utils/security';
import {
  loadCachedSiteStats,
  registerSiteVisit,
  trackTemplateDownload,
  type SiteAnalyticsStats,
} from './utils/analyticsClient';

const STORAGE_PROJECTS_KEY = 'nishat-studio-projects-v1';
const STORAGE_ACTIVE_KEY = 'nishat-studio-active-project-v1';
const STORAGE_CUSTOM_TEMPLATES_KEY = 'nishat-studio-custom-templates-v1';
const STORAGE_FAVORITES_TPL_KEY = 'nishat-studio-favorite-templates-v1';
const STORAGE_DOWNLOAD_HISTORY_KEY = 'nishat-studio-download-history-v1';
const STORAGE_WELCOME_DISMISSED_KEY = 'nishat-studio-welcome-dismissed-v1';
const LEGACY_PROJECTS_KEY = 'mxb-photocard-projects-v2';
const LEGACY_ACTIVE_KEY = 'mxb-photocard-active-project-v2';
const THEME_KEY = 'nishat-studio-theme';

const SHAPE_LABELS: Record<DecorShapeType, string> = {
  circle: 'বৃত্ত',
  rect: 'আয়তক্ষেত্র',
  pill: 'পিল ব্যাজ',
  star: 'তারকা',
  ring: 'রিং',
  diamond: 'ডায়মন্ড',
  line: 'ডিভাইডার লাইন',
};

const TAB_TITLES: Record<EditorTab, string> = {
  text: 'টেক্সট ও বক্তার তথ্য',
  layers: 'লেয়ার ম্যানেজার',
  style: 'ফন্ট, স্টাইল, সোশাল ও রং',
  photo: 'পোর্ট্রেট ছবি, ক্রপ ও রোটেশন',
  logo: 'লোগো ও ব্র্যান্ড',
  template: 'টেমপ্লেট বদলান',
  export: 'ডাউনলোড ও এক্সপোর্ট',
};

function sanitizeWebsiteUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  return url
    .replace(/mxbnews\.com/gi, 'nishatstudio.com')
    .replace(/mxbportal\.com/gi, 'nishatstudio.com')
    .replace(/nbrnews\.com/gi, 'nishatstudio.com')
    .replace(/nbrportal\.com/gi, 'nishatstudio.com')
    .replace(/@mxbphotocard/gi, '@nishatstudio')
    .replace(/@nbrphotocard/gi, '@nishatstudio');
}

function sanitizeProjectName(name: string | undefined, fallback: string): string {
  if (!name) return fallback;
  return name
    .replace(/হালফটোন আর্ক উক্তি/g, 'Nishat উক্তি')
    .replace(/NBR উক্তি/g, 'Nishat উক্তি')
    .replace(/NBR ফটোকার্ড/g, 'Nishat Studio');
}

function sanitizePhotoSrc(src: string | undefined, fallback: string = DEFAULT_PHOTO_SRC): string {
  if (!src) return fallback;
  if (src === DEFAULT_PHOTO_SRC || src === DEFAULT_NEWS_PHOTO_SRC) {
    return src;
  }
  if (
    src.includes('Noman_Hossain') ||
    src.includes('/assets/aistudio/') ||
    src === '/assets/default-portrait.jpg' ||
    src === '/assets/default-portrait.png'
  ) {
    return fallback;
  }
  return src;
}

function isHexColorDark(hex: string): boolean {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 3 && clean.length !== 6) return false;
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 145;
}

function normalizeSnapshot(
  raw: Partial<CardSnapshot> | undefined,
  customTemplates: CardTemplate[] = [],
): CardSnapshot {
  const isLegacyArc = raw?.templateId === 'quote-arc-halftone';
  const tpl = getTemplateById(
    !raw?.templateId || isLegacyArc ? 'quote-corporate-overlap' : raw.templateId,
    customTemplates,
  );
  const base = createSnapshotFromTemplate(tpl);
  const categoryDefaultPhoto = tpl.defaultPhotoSrc || getDefaultPhotoForCategory(tpl.category);

  if (!raw || isLegacyArc) {
    return deepCloneSnapshot({
      ...base,
      photoSrc: sanitizePhotoSrc(raw?.photoSrc, categoryDefaultPhoto),
    });
  }

  const rawQs: Partial<CardSnapshot['quoteSettings']> = raw.quoteSettings || {};
  return deepCloneSnapshot({
    ...base,
    ...raw,
    templateId: tpl.id,
    projectName: sanitizeProjectName(raw.projectName, base.projectName),
    websiteUrl: sanitizeWebsiteUrl(raw.websiteUrl, base.websiteUrl),
    palette: { ...base.palette, ...(raw.palette || {}) },
    quoteSettings: {
      ...base.quoteSettings,
      ...rawQs,
      authorName: rawQs.authorName ?? base.quoteSettings.authorName,
      authorTitle: rawQs.authorTitle ?? base.quoteSettings.authorTitle,
      sourceText: rawQs.sourceText ?? base.quoteSettings.sourceText,
      badgeText: rawQs.badgeText ?? base.quoteSettings.badgeText,
      ratingText: rawQs.ratingText ?? base.quoteSettings.ratingText,
      questionText: rawQs.questionText ?? base.quoteSettings.questionText,
      questionAuthor: rawQs.questionAuthor ?? base.quoteSettings.questionAuthor,
      questionMeta: rawQs.questionMeta ?? base.quoteSettings.questionMeta,
    },
    subheading: { ...base.subheading, ...(raw.subheading || {}) },
    logoSettings: { ...base.logoSettings, ...(raw.logoSettings || {}) },
    watermark: { ...DEFAULT_WATERMARK_SETTINGS, ...(raw.watermark || {}) },
    photoSrc: sanitizePhotoSrc(raw.photoSrc, categoryDefaultPhoto),
    photoRotation: typeof raw.photoRotation === 'number' ? raw.photoRotation : 0,
    photoCrop: raw.photoCrop ?? null,
    photoBrightness: typeof raw.photoBrightness === 'number' ? raw.photoBrightness : 100,
    photoContrast: typeof raw.photoContrast === 'number' ? raw.photoContrast : 100,
    photoSaturation: typeof raw.photoSaturation === 'number' ? raw.photoSaturation : 100,
    photoBorderWidth: typeof raw.photoBorderWidth === 'number' ? raw.photoBorderWidth : 0,
    photoBorderColor: raw.photoBorderColor || '#ffffff',
    photoCornerRadius: typeof raw.photoCornerRadius === 'number' ? raw.photoCornerRadius : 0,
    backgroundImageSrc: raw.backgroundImageSrc || '',
    backgroundColorOverride: raw.backgroundColorOverride || '',
    backgroundGradient: raw.backgroundGradient
      ? {
          ...DEFAULT_BACKGROUND_GRADIENT,
          ...raw.backgroundGradient,
          colors:
            Array.isArray(raw.backgroundGradient.colors) && raw.backgroundGradient.colors.length >= 2
              ? [...raw.backgroundGradient.colors]
              : [...(base.backgroundGradient?.colors || DEFAULT_BACKGROUND_GRADIENT.colors)],
        }
      : base.backgroundGradient
      ? {
          ...base.backgroundGradient,
          colors: [...base.backgroundGradient.colors],
        }
      : {
          ...DEFAULT_BACKGROUND_GRADIENT,
          colors: [...DEFAULT_BACKGROUND_GRADIENT.colors],
        },
    headlineStrokeWidth: typeof raw.headlineStrokeWidth === 'number' ? raw.headlineStrokeWidth : 0,
    headlineStrokeColor: raw.headlineStrokeColor || '#000000',
    authorOffsetX: typeof raw.authorOffsetX === 'number' ? raw.authorOffsetX : 0,
    authorOffsetY: typeof raw.authorOffsetY === 'number' ? raw.authorOffsetY : 0,
    dateOffsetX: typeof raw.dateOffsetX === 'number' ? raw.dateOffsetX : 0,
    dateOffsetY: typeof raw.dateOffsetY === 'number' ? raw.dateOffsetY : 0,
    footerOffsetX: typeof raw.footerOffsetX === 'number' ? raw.footerOffsetX : 0,
    footerOffsetY: typeof raw.footerOffsetY === 'number' ? raw.footerOffsetY : 0,
    templatePhotoTransforms:
      raw.templatePhotoTransforms && typeof raw.templatePhotoTransforms === 'object'
        ? raw.templatePhotoTransforms
        : {},
    decorShapes: Array.isArray(raw.decorShapes) ? raw.decorShapes : [],
    socialIcons: Array.isArray(raw.socialIcons) ? raw.socialIcons : [],
    customTexts: Array.isArray(raw.customTexts) ? raw.customTexts : [],
    extraImages: Array.isArray(raw.extraImages) ? raw.extraImages : [],
  });
}

function loadCustomTemplates(): CardTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadFavoriteTemplateIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_FAVORITES_TPL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadDownloadHistory(): DownloadHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOWNLOAD_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function loadSavedProjects(customTemplates: CardTemplate[] = []): SavedProject[] {
  try {
    const rawJson = localStorage.getItem(STORAGE_PROJECTS_KEY) ?? localStorage.getItem(LEGACY_PROJECTS_KEY);
    if (!rawJson) return createDefaultProjects();
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length === 0) return createDefaultProjects();
    return parsed.map((proj: SavedProject) => {
      const snap = normalizeSnapshot(proj.snapshot, customTemplates);
      return {
        ...proj,
        templateId: snap.templateId,
        name: sanitizeProjectName(proj.name, snap.projectName),
        snapshot: snap,
      };
    });
  } catch {
    return createDefaultProjects();
  }
}

function loadInitialActiveId(projects: SavedProject[]): string {
  try {
    const saved =
      localStorage.getItem(STORAGE_ACTIVE_KEY) ?? localStorage.getItem(LEGACY_ACTIVE_KEY);
    if (saved && projects.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore storage read failure
  }
  return projects[0]?.id ?? 'bd9e0e2a-0814-45f4-98b2-8eab95921324';
}

function hitTestBox(x: number, y: number, box: RectBox | null | undefined, extraPad = 0): boolean {
  if (!box) return false;
  return (
    x >= box.x - extraPad &&
    x <= box.x + box.width + extraPad &&
    y >= box.y - extraPad &&
    y <= box.y + box.height + extraPad
  );
}

function hitTestAnyBox(x: number, y: number, boxes: RectBox[] | null | undefined, extraPad = 0): boolean {
  if (!boxes || boxes.length === 0) return false;
  return boxes.some((b) => hitTestBox(x, y, b, extraPad));
}

const VALID_VIEWS: ViewMode[] = ['home', 'templates', 'editor', 'my-work', 'learn'];

interface RouteState {
  view: ViewMode;
  returnView: ViewMode;
  galleryCategory: string;
  homeCategory: string;
  __idx?: number;
}

function readInitialRouteFromHash(): RouteState {
  try {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) {
      return {
        view: 'home',
        returnView: 'templates',
        galleryCategory: 'সব',
        homeCategory: 'সব',
      };
    }
    const params = new URLSearchParams(hash);
    const rawView = params.get('view') as ViewMode | null;
    const view: ViewMode = rawView && VALID_VIEWS.includes(rawView) ? rawView : 'home';
    const rawRet = params.get('ret') as ViewMode | null;
    const returnView: ViewMode =
      rawRet && VALID_VIEWS.includes(rawRet) && rawRet !== 'editor' ? rawRet : 'templates';
    const galleryCategory = params.get('cat') || 'সব';
    const homeCategory = params.get('hcat') || 'সব';
    return {
      view,
      returnView,
      galleryCategory,
      homeCategory,
    };
  } catch {
    return {
      view: 'home',
      returnView: 'templates',
      galleryCategory: 'সব',
      homeCategory: 'সব',
    };
  }
}

function buildHashFromRoute(r: RouteState): string {
  const params = new URLSearchParams();
  if (r.view !== 'home') {
    params.set('view', r.view);
  }
  if (r.view === 'editor' && r.returnView && r.returnView !== 'templates') {
    params.set('ret', r.returnView);
  }
  if (r.galleryCategory && r.galleryCategory !== 'সব') {
    params.set('cat', r.galleryCategory);
  }
  if (r.homeCategory && r.homeCategory !== 'সব') {
    params.set('hcat', r.homeCategory);
  }
  const qs = params.toString();
  return qs ? `#${qs}` : `${window.location.pathname}${window.location.search}`;
}

export default function App() {
  const [customTemplates, setCustomTemplates] = useState<CardTemplate[]>(() => loadCustomTemplates());
  const [favoriteTemplateIds, setFavoriteTemplateIds] = useState<string[]>(() => loadFavoriteTemplateIds());
  const [downloadHistory, setDownloadHistory] = useState<DownloadHistoryItem[]>(() => loadDownloadHistory());

  const [initialStore] = useState(() => {
    const custom = loadCustomTemplates();
    const list = loadSavedProjects(custom);
    const activeId = loadInitialActiveId(list);
    const found = list.find((p) => p.id === activeId) ?? list[0];
    return { list, activeId, snapshot: deepCloneSnapshot(found.snapshot) };
  });
  const [projects, setProjects] = useState<SavedProject[]>(initialStore.list);
  const [activeProjectId, setActiveProjectId] = useState<string>(initialStore.activeId);
  const [snapshot, setSnapshot] = useState<CardSnapshot>(initialStore.snapshot);

  const [initialRoute] = useState<RouteState>(() => readInitialRouteFromHash());
  const [currentView, setCurrentView] = useState<ViewMode>(initialRoute.view);
  const [editorReturnView, setEditorReturnView] = useState<ViewMode>(initialRoute.returnView);
  const [galleryCategoryFilter, setGalleryCategoryFilter] = useState<string>(initialRoute.galleryCategory);
  const [gallerySearchQuery, setGallerySearchQuery] = useState<string>('');
  const [gallerySortBy, setGallerySortBy] = useState<TemplateSortMode>('default');
  const [galleryVisibleCount, setGalleryVisibleCount] = useState<number>(24);
  const [homeCategoryFilter, setHomeCategoryFilter] = useState<string>(initialRoute.homeCategory);
  const [homeSearchQuery, setHomeSearchQuery] = useState<string>('');
  const [customCreatorOpen, setCustomCreatorOpen] = useState(false);

  const historyIdxRef = useRef<number>(0);
  const navStackRef = useRef<RouteState[]>([{ ...initialRoute, __idx: 0 }]);
  const scrollMemoryRef = useRef<Record<string, number>>({});
  const routeRef = useRef<RouteState>(initialRoute);
  routeRef.current = {
    view: currentView,
    returnView: editorReturnView,
    galleryCategory: galleryCategoryFilter,
    homeCategory: homeCategoryFilter,
  };

  const [customFonts, setCustomFonts] = useState<FontPreset[]>([]);
  const [fontRefreshTick, setFontRefreshTick] = useState(0);
  const [undoStack, setUndoStack] = useState<CardSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<CardSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<EditorTab>('text');
  const [mobileActiveTab, setMobileActiveTab] = useState<EditorTab | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<LayerId>('headline');
  const [outlineLayerId, setOutlineLayerId] = useState<LayerId | null>(null);
  const [activeCustomTextId, setActiveCustomTextId] = useState<string | null>(null);
  const [activeExtraImageId, setActiveExtraImageId] = useState<string | null>(null);
  const [activeDecorShapeId, setActiveDecorShapeId] = useState<string | null>(null);
  const [activeSocialIconId, setActiveSocialIconId] = useState<string | null>(null);

  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [exportResolution, setExportResolution] = useState<ExportResolution>('hd');
  const [exportQuality, setExportQuality] = useState(95);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStage, setDownloadStage] = useState('');
  const [downloadDone, setDownloadDone] = useState(false);
  const [copyDone, setCopyDone] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const [stageZoomMode, setStageZoomMode] = useState<'fit' | 'custom'>('fit');
  const [stageZoomPercent, setStageZoomPercent] = useState(100);
  const [stagePanX, setStagePanX] = useState(0);
  const [stagePanY, setStagePanY] = useState(0);
  const [panToolActive, setPanToolActive] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isStageDragging, setIsStageDragging] = useState(false);
  const [pencilMode, setPencilMode] = useState(false);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_WELCOME_DISMISSED_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [siteStats, setSiteStats] = useState<SiteAnalyticsStats>(() => loadCachedSiteStats());

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [defaultPhotoImg, setDefaultPhotoImg] = useState<HTMLImageElement | null>(null);
  const [activePhotoImg, setActivePhotoImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [backgroundImg, setBackgroundImg] = useState<HTMLImageElement | null>(null);
  const [extraImageEls, setExtraImageEls] = useState<Record<string, HTMLImageElement>>({});
  const [snapState, setSnapState] = useState<SnapState>({
    isDragging: false,
    snappedX: false,
    snappedY: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLElement | null>(null);
  const renderResultRef = useRef<RenderResult | null>(null);
  const outlineTimerRef = useRef<number | null>(null);
  const dragEnterCounterRef = useRef(0);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);
  const extraImageInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);

  const activePointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const gestureHistoryCommittedRef = useRef(false);
  const wheelHistoryTimerRef = useRef<number | null>(null);
  const loadedExtraImageUrlsRef = useRef<Record<string, string>>({});
  const hasMountedAutoSaveRef = useRef(false);
  const isDraggingRef = useRef(false);
  const [dragCommitTick, setDragCommitTick] = useState(0);
  const pointerRafRef = useRef<number | null>(null);
  const pendingPointerMoveRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const pinchRafRef = useRef<number | null>(null);
  const pendingPinchMoveRef = useRef(false);
  const stagePanRafRef = useRef<number | null>(null);
  const pendingStagePanRef = useRef<{ panX: number; panY: number } | null>(null);

  const dragElementRef = useRef<{
    mode:
      | 'none'
      | 'headline'
      | 'subheading'
      | 'author'
      | 'date-badge'
      | 'footer'
      | 'photo'
      | 'photo-scale'
      | 'photo-pinch'
      | 'logo'
      | 'custom-text'
      | 'extra-image'
      | 'decor-shape'
      | 'social-icon';
    moved: boolean;
    startClientX: number;
    startClientY: number;
    initOffsetX: number;
    initOffsetY: number;
    initPanX: number;
    initPanY: number;
    initZoom: number;
    initDist: number;
    initMidX: number;
    initMidY: number;
    centerClientX: number;
    centerClientY: number;
    initLogoX: number;
    initLogoY: number;
    targetId?: string;
    initNormX: number;
    initNormY: number;
  }>({
    mode: 'none',
    moved: false,
    startClientX: 0,
    startClientY: 0,
    initOffsetX: 0,
    initOffsetY: 0,
    initPanX: 0,
    initPanY: 0,
    initZoom: 1,
    initDist: 100,
    initMidX: 0,
    initMidY: 0,
    centerClientX: 0,
    centerClientY: 0,
    initLogoX: 0,
    initLogoY: 0,
    initNormX: 0.5,
    initNormY: 0.5,
  });

  const stagePanRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    initPanX: 0,
    initPanY: 0,
  });

  const activeTemplate = useMemo(
    () => getTemplateById(snapshot.templateId, customTemplates),
    [snapshot.templateId, customTemplates],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastVariant = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const flashOutline = useCallback((layerId: LayerId) => {
    setOutlineLayerId(layerId);
    if (outlineTimerRef.current) window.clearTimeout(outlineTimerRef.current);
    outlineTimerRef.current = window.setTimeout(() => setOutlineLayerId(null), 1100);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => setFontRefreshTick((n) => n + 1));
    }
  }, []);

  useEffect(() => {
    let active = true;
    registerSiteVisit().then((stats) => {
      if (active && stats) setSiteStats(stats);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const startRoute: RouteState = {
      ...routeRef.current,
      __idx: 0,
    };
    navStackRef.current = [startRoute];
    try {
      window.history.replaceState(startRoute, '', buildHashFromRoute(startRoute));
    } catch {
      // ignore history errors
    }

    const applyExternalRoute = (state: RouteState) => {
      const idx = typeof state.__idx === 'number' ? state.__idx : 0;
      historyIdxRef.current = idx;

      const nextView = VALID_VIEWS.includes(state.view) ? state.view : 'home';
      const nextReturn =
        state.returnView && VALID_VIEWS.includes(state.returnView) && state.returnView !== 'editor'
          ? state.returnView
          : 'templates';
      const nextGalleryCat = state.galleryCategory || 'সব';
      const nextHomeCat = state.homeCategory || 'সব';

      const nextRoute: RouteState = {
        view: nextView,
        returnView: nextReturn,
        galleryCategory: nextGalleryCat,
        homeCategory: nextHomeCat,
        __idx: idx,
      };

      const stackIdx = navStackRef.current.findIndex((item) => item.__idx === idx);
      if (stackIdx >= 0) {
        navStackRef.current = navStackRef.current.slice(0, stackIdx + 1);
      } else {
        navStackRef.current = [...navStackRef.current.slice(-40), nextRoute];
      }

      setCurrentView(nextView);
      setEditorReturnView(nextReturn);
      setGalleryCategoryFilter(nextGalleryCat);
      setHomeCategoryFilter(nextHomeCat);

      if (nextView !== 'editor') {
        const savedY = scrollMemoryRef.current[nextView] ?? 0;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: savedY, behavior: 'auto' });
        });
      }
    };

    const onPopState = (event: PopStateEvent) => {
      const state = (event.state as RouteState | null) ?? readInitialRouteFromHash();
      applyExternalRoute(state);
    };

    const onHashChange = () => {
      const hashRoute = readInitialRouteFromHash();
      const cur = routeRef.current;
      if (
        hashRoute.view !== cur.view ||
        hashRoute.galleryCategory !== cur.galleryCategory ||
        hashRoute.homeCategory !== cur.homeCategory
      ) {
        applyExternalRoute({ ...hashRoute, __idx: historyIdxRef.current });
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const navigateTo = useCallback(
    (
      nextView: ViewMode,
      overrides?: Partial<RouteState>,
      historyMode: 'push' | 'replace' = 'push',
    ) => {
      const prev = routeRef.current;
      if (prev.view !== 'editor') {
        scrollMemoryRef.current[prev.view] = window.scrollY;
      }

      const nextReturn =
        overrides?.returnView ??
        (nextView === 'editor' && prev.view !== 'editor' ? prev.view : prev.returnView);
      const nextGalleryCat = overrides?.galleryCategory ?? prev.galleryCategory;
      const nextHomeCat = overrides?.homeCategory ?? prev.homeCategory;

      setCurrentView(nextView);
      setEditorReturnView(nextReturn);
      if (overrides?.galleryCategory !== undefined) {
        setGalleryCategoryFilter(nextGalleryCat);
      }
      if (overrides?.homeCategory !== undefined) {
        setHomeCategoryFilter(nextHomeCat);
      }

      const nextIdx =
        historyMode === 'push' ? historyIdxRef.current + 1 : historyIdxRef.current;
      historyIdxRef.current = nextIdx;

      const nextRoute: RouteState = {
        view: nextView,
        returnView: nextReturn,
        galleryCategory: nextGalleryCat,
        homeCategory: nextHomeCat,
        __idx: nextIdx,
      };

      if (historyMode === 'replace') {
        const copy = [...navStackRef.current];
        if (copy.length > 0) copy[copy.length - 1] = nextRoute;
        else copy.push(nextRoute);
        navStackRef.current = copy;
      } else {
        const last = navStackRef.current[navStackRef.current.length - 1];
        const isDuplicate =
          last &&
          last.view === nextRoute.view &&
          last.galleryCategory === nextRoute.galleryCategory &&
          last.homeCategory === nextRoute.homeCategory;
        if (!isDuplicate) {
          navStackRef.current = [...navStackRef.current.slice(-49), nextRoute];
        }
      }

      try {
        if (historyMode === 'replace') {
          window.history.replaceState(nextRoute, '', buildHashFromRoute(nextRoute));
        } else {
          window.history.pushState(nextRoute, '', buildHashFromRoute(nextRoute));
        }
      } catch {
        // ignore history errors
      }

      if (nextView !== prev.view) {
        const restoreY = nextView === 'editor' ? 0 : (scrollMemoryRef.current[nextView] ?? 0);
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: restoreY, behavior: 'auto' });
        });
      }
    },
    [],
  );

  const handleChangeGalleryCategory = useCallback((cat: string) => {
    const prev = routeRef.current;
    setGalleryCategoryFilter(cat);
    setGalleryVisibleCount(24);
    if (cat === prev.galleryCategory) return;

    const nextIdx = historyIdxRef.current + 1;
    historyIdxRef.current = nextIdx;
    const nextRoute: RouteState = {
      ...prev,
      galleryCategory: cat,
      __idx: nextIdx,
    };
    navStackRef.current = [...navStackRef.current.slice(-49), nextRoute];
    try {
      window.history.pushState(nextRoute, '', buildHashFromRoute(nextRoute));
    } catch {
      // ignore
    }
  }, []);

  const handleChangeHomeCategory = useCallback((cat: string) => {
    const prev = routeRef.current;
    setHomeCategoryFilter(cat);
    if (cat === prev.homeCategory) return;

    const nextIdx = historyIdxRef.current + 1;
    historyIdxRef.current = nextIdx;
    const nextRoute: RouteState = {
      ...prev,
      homeCategory: cat,
      __idx: nextIdx,
    };
    navStackRef.current = [...navStackRef.current.slice(-49), nextRoute];
    try {
      window.history.pushState(nextRoute, '', buildHashFromRoute(nextRoute));
    } catch {
      // ignore
    }
  }, []);

  const handleGoBack = useCallback(() => {
    const cur = routeRef.current;
    if (cur.view !== 'editor') {
      scrollMemoryRef.current[cur.view] = window.scrollY;
    }

    if (navStackRef.current.length > 1) {
      const nextStack = navStackRef.current.slice(0, -1);
      const prevRoute = nextStack[nextStack.length - 1];
      navStackRef.current = nextStack;
      if (typeof prevRoute.__idx === 'number') {
        historyIdxRef.current = prevRoute.__idx;
      }

      const nextView = VALID_VIEWS.includes(prevRoute.view) ? prevRoute.view : 'home';
      const nextReturn =
        prevRoute.returnView && VALID_VIEWS.includes(prevRoute.returnView) && prevRoute.returnView !== 'editor'
          ? prevRoute.returnView
          : 'templates';
      const nextGalleryCat = prevRoute.galleryCategory || 'সব';
      const nextHomeCat = prevRoute.homeCategory || 'সব';

      setCurrentView(nextView);
      setEditorReturnView(nextReturn);
      setGalleryCategoryFilter(nextGalleryCat);
      setHomeCategoryFilter(nextHomeCat);

      try {
        window.history.replaceState(prevRoute, '', buildHashFromRoute(prevRoute));
      } catch {
        // ignore
      }

      const restoreY = nextView === 'editor' ? 0 : (scrollMemoryRef.current[nextView] ?? 0);
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: restoreY, behavior: 'auto' });
      });
      return;
    }

    if (cur.view === 'editor') {
      const target = editorReturnView === 'editor' ? 'templates' : editorReturnView;
      navigateTo(target, undefined, 'replace');
      return;
    }

    if (cur.view !== 'home') {
      navigateTo('home', undefined, 'replace');
    }
  }, [editorReturnView, navigateTo]);

  const handleExitEditor = handleGoBack;

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setDefaultPhotoImg(img);
    };
    img.src = DEFAULT_PHOTO_SRC;
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!snapshot.photoSrc || snapshot.photoDeleted) {
      setActivePhotoImg((prev) => (prev === null ? prev : null));
      return;
    }
    if (snapshot.photoSrc === DEFAULT_PHOTO_SRC && defaultPhotoImg) {
      setActivePhotoImg((prev) => (prev === defaultPhotoImg ? prev : defaultPhotoImg));
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setActivePhotoImg(img);
    };
    img.onerror = () => {
      if (!cancelled) {
        setActivePhotoImg((prev) => (prev === defaultPhotoImg ? prev : defaultPhotoImg));
      }
    };
    img.src = snapshot.photoSrc;
    return () => {
      cancelled = true;
    };
  }, [snapshot.photoSrc, snapshot.photoDeleted, defaultPhotoImg]);

  useEffect(() => {
    if (!snapshot.logoSettings.dataUrl) {
      setLogoImg((prev) => (prev === null ? prev : null));
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setLogoImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setLogoImg((prev) => (prev === null ? prev : null));
    };
    img.src = snapshot.logoSettings.dataUrl;
    return () => {
      cancelled = true;
    };
  }, [snapshot.logoSettings.dataUrl]);

  useEffect(() => {
    if (!snapshot.backgroundImageSrc) {
      setBackgroundImg((prev) => (prev === null ? prev : null));
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setBackgroundImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setBackgroundImg((prev) => (prev === null ? prev : null));
    };
    img.src = snapshot.backgroundImageSrc;
    return () => {
      cancelled = true;
    };
  }, [snapshot.backgroundImageSrc]);

  useEffect(() => {
    let cancelled = false;
    const validIds = new Set(snapshot.extraImages.map((img) => img.id));

    for (const id of Object.keys(loadedExtraImageUrlsRef.current)) {
      if (!validIds.has(id)) {
        delete loadedExtraImageUrlsRef.current[id];
      }
    }

    setExtraImageEls((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        if (!validIds.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    for (const item of snapshot.extraImages) {
      if (loadedExtraImageUrlsRef.current[item.id] === item.dataUrl) continue;
      loadedExtraImageUrlsRef.current[item.id] = item.dataUrl;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!cancelled && loadedExtraImageUrlsRef.current[item.id] === item.dataUrl) {
          setExtraImageEls((prev) => ({ ...prev, [item.id]: img }));
        }
      };
      img.onerror = () => {
        if (loadedExtraImageUrlsRef.current[item.id] === item.dataUrl) {
          delete loadedExtraImageUrlsRef.current[item.id];
        }
      };
      img.src = item.dataUrl;
    }

    return () => {
      cancelled = true;
    };
  }, [snapshot.extraImages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
      localStorage.setItem(STORAGE_ACTIVE_KEY, activeProjectId);
    } catch {
      // ignore storage quota errors
    }
  }, [projects, activeProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch {
      // ignore
    }
  }, [customTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVORITES_TPL_KEY, JSON.stringify(favoriteTemplateIds));
    } catch {
      // ignore
    }
  }, [favoriteTemplateIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOWNLOAD_HISTORY_KEY, JSON.stringify(downloadHistory));
    } catch {
      // ignore
    }
  }, [downloadHistory]);

  useEffect(() => {
    if (!hasMountedAutoSaveRef.current) {
      hasMountedAutoSaveRef.current = true;
      return;
    }
    if (isDraggingRef.current) return;
    setSaveStatus((prev) => (prev === 'saving' ? prev : 'saving'));
    const timer = window.setTimeout(() => {
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === activeProjectId);
        if (idx === -1) return prev;
        const current = prev[idx];
        if (
          current.snapshot === snapshot &&
          current.name === snapshot.projectName &&
          current.templateId === snapshot.templateId
        ) {
          return prev;
        }
        const updated: SavedProject = {
          ...current,
          name: snapshot.projectName,
          templateId: snapshot.templateId,
          updatedAt: Date.now(),
          snapshot,
        };
        const next = [...prev];
        next[idx] = updated;
        return next;
      });
      setSaveStatus((prev) => (prev === 'saved' ? prev : 'saved'));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [snapshot, activeProjectId, dragCommitTick]);

  const allFonts = useMemo(() => [...BUILTIN_FONTS, ...customFonts], [customFonts]);
  const activeFont = useMemo(
    () => allFonts.find((f) => f.id === snapshot.fontId) ?? BUILTIN_FONTS[0],
    [allFonts, snapshot.fontId],
  );
  const resolvedLayerOrder = useMemo(
    () =>
      resolveLayerOrder(
        snapshot.layerOrder,
        snapshot.customTexts,
        snapshot.extraImages,
        snapshot.decorShapes,
        snapshot.socialIcons ?? [],
      ),
    [
      snapshot.layerOrder,
      snapshot.customTexts,
      snapshot.extraImages,
      snapshot.decorShapes,
      snapshot.socialIcons,
    ],
  );

  const commitHistory = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-39), snapshot]);
    setRedoStack([]);
  }, [snapshot]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((r) => [snapshot, ...r.slice(0, 39)]);
    setSnapshot(previous);
  }, [undoStack, snapshot]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setRedoStack((prev) => prev.slice(1));
    setUndoStack((u) => [...u.slice(-39), snapshot]);
    setSnapshot(next);
  }, [redoStack, snapshot]);

  const handleManualSave = useCallback(() => {
    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === activeProjectId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = {
        ...prev[idx],
        name: snapshot.projectName,
        templateId: snapshot.templateId,
        updatedAt: Date.now(),
        snapshot,
      };
      try {
        localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setSaveStatus('saved');
    showToast('সংরক্ষণ করা হয়েছে ✓');
  }, [snapshot, activeProjectId, showToast]);

  const handleOpenProject = useCallback(
    (id: string) => {
      const found = projects.find((p) => p.id === id);
      if (!found) return;
      setActiveProjectId(found.id);
      setSnapshot(deepCloneSnapshot(normalizeSnapshot(found.snapshot, customTemplates)));
      setUndoStack([]);
      setRedoStack([]);
      setSelectedLayerId('headline');
      setActiveCustomTextId(null);
      setActiveExtraImageId(null);
      setActiveDecorShapeId(null);
      setActiveSocialIconId(null);
      setStageZoomMode('fit');
      setStageZoomPercent(100);
      setStagePanX(0);
      setStagePanY(0);
      const returnTarget = routeRef.current.view !== 'editor' ? routeRef.current.view : editorReturnView;
      navigateTo('editor', { returnView: returnTarget });
    },
    [projects, customTemplates, editorReturnView, navigateTo],
  );

  const handleUseTemplate = useCallback(
    (tpl: CardTemplate) => {
      // Each new template/project starts completely isolated with its own default photo and settings
      // so changing the picture in one card never modifies default photos in other templates or projects.
      const newSnap = createSnapshotFromTemplate(tpl);
      const returnTarget = routeRef.current.view !== 'editor' ? routeRef.current.view : editorReturnView;

      if (projects.length >= 50) {
        setSnapshot(newSnap);
        setUndoStack([]);
        setRedoStack([]);
        navigateTo('editor', { returnView: returnTarget });
        showToast('৫০টি প্রজেক্ট পূর্ণ — বর্তমান এডিটরে টেমপ্লেট খোলা হয়েছে', 'info');
        return;
      }

      const newId = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = Date.now();
      const newProj: SavedProject = {
        id: newId,
        name: tpl.name,
        templateId: tpl.id,
        createdAt: now,
        updatedAt: now,
        snapshot: deepCloneSnapshot(newSnap),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newId);
      setSnapshot(newSnap);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedLayerId('headline');
      setActiveCustomTextId(null);
      setActiveExtraImageId(null);
      setActiveDecorShapeId(null);
      setActiveSocialIconId(null);
      setStageZoomMode('fit');
      setStageZoomPercent(100);
      setStagePanX(0);
      setStagePanY(0);
      navigateTo('editor', { returnView: returnTarget });
    },
    [projects.length, editorReturnView, navigateTo, showToast],
  );

  const handleSwitchTemplateInEditor = useCallback(
    (tpl: CardTemplate) => {
      if (tpl.id === snapshot.templateId) return;
      commitHistory();
      const prevTpl = getTemplateById(snapshot.templateId, customTemplates);
      const nextQuote = buildQuoteSettings(tpl);
      const freshTplSnap = createSnapshotFromTemplate(tpl);
      const keepHeadline =
        snapshot.headline.trim() !== prevTpl.defaultHeadline.trim() && snapshot.headline.trim().length > 0;
      const nextHeadline = keepHeadline ? snapshot.headline : tpl.defaultHeadline;

      const keepKicker =
        snapshot.kickerText.trim() !== prevTpl.kickerText.trim() && snapshot.kickerText.trim().length > 0;
      const nextKicker = keepKicker ? snapshot.kickerText : tpl.kickerText;
      const keepFooterCta =
        snapshot.footerCtaText.trim() !== prevTpl.footerCtaText.trim() && snapshot.footerCtaText.trim().length > 0;
      const nextFooterCta = keepFooterCta ? snapshot.footerCtaText : tpl.footerCtaText;

      const keepWebsiteUrl =
        snapshot.websiteUrl.trim() !== prevTpl.websiteUrl.trim() &&
        snapshot.websiteUrl.trim().length > 0 &&
        snapshot.websiteUrl.trim() !== '@nishatstudio';
      const nextWebsiteUrl = keepWebsiteUrl ? snapshot.websiteUrl : tpl.websiteUrl;

      const prevQuote = buildQuoteSettings(prevTpl);
      const prevAuthor = prevQuote.authorName.trim();
      const curAuthor = snapshot.quoteSettings.authorName.trim();
      const keepAuthorName = curAuthor.length > 0 && curAuthor !== prevAuthor;
      const nextAuthorName = keepAuthorName ? snapshot.quoteSettings.authorName : nextQuote.authorName;

      const prevTitle = prevQuote.authorTitle.trim();
      const curTitle = snapshot.quoteSettings.authorTitle.trim();
      const keepAuthorTitle = curTitle.length > 0 && curTitle !== prevTitle;
      const nextAuthorTitle = keepAuthorTitle ? snapshot.quoteSettings.authorTitle : nextQuote.authorTitle;

      setSnapshot((prev) => {
        const nextTransforms = {
          ...(prev.templatePhotoTransforms || {}),
          [prev.templateId]: {
            photoZoom: prev.photoZoom,
            photoPanX: prev.photoPanX,
            photoPanY: prev.photoPanY,
            photoRotation: prev.photoRotation,
            photoCrop: prev.photoCrop,
          },
        };
        const restoredTransform = nextTransforms[tpl.id] ?? {
          photoZoom: 1,
          photoPanX: 0,
          photoPanY: 0,
          photoRotation: 0,
          photoCrop: null,
        };

        return {
          ...prev,
          templateId: tpl.id,
          projectName: prev.projectName === prevTpl.name ? tpl.name : prev.projectName,
          headline: nextHeadline,
          highlights: !keepHeadline ? freshTplSnap.highlights : prev.highlights,
          lineMode: 'auto',
          fontId: tpl.defaultFontId || prev.fontId,
          fontSizePercent: 100,
          lineGapPercent: 92,
          textOffsetX: 0,
          textOffsetY: 0,
          authorOffsetX: 0,
          authorOffsetY: 0,
          dateOffsetX: 0,
          dateOffsetY: 0,
          footerOffsetX: 0,
          footerOffsetY: 0,
          textColor: tpl.defaultTextColor,
          highlightColor: tpl.defaultHighlightColor,
          headlineAlign: tpl.headlineAlign,
          kickerText: nextKicker,
          footerCtaText: nextFooterCta,
          websiteUrl: nextWebsiteUrl,
          palette: { ...tpl.palette },
          backgroundColorOverride: '',
          backgroundGradient: freshTplSnap.backgroundGradient
            ? {
                ...freshTplSnap.backgroundGradient,
                colors: [...freshTplSnap.backgroundGradient.colors],
              }
            : {
                ...DEFAULT_BACKGROUND_GRADIENT,
                enabled: false,
                colors: [tpl.palette.bgPrimary, tpl.palette.bgSecondary],
              },
          quoteSettings: {
            ...nextQuote,
            badgeText: nextKicker,
            authorName: nextAuthorName,
            authorTitle: nextAuthorTitle,
            photoStyle: prev.quoteSettings.photoStyle,
            photoRimColor: prev.quoteSettings.photoRimColor,
          },
          subheading: { ...prev.subheading, offsetX: 0, offsetY: 0, color: tpl.defaultTextColor },
          logoSettings: {
            ...prev.logoSettings,
            x: 0,
            y: 0,
          },
          // Keep user's uploaded photo file, or swap to the new template's category default photo:
          photoSrc: isBuiltinDefaultPhotoSrc(prev.photoSrc)
            ? tpl.defaultPhotoSrc || getDefaultPhotoForCategory(tpl.category)
            : prev.photoSrc,
          photoOriginalSrc: prev.photoOriginalSrc,
          photoDeleted: prev.photoDeleted,
          photoZoom: restoredTransform.photoZoom,
          photoPanX: restoredTransform.photoPanX,
          photoPanY: restoredTransform.photoPanY,
          photoRotation: restoredTransform.photoRotation,
          photoCrop: restoredTransform.photoCrop,
          templatePhotoTransforms: nextTransforms,
        };
      });
      showToast(`“${tpl.name}” টেমপ্লেট চালু হয়েছে ✓`);
    },
    [snapshot.templateId, snapshot.headline, commitHistory, showToast],
  );

  const handleRenameProject = useCallback(
    (id: string, name: string) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, name, updatedAt: Date.now(), snapshot: { ...p.snapshot, projectName: name } } : p,
        ),
      );
      if (id === activeProjectId) {
        setSnapshot((prev) => ({ ...prev, projectName: name }));
      }
    },
    [activeProjectId],
  );

  const handleDuplicateProject = useCallback(
    (id: string) => {
      if (projects.length >= 50) return;
      const source = projects.find((p) => p.id === id);
      if (!source) return;
      const now = Date.now();
      const copyName = `${source.name} (কপি)`;
      const clonedSnap = deepCloneSnapshot(source.snapshot);
      clonedSnap.projectName = copyName;
      const copy: SavedProject = {
        ...source,
        id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: copyName,
        createdAt: now,
        updatedAt: now,
        snapshot: clonedSnap,
      };
      setProjects((prev) => [copy, ...prev]);
      showToast('প্রজেক্ট ডুপ্লিকেট করা হয়েছে ✓');
    },
    [projects, showToast],
  );

  const handleToggleFavoriteProject = useCallback((id: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isFavorite: !p.isFavorite } : p)),
    );
  }, []);

  const handleToggleFavoriteTemplate = useCallback(
    (templateId: string) => {
      setFavoriteTemplateIds((prev) => {
        const exists = prev.includes(templateId);
        showToast(
          exists ? 'ফেভারিট তালিকা থেকে সরানো হয়েছে' : 'টেমপ্লেট ফেভারিটে সংরক্ষিত হয়েছে ✓',
          exists ? 'info' : 'success',
        );
        return exists ? prev.filter((id) => id !== templateId) : [templateId, ...prev];
      });
    },
    [showToast],
  );

  const handleSaveCustomTemplate = useCallback(
    (tpl: CardTemplate) => {
      setCustomTemplates((prev) => [tpl, ...prev]);
      showToast(`“${tpl.name}” কাস্টম টেমপ্লেট হিসেবে সংরক্ষিত হয়েছে ✓`);
      handleUseTemplate(tpl);
    },
    [handleUseTemplate, showToast],
  );

  const handleDeleteCustomTemplate = useCallback(
    (templateId: string) => {
      setCustomTemplates((prev) => prev.filter((t) => t.id !== templateId));
      setFavoriteTemplateIds((prev) => prev.filter((id) => id !== templateId));
      showToast('কাস্টম টেমপ্লেট মুছে ফেলা হয়েছে', 'info');
    },
    [showToast],
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      const remaining = projects.filter((p) => p.id !== id);
      if (id === activeProjectId) {
        if (remaining.length > 0) {
          setProjects(remaining);
          setActiveProjectId(remaining[0].id);
          setSnapshot(deepCloneSnapshot(normalizeSnapshot(remaining[0].snapshot, customTemplates)));
        } else {
          const fallback = createDefaultProjects()[0];
          setProjects([fallback]);
          setActiveProjectId(fallback.id);
          setSnapshot(deepCloneSnapshot(fallback.snapshot));
        }
      } else {
        setProjects(remaining);
      }
      showToast('প্রজেক্ট মুছে ফেলা হয়েছে', 'info');
    },
    [projects, activeProjectId, customTemplates, showToast],
  );

  // Render live canvas preview
  useEffect(() => {
    if (currentView !== 'editor') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderResultRef.current = renderCardToContext({
      ctx,
      template: activeTemplate,
      palette: snapshot.palette,
      websiteUrl: snapshot.websiteUrl,
      dateText: snapshot.dateText,
      kickerText: snapshot.kickerText,
      footerCtaText: snapshot.footerCtaText,
      photoImg: activePhotoImg,
      logoImg,
      backgroundImg,
      backgroundColorOverride: snapshot.backgroundColorOverride,
      backgroundGradient: snapshot.backgroundGradient,
      headline: snapshot.headline,
      highlights: snapshot.highlights,
      lineMode: snapshot.lineMode,
      fontSizePercent: snapshot.fontSizePercent,
      lineGapPercent: snapshot.lineGapPercent,
      font: activeFont,
      allFonts,
      textOffsetX: snapshot.textOffsetX,
      textOffsetY: snapshot.textOffsetY,
      authorOffsetX: snapshot.authorOffsetX ?? 0,
      authorOffsetY: snapshot.authorOffsetY ?? 0,
      dateOffsetX: snapshot.dateOffsetX ?? 0,
      dateOffsetY: snapshot.dateOffsetY ?? 0,
      footerOffsetX: snapshot.footerOffsetX ?? 0,
      footerOffsetY: snapshot.footerOffsetY ?? 0,
      textShadow: snapshot.textShadow,
      textColor: snapshot.textColor,
      highlightColor: snapshot.highlightColor,
      headlineAlign: snapshot.headlineAlign,
      headlineBold: snapshot.headlineBold,
      headlineItalic: snapshot.headlineItalic,
      headlineStrokeWidth: snapshot.headlineStrokeWidth,
      headlineStrokeColor: snapshot.headlineStrokeColor,
      photoZoom: snapshot.photoZoom,
      photoPanX: snapshot.photoPanX,
      photoPanY: snapshot.photoPanY,
      photoRotation: snapshot.photoRotation,
      photoCrop: snapshot.photoCrop,
      photoBrightness: snapshot.photoBrightness,
      photoContrast: snapshot.photoContrast,
      photoSaturation: snapshot.photoSaturation,
      photoBorderWidth: snapshot.photoBorderWidth,
      photoBorderColor: snapshot.photoBorderColor,
      photoCornerRadius: snapshot.photoCornerRadius,
      photoDeleted: snapshot.photoDeleted,
      quoteSettings: snapshot.quoteSettings,
      subheading: snapshot.subheading,
      logoSettings: snapshot.logoSettings,
      watermark: snapshot.watermark,
      customTexts: snapshot.customTexts,
      activeCustomTextId,
      extraImages: snapshot.extraImages,
      extraImageEls,
      activeExtraImageId,
      decorShapes: snapshot.decorShapes,
      activeDecorShapeId,
      socialIcons: snapshot.socialIcons ?? [],
      activeSocialIconId,
      layerOrder: resolvedLayerOrder,
      layerVisibility: snapshot.layerVisibility,
      layerOpacity: snapshot.layerOpacity,
      isExport: false,
      snapState,
      outlineLayerId,
      selectedLayerId,
    });
  }, [
    currentView,
    activeTemplate,
    snapshot,
    activePhotoImg,
    logoImg,
    backgroundImg,
    extraImageEls,
    activeFont,
    allFonts,
    resolvedLayerOrder,
    activeCustomTextId,
    activeExtraImageId,
    activeDecorShapeId,
    activeSocialIconId,
    snapState,
    outlineLayerId,
    selectedLayerId,
    fontRefreshTick,
  ]);

  const buildExportCanvas = useCallback(
    async (targetFormat: ExportFormat = exportFormat): Promise<HTMLCanvasElement | null> => {
      if (typeof document !== 'undefined' && document.fonts) {
        try {
          await document.fonts.ready;
        } catch {
          // ignore font wait errors
        }
      }

      await Promise.all([
        waitForImageReady(activePhotoImg),
        waitForImageReady(logoImg),
        waitForImageReady(backgroundImg),
        ...Object.values(extraImageEls).map((el) => waitForImageReady(el)),
      ]);

      const dims = getExportDimensions(
        activeTemplate.canvasWidth,
        activeTemplate.canvasHeight,
        exportResolution,
      );

      const canvas = document.createElement('canvas');
      canvas.width = dims.width;
      canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.save();
      ctx.scale(dims.width / activeTemplate.canvasWidth, dims.height / activeTemplate.canvasHeight);

      renderCardToContext({
        ctx,
        template: activeTemplate,
        palette: snapshot.palette,
        websiteUrl: snapshot.websiteUrl,
        dateText: snapshot.dateText,
        kickerText: snapshot.kickerText,
        footerCtaText: snapshot.footerCtaText,
        photoImg: activePhotoImg,
        logoImg,
        backgroundImg,
        backgroundColorOverride: snapshot.backgroundColorOverride,
        backgroundGradient: snapshot.backgroundGradient,
        headline: snapshot.headline,
        highlights: snapshot.highlights,
        lineMode: snapshot.lineMode,
        fontSizePercent: snapshot.fontSizePercent,
        lineGapPercent: snapshot.lineGapPercent,
        font: activeFont,
        allFonts,
        textOffsetX: snapshot.textOffsetX,
        textOffsetY: snapshot.textOffsetY,
        authorOffsetX: snapshot.authorOffsetX ?? 0,
        authorOffsetY: snapshot.authorOffsetY ?? 0,
        dateOffsetX: snapshot.dateOffsetX ?? 0,
        dateOffsetY: snapshot.dateOffsetY ?? 0,
        footerOffsetX: snapshot.footerOffsetX ?? 0,
        footerOffsetY: snapshot.footerOffsetY ?? 0,
        textShadow: snapshot.textShadow,
        textColor: snapshot.textColor,
        highlightColor: snapshot.highlightColor,
        headlineAlign: snapshot.headlineAlign,
        headlineBold: snapshot.headlineBold,
        headlineItalic: snapshot.headlineItalic,
        headlineStrokeWidth: snapshot.headlineStrokeWidth,
        headlineStrokeColor: snapshot.headlineStrokeColor,
        photoZoom: snapshot.photoZoom,
        photoPanX: snapshot.photoPanX,
        photoPanY: snapshot.photoPanY,
        photoRotation: snapshot.photoRotation,
        photoCrop: snapshot.photoCrop,
        photoBrightness: snapshot.photoBrightness,
        photoContrast: snapshot.photoContrast,
        photoSaturation: snapshot.photoSaturation,
        photoBorderWidth: snapshot.photoBorderWidth,
        photoBorderColor: snapshot.photoBorderColor,
        photoCornerRadius: snapshot.photoCornerRadius,
        photoDeleted: snapshot.photoDeleted,
        quoteSettings: snapshot.quoteSettings,
        subheading: snapshot.subheading,
        logoSettings: snapshot.logoSettings,
        watermark: snapshot.watermark,
        customTexts: snapshot.customTexts,
        activeCustomTextId: null,
        extraImages: snapshot.extraImages,
        extraImageEls,
        activeExtraImageId: null,
        decorShapes: snapshot.decorShapes,
        activeDecorShapeId: null,
        socialIcons: snapshot.socialIcons ?? [],
        activeSocialIconId: null,
        layerOrder: resolvedLayerOrder,
        layerVisibility: snapshot.layerVisibility,
        layerOpacity: snapshot.layerOpacity,
        isExport: true,
      });

      if (targetFormat === 'jpeg') {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, activeTemplate.canvasWidth, activeTemplate.canvasHeight);
      }

      ctx.restore();
      return canvas;
    },
    [
      activeTemplate,
      snapshot,
      activePhotoImg,
      logoImg,
      backgroundImg,
      extraImageEls,
      activeFont,
      allFonts,
      resolvedLayerOrder,
      exportResolution,
      exportFormat,
    ],
  );

  const handleDownload = useCallback(async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadProgress(15);
    setDownloadStage('ফন্ট ও ছবি প্রস্তুত হচ্ছে...');
    try {
      await new Promise((r) => window.setTimeout(r, 70));
      setDownloadProgress(45);
      setDownloadStage(`${exportResolution.toUpperCase()} ক্যানভাস রেন্ডারিং...`);

      const canvas = await buildExportCanvas(exportFormat);
      if (!canvas) {
        showToast('ডাউনলোড প্রস্তুত করা যায়নি', 'error');
        return;
      }

      setDownloadProgress(78);
      setDownloadStage('হাই-কোয়ালিটি ফাইল তৈরি হচ্ছে...');

      const mimeType = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const ext = exportFormat === 'jpeg' ? 'jpg' : 'png';
      const quality = Math.max(0.6, Math.min(1, exportQuality / 100));
      const safeName =
        snapshot.projectName
          .trim()
          .replace(/[\\/:*?"<>|]+/g, '-')
          .replace(/\s+/g, '-') || 'nishat-studio-card';
      const filename = `${safeName}-${exportResolution}-${Date.now()}.${ext}`;
      const blob = await exportCanvasToBlob(canvas, mimeType, quality);

      setDownloadProgress(96);
      setDownloadStage('ফাইল সেভ হচ্ছে...');
      triggerAndroidSafeDownload(blob, filename);

      // Save thumbnail + history record
      let thumb = '';
      try {
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 160;
        thumbCanvas.height = Math.max(90, Math.round(160 * (canvas.height / Math.max(1, canvas.width))));
        const tCtx = thumbCanvas.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
          thumb = thumbCanvas.toDataURL('image/jpeg', 0.55);
        }
      } catch {
        thumb = '';
      }

      const historyEntry: DownloadHistoryItem = {
        id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        projectId: activeProjectId,
        projectName: snapshot.projectName,
        templateId: activeTemplate.id,
        templateName: activeTemplate.name,
        format: exportFormat,
        resolution: exportResolution,
        timestamp: Date.now(),
        thumbnailDataUrl: thumb || undefined,
      };
      setDownloadHistory((prev) => [historyEntry, ...prev].slice(0, 30));

      // Record download immediately in local cache & sync to server
      setSiteStats((prev) => ({
        ...prev,
        totalDownloads: prev.totalDownloads + 1,
        downloadsByTemplate: {
          ...prev.downloadsByTemplate,
          [activeTemplate.id]: (prev.downloadsByTemplate[activeTemplate.id] ?? 0) + 1,
        },
      }));
      void trackTemplateDownload(activeTemplate.id).then((stats) => {
        setSiteStats(stats);
      });

      setDownloadProgress(100);
      setDownloadDone(true);
      showToast(`${exportResolution.toUpperCase()} ${ext.toUpperCase()} ডাউনলোড হয়েছে ✓`);
      window.setTimeout(() => setDownloadDone(false), 2200);
    } catch {
      showToast('ডাউনলোড ব্যর্থ হয়েছে, আবার চেষ্টা করুন', 'error');
    } finally {
      setIsDownloading(false);
      window.setTimeout(() => {
        setDownloadProgress(0);
        setDownloadStage('');
      }, 300);
    }
  }, [
    isDownloading,
    buildExportCanvas,
    exportFormat,
    exportResolution,
    exportQuality,
    snapshot.projectName,
    activeProjectId,
    activeTemplate.id,
    activeTemplate.name,
    showToast,
  ]);

  const handleCopyImage = useCallback(async () => {
    const canvas = await buildExportCanvas('png');
    if (!canvas) return;
    try {
      const blob = await exportCanvasToBlob(canvas, 'image/png', 1);
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        showToast('ব্রাউজার ক্লিপবোর্ড কপি সমর্থন করে না', 'error');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyDone(true);
      showToast('ছবি ক্লিপবোর্ডে কপি হয়েছে ✓');
      window.setTimeout(() => setCopyDone(false), 2200);
    } catch {
      showToast('কপি করা যায়নি, ডাউনলোড বাটন ব্যবহার করুন', 'error');
    }
  }, [buildExportCanvas, showToast]);

  const addExtraImageFile = useCallback(
    async (file: File, coords?: { x: number; y: number }) => {
      const res = await validateAndReadImageFile(file);
      if (!res.ok || !res.dataUrl) {
        showToast(res.error || 'ছবিটি লোড করা যায়নি', 'error');
        return;
      }
      const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: ExtraImageItem = {
        id,
        name: file.name || 'পেস্ট করা ছবি',
        dataUrl: res.dataUrl,
        x: coords ? Math.max(0.08, Math.min(0.92, coords.x)) : 0.5,
        y: coords ? Math.max(0.08, Math.min(0.92, coords.y)) : 0.5,
        widthPercent: 34,
        opacity: 100,
        borderRadius: 16,
        borderWidth: 0,
        borderColor: '#ffffff',
      };
      commitHistory();
      setSnapshot((prev) => ({
        ...prev,
        extraImages: [...prev.extraImages, item],
        layerOrder: [
          ...resolveLayerOrder(
            prev.layerOrder,
            prev.customTexts,
            prev.extraImages,
            prev.decorShapes,
            prev.socialIcons ?? [],
          ),
          `image:${id}`,
        ],
      }));
      setSelectedLayerId(`image:${id}`);
      setActiveExtraImageId(id);
      flashOutline(`image:${id}`);
      showToast('অতিরিক্ত ছবি যোগ হয়েছে ✓');
    },
    [commitHistory, flashOutline, showToast],
  );

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) {
        showToast('ছবি পেস্ট করতে Ctrl+V চাপুন');
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], 'pasted-image.png', { type: imgType });
          addExtraImageFile(file);
          return;
        }
      }
      showToast('ক্লিপবোর্ডে কোনো ছবি পাওয়া যায়নি');
    } catch {
      showToast('ছবি পেস্ট করতে ক্যানভাসে ক্লিক করে Ctrl+V চাপুন');
    }
  }, [addExtraImageFile, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    if (currentView !== 'editor') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      } else if (!isInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        !isInput &&
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        handleRedo();
      } else if (!isInput && e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if (!isInput && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (snapshot.layerLocks[selectedLayerId]) return;
        e.preventDefault();
        const step = e.shiftKey ? 0.02 : 0.005;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        setSnapshot((prev) => {
          if (selectedLayerId === 'headline') {
            return {
              ...prev,
              textOffsetX: Math.max(-0.85, Math.min(0.85, prev.textOffsetX + dx)),
              textOffsetY: Math.max(-0.85, Math.min(0.85, prev.textOffsetY + dy)),
            };
          }
          if (selectedLayerId === 'subheading') {
            return {
              ...prev,
              subheading: {
                ...prev.subheading,
                offsetX: Math.max(-0.85, Math.min(0.85, prev.subheading.offsetX + dx)),
                offsetY: Math.max(-0.85, Math.min(0.85, prev.subheading.offsetY + dy)),
              },
            };
          }
          if (selectedLayerId === 'author') {
            return {
              ...prev,
              authorOffsetX: Math.max(-0.85, Math.min(0.85, (prev.authorOffsetX ?? 0) + dx)),
              authorOffsetY: Math.max(-0.85, Math.min(0.85, (prev.authorOffsetY ?? 0) + dy)),
            };
          }
          if (selectedLayerId === 'date-badge') {
            return {
              ...prev,
              dateOffsetX: Math.max(-0.85, Math.min(0.85, (prev.dateOffsetX ?? 0) + dx)),
              dateOffsetY: Math.max(-0.85, Math.min(0.85, (prev.dateOffsetY ?? 0) + dy)),
            };
          }
          if (selectedLayerId === 'footer') {
            return {
              ...prev,
              footerOffsetX: Math.max(-0.85, Math.min(0.85, (prev.footerOffsetX ?? 0) + dx)),
              footerOffsetY: Math.max(-0.85, Math.min(0.85, (prev.footerOffsetY ?? 0) + dy)),
            };
          }
          if (selectedLayerId === 'photo') {
            return {
              ...prev,
              photoPanX: Math.max(-220, Math.min(220, Math.round(prev.photoPanX + dx * 200))),
              photoPanY: Math.max(-220, Math.min(220, Math.round(prev.photoPanY + dy * 200))),
            };
          }
          if (selectedLayerId === 'logo') {
            return {
              ...prev,
              logoSettings: {
                ...prev.logoSettings,
                x: Math.max(-200, Math.min(200, Math.round(prev.logoSettings.x + dx * 400))),
                y: Math.max(-200, Math.min(200, Math.round(prev.logoSettings.y + dy * 400))),
              },
            };
          }
          if (selectedLayerId.startsWith('text:')) {
            const id = selectedLayerId.slice(5);
            return {
              ...prev,
              customTexts: prev.customTexts.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      x: Math.max(0.03, Math.min(0.97, item.x + dx)),
                      y: Math.max(0.03, Math.min(0.97, item.y + dy)),
                    }
                  : item,
              ),
            };
          }
          if (selectedLayerId.startsWith('image:')) {
            const id = selectedLayerId.slice(6);
            return {
              ...prev,
              extraImages: prev.extraImages.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      x: Math.max(0.02, Math.min(0.98, item.x + dx)),
                      y: Math.max(0.02, Math.min(0.98, item.y + dy)),
                    }
                  : item,
              ),
            };
          }
          if (selectedLayerId.startsWith('shape:')) {
            const id = selectedLayerId.slice(6);
            return {
              ...prev,
              decorShapes: prev.decorShapes.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      x: Math.max(0.03, Math.min(0.97, item.x + dx)),
                      y: Math.max(0.03, Math.min(0.97, item.y + dy)),
                    }
                  : item,
              ),
            };
          }
          if (selectedLayerId.startsWith('social:')) {
            const id = selectedLayerId.slice(7);
            return {
              ...prev,
              socialIcons: (prev.socialIcons ?? []).map((item) =>
                item.id === id
                  ? {
                      ...item,
                      x: Math.max(0.03, Math.min(0.97, item.x + dx)),
                      y: Math.max(0.03, Math.min(0.97, item.y + dy)),
                    }
                  : item,
              ),
            };
          }
          return prev;
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            addExtraImageFile(file);
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('paste', onPaste);
    };
  }, [currentView, handleManualSave, handleUndo, handleRedo, selectedLayerId, snapshot.layerLocks, addExtraImageFile]);

  const resetStageView = useCallback(() => {
    setStageZoomMode('fit');
    setStageZoomPercent(100);
    setStagePanX(0);
    setStagePanY(0);
  }, []);

  const handleCanvasStart = (clientX: number, clientY: number) => {
    if (spacePressed || panToolActive) return;
    const canvas = canvasRef.current;
    const renderRes = renderResultRef.current;
    if (!canvas || !renderRes) return;

    const rect = canvas.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const normY = (clientY - rect.top) / Math.max(1, rect.height);
    const cx = normX * renderRes.canvasWidth;
    const cy = normY * renderRes.canvasHeight;

    if (pencilMode) {
      const id = `txt-${Date.now()}`;
      const newText: CustomTextItem = {
        id,
        text: 'নতুন টেক্সট',
        x: Math.max(0.08, Math.min(0.92, normX)),
        y: Math.max(0.08, Math.min(0.92, normY)),
        fontSize: 34,
        color: '#0f172a',
        bgColor: '#ffffff',
        fontId: snapshot.fontId,
        align: 'center',
      };
      commitHistory();
      setSnapshot((prev) => ({
        ...prev,
        customTexts: [...prev.customTexts, newText],
        layerOrder: [
          ...resolveLayerOrder(
            prev.layerOrder,
            prev.customTexts,
            prev.extraImages,
            prev.decorShapes,
            prev.socialIcons ?? [],
          ),
          `text:${id}`,
        ],
      }));
      setPencilMode(false);
      setActiveTab('text');
      setSelectedLayerId(`text:${id}`);
      setActiveCustomTextId(id);
      setActiveSocialIconId(null);
      flashOutline(`text:${id}`);
      return;
    }

    // Check corner scale handles first when photo layer is selected
    if (
      selectedLayerId === 'photo' &&
      !snapshot.photoDeleted &&
      activePhotoImg &&
      snapshot.layerVisibility['photo'] !== false &&
      !snapshot.layerLocks['photo'] &&
      renderRes.photoHitBox
    ) {
      const W = renderRes.canvasWidth;
      const H = renderRes.canvasHeight;
      const box = renderRes.photoHitBox;
      const hx1 = Math.max(18, Math.min(W - 44, box.x));
      const hy1 = Math.max(18, Math.min(H - 44, box.y));
      const hx2 = Math.max(44, Math.min(W - 18, box.x + box.width));
      const hy2 = Math.max(44, Math.min(H - 18, box.y + box.height));
      const hitRadius = Math.max(38, W * 0.045);
      const corners: Array<[number, number]> = [
        [hx1, hy1],
        [hx2, hy1],
        [hx2, hy2],
        [hx1, hy2],
      ];
      const hitCorner = corners.some(([px, py]) => Math.hypot(cx - px, cy - py) <= hitRadius);
      if (hitCorner) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'photo-scale',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initZoom: snapshot.photoZoom,
          initDist: Math.max(
            20,
            Math.hypot(
              clientX - (rect.left + ((box.x + box.width / 2) / W) * rect.width),
              clientY - (rect.top + ((box.y + box.height / 2) / H) * rect.height),
            ),
          ),
          centerClientX: rect.left + ((box.x + box.width / 2) / W) * rect.width,
          centerClientY: rect.top + ((box.y + box.height / 2) / H) * rect.height,
        };
        return;
      }
    }

    // Check interactive hitboxes in actual top-to-bottom visual layer order
    for (const layerId of [...resolvedLayerOrder].reverse()) {
      if (snapshot.layerVisibility[layerId] === false || snapshot.layerLocks[layerId]) continue;

      if (layerId.startsWith('social:')) {
        const id = layerId.slice(7);
        const hit = renderRes.socialIconHitBoxes?.find((b) => b.id === id);
        const item = (snapshot.socialIcons ?? []).find((s) => s.id === id);
        if (hit && item && hitTestBox(cx, cy, hit.box, 16)) {
          if (!gestureHistoryCommittedRef.current) {
            commitHistory();
            gestureHistoryCommittedRef.current = true;
          }
          isDraggingRef.current = true;
          setSelectedLayerId(layerId);
          setActiveSocialIconId(id);
          setActiveDecorShapeId(null);
          setActiveCustomTextId(null);
          setActiveExtraImageId(null);
          dragElementRef.current = {
            ...dragElementRef.current,
            mode: 'social-icon',
            moved: false,
            startClientX: clientX,
            startClientY: clientY,
            targetId: id,
            initNormX: item.x,
            initNormY: item.y,
          };
          return;
        }
      } else if (layerId.startsWith('shape:')) {
        const id = layerId.slice(6);
        const hit = renderRes.decorShapeHitBoxes.find((b) => b.id === id);
        const sh = snapshot.decorShapes.find((s) => s.id === id);
        if (hit && sh && hitTestBox(cx, cy, hit.box)) {
          if (!gestureHistoryCommittedRef.current) {
            commitHistory();
            gestureHistoryCommittedRef.current = true;
          }
          isDraggingRef.current = true;
          setSelectedLayerId(layerId);
          setActiveDecorShapeId(id);
          setActiveSocialIconId(null);
          setActiveCustomTextId(null);
          setActiveExtraImageId(null);
          dragElementRef.current = {
            ...dragElementRef.current,
            mode: 'decor-shape',
            moved: false,
            startClientX: clientX,
            startClientY: clientY,
            targetId: id,
            initNormX: sh.x,
            initNormY: sh.y,
          };
          return;
        }
      } else if (layerId.startsWith('image:')) {
        const id = layerId.slice(6);
        const hit = renderRes.extraImageHitBoxes.find((b) => b.id === id);
        const img = snapshot.extraImages.find((item) => item.id === id);
        if (hit && img && hitTestBox(cx, cy, hit.box)) {
          if (!gestureHistoryCommittedRef.current) {
            commitHistory();
            gestureHistoryCommittedRef.current = true;
          }
          isDraggingRef.current = true;
          setSelectedLayerId(layerId);
          setActiveExtraImageId(id);
          setActiveSocialIconId(null);
          setActiveCustomTextId(null);
          setActiveDecorShapeId(null);
          dragElementRef.current = {
            ...dragElementRef.current,
            mode: 'extra-image',
            moved: false,
            startClientX: clientX,
            startClientY: clientY,
            targetId: id,
            initNormX: img.x,
            initNormY: img.y,
          };
          return;
        }
      } else if (layerId.startsWith('text:')) {
        const id = layerId.slice(5);
        const hit = renderRes.customTextHitBoxes.find((b) => b.id === id);
        const item = snapshot.customTexts.find((t) => t.id === id);
        if (hit && item && hitTestBox(cx, cy, hit.box, 24)) {
          if (!gestureHistoryCommittedRef.current) {
            commitHistory();
            gestureHistoryCommittedRef.current = true;
          }
          isDraggingRef.current = true;
          setSelectedLayerId(layerId);
          setActiveCustomTextId(id);
          setActiveSocialIconId(null);
          setActiveExtraImageId(null);
          setActiveDecorShapeId(null);
          dragElementRef.current = {
            ...dragElementRef.current,
            mode: 'custom-text',
            moved: false,
            startClientX: clientX,
            startClientY: clientY,
            targetId: id,
            initNormX: item.x,
            initNormY: item.y,
          };
          return;
        }
      } else if (layerId === 'logo' && hitTestBox(cx, cy, renderRes.logoHitBox, 20)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('logo');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'logo',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initLogoX: snapshot.logoSettings.x,
          initLogoY: snapshot.logoSettings.y,
        };
        return;
      } else if (layerId === 'subheading' && hitTestBox(cx, cy, renderRes.subheadingHitBox, 24)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('subheading');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'subheading',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initOffsetX: snapshot.subheading.offsetX,
          initOffsetY: snapshot.subheading.offsetY,
        };
        return;
      } else if (layerId === 'author' && hitTestAnyBox(cx, cy, renderRes.authorHitBoxes, 24)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('author');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'author',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initOffsetX: snapshot.authorOffsetX ?? 0,
          initOffsetY: snapshot.authorOffsetY ?? 0,
        };
        return;
      } else if (layerId === 'date-badge' && hitTestAnyBox(cx, cy, renderRes.dateHitBoxes, 24)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('date-badge');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'date-badge',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initOffsetX: snapshot.dateOffsetX ?? 0,
          initOffsetY: snapshot.dateOffsetY ?? 0,
        };
        return;
      } else if (layerId === 'footer' && hitTestAnyBox(cx, cy, renderRes.footerHitBoxes, 24)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('footer');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'footer',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initOffsetX: snapshot.footerOffsetX ?? 0,
          initOffsetY: snapshot.footerOffsetY ?? 0,
        };
        return;
      } else if (layerId === 'headline' && hitTestBox(cx, cy, renderRes.textHitBox, 24)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('headline');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'headline',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initOffsetX: snapshot.textOffsetX,
          initOffsetY: snapshot.textOffsetY,
        };
        return;
      } else if (layerId === 'photo' && !snapshot.photoDeleted && hitTestBox(cx, cy, renderRes.photoHitBox)) {
        if (!gestureHistoryCommittedRef.current) {
          commitHistory();
          gestureHistoryCommittedRef.current = true;
        }
        isDraggingRef.current = true;
        setSelectedLayerId('photo');
        setActiveSocialIconId(null);
        setActiveCustomTextId(null);
        setActiveExtraImageId(null);
        setActiveDecorShapeId(null);
        dragElementRef.current = {
          ...dragElementRef.current,
          mode: 'photo',
          moved: false,
          startClientX: clientX,
          startClientY: clientY,
          initPanX: snapshot.photoPanX,
          initPanY: snapshot.photoPanY,
        };
        return;
      }
    }
  };

  const updateDragSnapState = (snappedX: boolean, snappedY: boolean) => {
    setSnapState((prev) =>
      prev.isDragging && prev.snappedX === snappedX && prev.snappedY === snappedY
        ? prev
        : { isDragging: true, snappedX, snappedY },
    );
  };

  const handleCanvasMove = (clientX: number, clientY: number) => {
    const state = dragElementRef.current;
    if (state.mode === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const dx = (clientX - state.startClientX) / Math.max(1, rect.width);
    const dy = (clientY - state.startClientY) / Math.max(1, rect.height);
    if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
      state.moved = true;
    }

    if (state.mode === 'photo-scale' && activePhotoImg) {
      const dist = Math.max(12, Math.hypot(clientX - state.centerClientX, clientY - state.centerClientY));
      const ratio = dist / Math.max(18, state.initDist);
      const nextZoom = Math.max(0.35, Math.min(3.0, Number((state.initZoom * ratio).toFixed(2))));
      setSnapshot((prev) => ({ ...prev, photoZoom: nextZoom }));
      return;
    }

    if (state.mode === 'headline') {
      let nextX = Math.max(-0.85, Math.min(0.85, state.initOffsetX + dx));
      let nextY = Math.max(-0.85, Math.min(0.85, state.initOffsetY + dy));
      const snappedX = Math.abs(nextX) < 0.012;
      const snappedY = Math.abs(nextY) < 0.012;
      if (snappedX) nextX = 0;
      if (snappedY) nextY = 0;
      updateDragSnapState(snappedX, snappedY);
      setSnapshot((prev) => ({ ...prev, textOffsetX: nextX, textOffsetY: nextY }));
    } else if (state.mode === 'subheading') {
      let nextX = Math.max(-0.85, Math.min(0.85, state.initOffsetX + dx));
      let nextY = Math.max(-0.85, Math.min(0.85, state.initOffsetY + dy));
      const snappedX = Math.abs(nextX) < 0.012;
      const snappedY = Math.abs(nextY) < 0.012;
      if (snappedX) nextX = 0;
      if (snappedY) nextY = 0;
      updateDragSnapState(snappedX, snappedY);
      setSnapshot((prev) => ({
        ...prev,
        subheading: { ...prev.subheading, offsetX: nextX, offsetY: nextY },
      }));
    } else if (state.mode === 'author') {
      let nextX = Math.max(-0.85, Math.min(0.85, state.initOffsetX + dx));
      let nextY = Math.max(-0.85, Math.min(0.85, state.initOffsetY + dy));
      const snappedX = Math.abs(nextX) < 0.012;
      const snappedY = Math.abs(nextY) < 0.012;
      if (snappedX) nextX = 0;
      if (snappedY) nextY = 0;
      updateDragSnapState(snappedX, snappedY);
      setSnapshot((prev) => ({ ...prev, authorOffsetX: nextX, authorOffsetY: nextY }));
    } else if (state.mode === 'date-badge') {
      let nextX = Math.max(-0.85, Math.min(0.85, state.initOffsetX + dx));
      let nextY = Math.max(-0.85, Math.min(0.85, state.initOffsetY + dy));
      const snappedX = Math.abs(nextX) < 0.012;
      const snappedY = Math.abs(nextY) < 0.012;
      if (snappedX) nextX = 0;
      if (snappedY) nextY = 0;
      updateDragSnapState(snappedX, snappedY);
      setSnapshot((prev) => ({ ...prev, dateOffsetX: nextX, dateOffsetY: nextY }));
    } else if (state.mode === 'footer') {
      let nextX = Math.max(-0.85, Math.min(0.85, state.initOffsetX + dx));
      let nextY = Math.max(-0.85, Math.min(0.85, state.initOffsetY + dy));
      const snappedX = Math.abs(nextX) < 0.012;
      const snappedY = Math.abs(nextY) < 0.012;
      if (snappedX) nextX = 0;
      if (snappedY) nextY = 0;
      updateDragSnapState(snappedX, snappedY);
      setSnapshot((prev) => ({ ...prev, footerOffsetX: nextX, footerOffsetY: nextY }));
    } else if (state.mode === 'photo' && activePhotoImg) {
      const panX = Math.round(Math.max(-220, Math.min(220, state.initPanX + dx * 200)));
      const panY = Math.round(Math.max(-220, Math.min(220, state.initPanY + dy * 200)));
      setSnapshot((prev) => ({ ...prev, photoPanX: panX, photoPanY: panY }));
    } else if (state.mode === 'logo') {
      const lx = Math.round(Math.max(-220, Math.min(220, state.initLogoX + dx * 220)));
      const ly = Math.round(Math.max(-220, Math.min(220, state.initLogoY + dy * 220)));
      setSnapshot((prev) => ({ ...prev, logoSettings: { ...prev.logoSettings, x: lx, y: ly } }));
    } else if (state.mode === 'custom-text' && state.targetId) {
      const id = state.targetId;
      const nx = Math.max(0.03, Math.min(0.97, state.initNormX + dx));
      const ny = Math.max(0.03, Math.min(0.97, state.initNormY + dy));
      setSnapshot((prev) => ({
        ...prev,
        customTexts: prev.customTexts.map((t) => (t.id === id ? { ...t, x: nx, y: ny } : t)),
      }));
    } else if (state.mode === 'extra-image' && state.targetId) {
      const id = state.targetId;
      const nx = Math.max(0.02, Math.min(0.98, state.initNormX + dx));
      const ny = Math.max(0.02, Math.min(0.98, state.initNormY + dy));
      setSnapshot((prev) => ({
        ...prev,
        extraImages: prev.extraImages.map((item) => (item.id === id ? { ...item, x: nx, y: ny } : item)),
      }));
    } else if (state.mode === 'decor-shape' && state.targetId) {
      const id = state.targetId;
      const nx = Math.max(0.03, Math.min(0.97, state.initNormX + dx));
      const ny = Math.max(0.03, Math.min(0.97, state.initNormY + dy));
      setSnapshot((prev) => ({
        ...prev,
        decorShapes: prev.decorShapes.map((s) => (s.id === id ? { ...s, x: nx, y: ny } : s)),
      }));
    } else if (state.mode === 'social-icon' && state.targetId) {
      const id = state.targetId;
      const nx = Math.max(0.03, Math.min(0.97, state.initNormX + dx));
      const ny = Math.max(0.03, Math.min(0.97, state.initNormY + dy));
      setSnapshot((prev) => ({
        ...prev,
        socialIcons: (prev.socialIcons ?? []).map((s) => (s.id === id ? { ...s, x: nx, y: ny } : s)),
      }));
    }
  };

  const handleCanvasEnd = () => {
    if (pointerRafRef.current !== null) {
      window.cancelAnimationFrame(pointerRafRef.current);
      pointerRafRef.current = null;
    }
    if (pendingPointerMoveRef.current) {
      const pending = pendingPointerMoveRef.current;
      pendingPointerMoveRef.current = null;
      handleCanvasMove(pending.clientX, pending.clientY);
    }

    const state = dragElementRef.current;
    const wasMoved = state.moved;
    const mode = state.mode;

    if (!wasMoved) {
      if (mode === 'photo' && !activePhotoImg) {
        photoInputRef.current?.click();
      } else if (mode === 'logo') {
        setActiveTab('logo');
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileActiveTab('logo');
        }
        if (!snapshot.logoSettings.dataUrl) {
          logoInputRef.current?.click();
        }
      } else if (
        mode === 'headline' ||
        mode === 'subheading' ||
        mode === 'author' ||
        mode === 'footer' ||
        mode === 'date-badge' ||
        mode === 'custom-text'
      ) {
        setActiveTab('text');
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileActiveTab('text');
        }
      } else if (mode === 'social-icon' || mode === 'decor-shape') {
        setActiveTab('style');
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileActiveTab('style');
        }
      }
    }

    dragElementRef.current.mode = 'none';
    gestureHistoryCommittedRef.current = false;
    isDraggingRef.current = false;
    if (wasMoved) {
      setDragCommitTick((t) => t + 1);
    }
    setSnapState((prev) =>
      prev.isDragging || prev.snappedX || prev.snappedY
        ? { isDragging: false, snappedX: false, snappedY: false }
        : prev,
    );
  };

  const handleCanvasMoveRef = useRef(handleCanvasMove);
  handleCanvasMoveRef.current = handleCanvasMove;
  const handleCanvasEndRef = useRef(handleCanvasEnd);
  handleCanvasEndRef.current = handleCanvasEnd;

  useEffect(() => {
    const applyPinch = () => {
      pinchRafRef.current = null;
      if (!pendingPinchMoveRef.current) return;
      pendingPinchMoveRef.current = false;
      const state = dragElementRef.current;
      if (state.mode !== 'photo-pinch' || activePointersRef.current.size < 2) return;
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
      const midX = (p1.clientX + p2.clientX) / 2;
      const midY = (p1.clientY + p2.clientY) / 2;
      const ratio = dist / Math.max(12, state.initDist);
      const nextZoom = Math.max(0.35, Math.min(3.0, Number((state.initZoom * ratio).toFixed(2))));

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dx = (midX - state.initMidX) / Math.max(1, rect.width);
        const dy = (midY - state.initMidY) / Math.max(1, rect.height);
        const panX = Math.round(Math.max(-220, Math.min(220, state.initPanX + dx * 200)));
        const panY = Math.round(Math.max(-220, Math.min(220, state.initPanY + dy * 200)));
        setSnapshot((prev) => ({ ...prev, photoZoom: nextZoom, photoPanX: panX, photoPanY: panY }));
      } else {
        setSnapshot((prev) => ({ ...prev, photoZoom: nextZoom }));
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      }
      const state = dragElementRef.current;
      if (state.mode === 'photo-pinch' && activePointersRef.current.size >= 2) {
        pendingPinchMoveRef.current = true;
        if (pinchRafRef.current === null) {
          pinchRafRef.current = window.requestAnimationFrame(applyPinch);
        }
        return;
      }
      if (state.mode === 'none') return;
      pendingPointerMoveRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (pointerRafRef.current === null) {
        pointerRafRef.current = window.requestAnimationFrame(() => {
          pointerRafRef.current = null;
          const next = pendingPointerMoveRef.current;
          if (!next) return;
          pendingPointerMoveRef.current = null;
          handleCanvasMoveRef.current(next.clientX, next.clientY);
        });
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (dragElementRef.current.mode === 'photo-pinch') {
        if (activePointersRef.current.size < 2) {
          if (pinchRafRef.current !== null) {
            window.cancelAnimationFrame(pinchRafRef.current);
            pinchRafRef.current = null;
          }
          pendingPinchMoveRef.current = false;
          dragElementRef.current.mode = 'none';
          gestureHistoryCommittedRef.current = false;
          isDraggingRef.current = false;
          setDragCommitTick((t) => t + 1);
        }
        return;
      }
      if (dragElementRef.current.mode !== 'none' && activePointersRef.current.size === 0) {
        handleCanvasEndRef.current();
      }
    };

    const onWindowBlur = () => {
      activePointersRef.current.clear();
      if (pinchRafRef.current !== null) {
        window.cancelAnimationFrame(pinchRafRef.current);
        pinchRafRef.current = null;
      }
      pendingPinchMoveRef.current = false;
      if (dragElementRef.current.mode !== 'none') {
        handleCanvasEndRef.current();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUpOrCancel);
    window.addEventListener('pointercancel', onPointerUpOrCancel);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      if (pointerRafRef.current !== null) window.cancelAnimationFrame(pointerRafRef.current);
      if (pinchRafRef.current !== null) window.cancelAnimationFrame(pinchRafRef.current);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUpOrCancel);
      window.removeEventListener('pointercancel', onPointerUpOrCancel);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  const commitHistoryRef = useRef(commitHistory);
  commitHistoryRef.current = commitHistory;
  const wheelPhotoInfoRef = useRef({
    photoDeleted: snapshot.photoDeleted,
    locked: !!snapshot.layerLocks['photo'],
    selectedLayerId,
    hasActivePhoto: !!activePhotoImg,
  });
  wheelPhotoInfoRef.current = {
    photoDeleted: snapshot.photoDeleted,
    locked: !!snapshot.layerLocks['photo'],
    selectedLayerId,
    hasActivePhoto: !!activePhotoImg,
  };

  useEffect(() => {
    if (currentView !== 'editor') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      const info = wheelPhotoInfoRef.current;
      const renderRes = renderResultRef.current;
      if (info.photoDeleted || info.locked || !info.hasActivePhoto || !renderRes) return;

      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * renderRes.canvasWidth;
      const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * renderRes.canvasHeight;
      const overPhoto = hitTestBox(cx, cy, renderRes.photoHitBox);
      if (!overPhoto && !(info.selectedLayerId === 'photo' && (e.ctrlKey || e.metaKey))) return;

      e.preventDefault();
      if (!wheelHistoryTimerRef.current) {
        commitHistoryRef.current();
      }
      if (wheelHistoryTimerRef.current) window.clearTimeout(wheelHistoryTimerRef.current);
      wheelHistoryTimerRef.current = window.setTimeout(() => {
        wheelHistoryTimerRef.current = null;
      }, 500);

      const scaleFactor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0018));
      setSelectedLayerId('photo');
      setSnapshot((prev) => ({
        ...prev,
        photoZoom: Math.max(0.35, Math.min(3.0, Number((prev.photoZoom * scaleFactor).toFixed(2)))),
      }));
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [currentView]);

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    const isStageArea = e.target === e.currentTarget || target?.dataset.stageArea === 'true';
    if (spacePressed || panToolActive || isStageArea) {
      e.preventDefault();
      stagePanRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        initPanX: stagePanX,
        initPanY: stagePanY,
      };
      setIsStageDragging(true);
    }
  };

  useEffect(() => {
    const applyStagePan = () => {
      stagePanRafRef.current = null;
      const next = pendingStagePanRef.current;
      if (!next) return;
      pendingStagePanRef.current = null;
      setStagePanX(next.panX);
      setStagePanY(next.panY);
    };

    const onStagePointerMove = (e: PointerEvent) => {
      const pan = stagePanRef.current;
      if (!pan.active || (pan.pointerId !== -1 && e.pointerId !== pan.pointerId)) return;
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      pendingStagePanRef.current = {
        panX: Math.max(-900, Math.min(900, Math.round(pan.initPanX + dx))),
        panY: Math.max(-900, Math.min(900, Math.round(pan.initPanY + dy))),
      };
      if (stagePanRafRef.current === null) {
        stagePanRafRef.current = window.requestAnimationFrame(applyStagePan);
      }
    };

    const onStagePointerEnd = (e: PointerEvent) => {
      const pan = stagePanRef.current;
      if (!pan.active) return;
      if (pan.pointerId !== -1 && e.pointerId !== pan.pointerId) return;
      if (stagePanRafRef.current !== null) {
        window.cancelAnimationFrame(stagePanRafRef.current);
        stagePanRafRef.current = null;
      }
      if (pendingStagePanRef.current) {
        const finalPan = pendingStagePanRef.current;
        pendingStagePanRef.current = null;
        setStagePanX(finalPan.panX);
        setStagePanY(finalPan.panY);
      }
      pan.active = false;
      pan.pointerId = -1;
      setIsStageDragging(false);
    };

    window.addEventListener('pointermove', onStagePointerMove, { passive: true });
    window.addEventListener('pointerup', onStagePointerEnd);
    window.addEventListener('pointercancel', onStagePointerEnd);
    return () => {
      if (stagePanRafRef.current !== null) window.cancelAnimationFrame(stagePanRafRef.current);
      window.removeEventListener('pointermove', onStagePointerMove);
      window.removeEventListener('pointerup', onStagePointerEnd);
      window.removeEventListener('pointercancel', onStagePointerEnd);
    };
  }, []);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await validateAndReadImageFile(file);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'ছবিটি লোড করা যায়নি', 'error');
      return;
    }
    commitHistory();
    setSnapshot((prev) => ({
      ...prev,
      photoSrc: res.dataUrl!,
      photoOriginalSrc: res.dataUrl!,
      photoDeleted: false,
      photoZoom: 1,
      photoPanX: 0,
      photoPanY: 0,
      photoRotation: 0,
      photoCrop: null,
      templatePhotoTransforms: {},
    }));
    showToast('মূল ছবি পরিবর্তন হয়েছে ✓');
  };

  const handleBackgroundImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await validateAndReadImageFile(file);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'ব্যাকগ্রাউন্ড ছবি লোড করা যায়নি', 'error');
      return;
    }
    commitHistory();
    setSnapshot((prev) => ({
      ...prev,
      backgroundImageSrc: res.dataUrl!,
    }));
    showToast('কাস্টম ব্যাকগ্রাউন্ড ছবি যুক্ত হয়েছে ✓');
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await validateAndReadImageFile(file);
    if (!res.ok || !res.dataUrl) {
      showToast(res.error || 'লোগো লোড করা যায়নি', 'error');
      return;
    }
    commitHistory();
    setSnapshot((prev) => ({
      ...prev,
      logoSettings: {
        ...prev.logoSettings,
        dataUrl: res.dataUrl!,
        hideDefaultBrand: false,
      },
    }));
    showToast('কাস্টম লোগো যুক্ত হয়েছে ✓');
  };

  const handleExtraImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    files.forEach((f, idx) =>
      void addExtraImageFile(f, {
        x: Math.min(0.85, 0.48 + idx * 0.04),
        y: Math.min(0.85, 0.48 + idx * 0.04),
      }),
    );
  };

  const handleCustomFontUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      const check = validateFontFile(file);
      if (!check.ok) {
        showToast(check.error || 'ফন্ট ফাইল গ্রহণযোগ্য নয়', 'error');
        continue;
      }
      try {
        const buffer = await file.arrayBuffer();
        const label = file.name.replace(/\.(ttf|otf|woff2?)$/i, '');
        const familyName = `CustomFont_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        const face = await new FontFace(familyName, buffer).load();
        document.fonts.add(face);
        const preset: FontPreset = {
          id: `custom-${Date.now()}-${label}`,
          label: `${label} (কাস্টম)`,
          family: `'${familyName}', 'Hind Siliguri', sans-serif`,
          weight: 700,
          isCustom: true,
        };
        setCustomFonts((prev) => [...prev, preset]);
        setSnapshot((prev) => ({ ...prev, fontId: preset.id }));
        setFontRefreshTick((n) => n + 1);
        showToast(`ফন্ট "${label}" যুক্ত হয়েছে ✓`);
      } catch {
        showToast('ফন্ট ফাইলটি লোড করা যায়নি', 'error');
      }
    }
  };

  const handleMoveLayerStep = (id: LayerId, direction: 'up' | 'down') => {
    commitHistory();
    setSnapshot((prev) => {
      const order = [
        ...resolveLayerOrder(
          prev.layerOrder,
          prev.customTexts,
          prev.extraImages,
          prev.decorShapes,
          prev.socialIcons ?? [],
        ),
      ];
      const index = order.indexOf(id);
      if (index < 0) return prev;
      const targetIndex = direction === 'up' ? index + 1 : index - 1;
      if (targetIndex < 0 || targetIndex >= order.length) return prev;
      [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
      return { ...prev, layerOrder: order };
    });
  };

  const handleResetFullDesign = () => {
    commitHistory();
    const nextTransforms = { ...(snapshot.templatePhotoTransforms || {}) };
    delete nextTransforms[activeTemplate.id];
    const fresh = createSnapshotFromTemplate(activeTemplate, {
      projectName: snapshot.projectName,
      photoSrc: snapshot.photoSrc,
      photoOriginalSrc: snapshot.photoOriginalSrc,
      photoDeleted: snapshot.photoDeleted,
      photoZoom: 1,
      photoPanX: 0,
      photoPanY: 0,
      photoRotation: 0,
      photoCrop: null,
      templatePhotoTransforms: nextTransforms,
    });
    setSnapshot(fresh);
    setActiveCustomTextId(null);
    setActiveExtraImageId(null);
    setActiveDecorShapeId(null);
    setActiveSocialIconId(null);
    setSelectedLayerId('headline');
    showToast('সম্পূর্ণ ডিজাইন রিসেট করা হয়েছে ✓');
  };

  const handleCloseWelcome = useCallback(() => {
    setWelcomeOpen(false);
    try {
      localStorage.setItem(STORAGE_WELCOME_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const handleStartEditorFromWelcome = useCallback(() => {
    setWelcomeOpen(false);
    try {
      localStorage.setItem(STORAGE_WELCOME_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
    navigateTo('editor', { returnView: 'home' });
  }, [navigateTo]);

  const globalOverlays = (
    <>
      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <CustomTemplateModal
        open={customCreatorOpen}
        defaultPhotoImg={defaultPhotoImg}
        onSaveTemplate={handleSaveCustomTemplate}
        onNotify={showToast}
        onClose={() => setCustomCreatorOpen(false)}
      />
      <WelcomeModal
        open={welcomeOpen}
        onClose={handleCloseWelcome}
        onStartEditor={handleStartEditorFromWelcome}
      />
    </>
  );

  if (currentView === 'my-work') {
    return (
      <>
        <MyWorkPage
          currentView={currentView}
          onNavigate={navigateTo}
          onBack={handleGoBack}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          savedCount={projects.length}
          visitorCount={siteStats.uniqueVisitors}
          totalVisits={siteStats.totalVisits}
          downloadCounts={siteStats.downloadsByTemplate}
          defaultPhotoImg={defaultPhotoImg}
          projects={projects}
          customTemplates={customTemplates}
          downloadHistory={downloadHistory}
          activeProjectId={activeProjectId}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onToggleFavoriteProject={handleToggleFavoriteProject}
          onClearDownloadHistory={() => {
            setDownloadHistory([]);
            showToast('ডাউনলোড হিস্ট্রি মুছে ফেলা হয়েছে', 'info');
          }}
        />
        {globalOverlays}
      </>
    );
  }

  if (currentView === 'templates') {
    return (
      <>
        <TemplatesPage
          currentView={currentView}
          onNavigate={navigateTo}
          onBack={handleGoBack}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          savedCount={projects.length}
          visitorCount={siteStats.uniqueVisitors}
          totalVisits={siteStats.totalVisits}
          downloadCounts={siteStats.downloadsByTemplate}
          totalDownloads={siteStats.totalDownloads}
          defaultPhotoImg={defaultPhotoImg}
          customTemplates={customTemplates}
          favoriteTemplateIds={favoriteTemplateIds}
          selectedCategory={galleryCategoryFilter}
          onChangeCategory={handleChangeGalleryCategory}
          searchQuery={gallerySearchQuery}
          onChangeSearchQuery={setGallerySearchQuery}
          sortBy={gallerySortBy}
          onChangeSortBy={setGallerySortBy}
          visibleCount={galleryVisibleCount}
          onChangeVisibleCount={setGalleryVisibleCount}
          onUseTemplate={handleUseTemplate}
          onToggleFavoriteTemplate={handleToggleFavoriteTemplate}
          onOpenCustomCreator={() => setCustomCreatorOpen(true)}
          onDeleteCustomTemplate={handleDeleteCustomTemplate}
        />
        {globalOverlays}
      </>
    );
  }

  if (currentView === 'home') {
    return (
      <>
        <HomePage
          currentView={currentView}
          onNavigate={navigateTo}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          savedCount={projects.length}
          visitorCount={siteStats.uniqueVisitors}
          totalVisits={siteStats.totalVisits}
          downloadCounts={siteStats.downloadsByTemplate}
          totalDownloads={siteStats.totalDownloads}
          defaultPhotoImg={defaultPhotoImg}
          customTemplates={customTemplates}
          favoriteTemplateIds={favoriteTemplateIds}
          selectedCategory={homeCategoryFilter}
          onChangeCategory={handleChangeHomeCategory}
          searchQuery={homeSearchQuery}
          onChangeSearchQuery={setHomeSearchQuery}
          onUseTemplate={handleUseTemplate}
          onToggleFavoriteTemplate={handleToggleFavoriteTemplate}
          onOpenCustomCreator={() => setCustomCreatorOpen(true)}
          onSelectCategoryGoGallery={(cat) => {
            setGalleryVisibleCount(24);
            navigateTo('templates', { galleryCategory: cat });
          }}
        />
        {globalOverlays}
      </>
    );
  }

  if (currentView === 'learn') {
    return (
      <>
        <LearnPage
          currentView={currentView}
          onNavigate={navigateTo}
          onBack={handleGoBack}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          savedCount={projects.length}
          visitorCount={siteStats.uniqueVisitors}
          totalVisits={siteStats.totalVisits}
        />
        {globalOverlays}
      </>
    );
  }

  const defaultQuote = buildQuoteSettings(activeTemplate);

  const inspectorProps: Omit<InspectorPanelProps, 'activeTab'> = {
    activeTemplate,
    customTemplates,
    favoriteTemplateIds,
    downloadCounts: siteStats.downloadsByTemplate,
    onToggleFavoriteTemplate: handleToggleFavoriteTemplate,
    defaultPhotoImg,
    onSelectTemplate: handleSwitchTemplateInEditor,
    headline: snapshot.headline,
    onChangeHeadline: (headline) => setSnapshot((prev) => ({ ...prev, headline })),
    highlights: snapshot.highlights,
    onAddHighlight: (text, start, end, options) =>
      setSnapshot((prev) => ({
        ...prev,
        highlights: prev.highlights.some((h) => h.text === text)
          ? prev.highlights
          : [
              ...prev.highlights,
              {
                id: `hi-${Date.now()}`,
                start,
                end,
                text,
                ...(options?.bgColor ? { bgColor: options.bgColor } : {}),
                ...(options?.textColor ? { textColor: options.textColor } : {}),
                ...(options?.style ? { style: options.style } : {}),
              },
            ],
      })),
    onRemoveHighlight: (id) =>
      setSnapshot((prev) => ({
        ...prev,
        highlights: prev.highlights.filter((h) => h.id !== id),
      })),
    onClearHighlights: () => setSnapshot((prev) => ({ ...prev, highlights: [] })),
    lineMode: snapshot.lineMode,
    onChangeLineMode: (lineMode) => setSnapshot((prev) => ({ ...prev, lineMode })),
    headlineAlign: snapshot.headlineAlign,
    onChangeHeadlineAlign: (headlineAlign) => setSnapshot((prev) => ({ ...prev, headlineAlign })),
    headlineBold: snapshot.headlineBold,
    onChangeHeadlineBold: (headlineBold) => setSnapshot((prev) => ({ ...prev, headlineBold })),
    headlineItalic: snapshot.headlineItalic,
    onChangeHeadlineItalic: (headlineItalic) => setSnapshot((prev) => ({ ...prev, headlineItalic })),
    headlineStrokeWidth: snapshot.headlineStrokeWidth ?? 0,
    onChangeHeadlineStrokeWidth: (headlineStrokeWidth) =>
      setSnapshot((prev) => ({ ...prev, headlineStrokeWidth })),
    headlineStrokeColor: snapshot.headlineStrokeColor || '#000000',
    onChangeHeadlineStrokeColor: (headlineStrokeColor) =>
      setSnapshot((prev) => ({ ...prev, headlineStrokeColor })),
    fonts: allFonts,
    fontId: snapshot.fontId,
    onChangeFontId: (fontId) => setSnapshot((prev) => ({ ...prev, fontId })),
    onTriggerFontUpload: () => fontInputRef.current?.click(),
    fontSizePercent: snapshot.fontSizePercent,
    onChangeFontSizePercent: (fontSizePercent) => setSnapshot((prev) => ({ ...prev, fontSizePercent })),
    lineGapPercent: snapshot.lineGapPercent,
    onChangeLineGapPercent: (lineGapPercent) => setSnapshot((prev) => ({ ...prev, lineGapPercent })),
    textOffsetX: snapshot.textOffsetX,
    textOffsetY: snapshot.textOffsetY,
    onChangeTextOffset: (textOffsetX, textOffsetY) =>
      setSnapshot((prev) => ({ ...prev, textOffsetX, textOffsetY })),
    hasMovedAnyText: Boolean(
      snapshot.textOffsetX !== 0 ||
        snapshot.textOffsetY !== 0 ||
        snapshot.subheading.offsetX !== 0 ||
        snapshot.subheading.offsetY !== 0 ||
        (snapshot.authorOffsetX ?? 0) !== 0 ||
        (snapshot.authorOffsetY ?? 0) !== 0 ||
        (snapshot.dateOffsetX ?? 0) !== 0 ||
        (snapshot.dateOffsetY ?? 0) !== 0 ||
        (snapshot.footerOffsetX ?? 0) !== 0 ||
        (snapshot.footerOffsetY ?? 0) !== 0,
    ),
    onResetAllTextPositions: () =>
      setSnapshot((prev) => ({
        ...prev,
        textOffsetX: 0,
        textOffsetY: 0,
        authorOffsetX: 0,
        authorOffsetY: 0,
        dateOffsetX: 0,
        dateOffsetY: 0,
        footerOffsetX: 0,
        footerOffsetY: 0,
        subheading: { ...prev.subheading, offsetX: 0, offsetY: 0 },
      })),
    textShadow: snapshot.textShadow,
    onChangeTextShadow: (textShadow) => setSnapshot((prev) => ({ ...prev, textShadow })),
    textColor: snapshot.textColor,
    onChangeTextColor: (textColor) => setSnapshot((prev) => ({ ...prev, textColor })),
    highlightColor: snapshot.highlightColor,
    onChangeHighlightColor: (highlightColor) => setSnapshot((prev) => ({ ...prev, highlightColor })),
    onResetStyleAll: () =>
      setSnapshot((prev) => ({
        ...prev,
        lineMode: 'auto',
        fontId: activeTemplate.defaultFontId || 'anek-bangla-heavy',
        fontSizePercent: 100,
        lineGapPercent: 92,
        textOffsetX: 0,
        textOffsetY: 0,
        authorOffsetX: 0,
        authorOffsetY: 0,
        dateOffsetX: 0,
        dateOffsetY: 0,
        footerOffsetX: 0,
        footerOffsetY: 0,
        subheading: { ...prev.subheading, offsetX: 0, offsetY: 0 },
        textShadow: false,
        headlineBold: undefined,
        headlineItalic: undefined,
        headlineStrokeWidth: 0,
        headlineStrokeColor: '#000000',
        textColor: activeTemplate.defaultTextColor,
        highlightColor: activeTemplate.defaultHighlightColor,
        headlineAlign: activeTemplate.headlineAlign,
        palette: { ...activeTemplate.palette },
        backgroundColorOverride: '',
        backgroundGradient: activeTemplate.defaultBackgroundGradient
          ? {
              ...activeTemplate.defaultBackgroundGradient,
              colors: [...activeTemplate.defaultBackgroundGradient.colors],
            }
          : {
              ...DEFAULT_BACKGROUND_GRADIENT,
              enabled: false,
              colors: [activeTemplate.palette.bgPrimary, activeTemplate.palette.bgSecondary],
            },
        quoteSettings: {
          ...prev.quoteSettings,
          quoteMarkStyle: defaultQuote.quoteMarkStyle,
          quoteMarkColor: defaultQuote.quoteMarkColor,
          quoteMarkSizePercent: defaultQuote.quoteMarkSizePercent,
          showDecorShapes: defaultQuote.showDecorShapes,
          showQuoteMarks: defaultQuote.showQuoteMarks,
          showSocialIcons: defaultQuote.showSocialIcons,
          cardSurfaceColor: defaultQuote.cardSurfaceColor,
          authorNameColor: defaultQuote.authorNameColor,
          authorTitleColor: defaultQuote.authorTitleColor,
        },
      })),
    onResetFullDesign: handleResetFullDesign,
    websiteUrl: snapshot.websiteUrl,
    onChangeWebsiteUrl: (websiteUrl) => setSnapshot((prev) => ({ ...prev, websiteUrl })),
    dateText: snapshot.dateText,
    onChangeDateText: (dateText) => setSnapshot((prev) => ({ ...prev, dateText })),
    kickerText: snapshot.kickerText,
    onChangeKickerText: (kickerText) =>
      setSnapshot((prev) => ({
        ...prev,
        kickerText,
        quoteSettings: { ...prev.quoteSettings, badgeText: kickerText },
      })),
    footerCtaText: snapshot.footerCtaText,
    onChangeFooterCtaText: (footerCtaText) => setSnapshot((prev) => ({ ...prev, footerCtaText })),
    palette: snapshot.palette,
    onUpdatePalette: (key, val) =>
      setSnapshot((prev) => ({ ...prev, palette: { ...prev.palette, [key]: val } })),
    quoteSettings: snapshot.quoteSettings,
    onUpdateQuoteSetting: (key, val) =>
      setSnapshot((prev) => ({
        ...prev,
        ...(key === 'badgeText' && typeof val === 'string' ? { kickerText: val } : {}),
        quoteSettings: { ...prev.quoteSettings, [key]: val },
      })),
    onResetQuoteSettings: () =>
      setSnapshot((prev) => ({
        ...prev,
        kickerText: activeTemplate.kickerText,
        footerCtaText: activeTemplate.footerCtaText,
        websiteUrl: activeTemplate.websiteUrl,
        quoteSettings: { ...defaultQuote, badgeText: activeTemplate.kickerText || defaultQuote.badgeText },
      })),
    subheading: snapshot.subheading,
    onUpdateSubheading: (patch) =>
      setSnapshot((prev) => ({ ...prev, subheading: { ...prev.subheading, ...patch } })),
    photoSrc: snapshot.photoSrc,
    photoDeleted: snapshot.photoDeleted,
    photoZoom: snapshot.photoZoom,
    onChangePhotoZoom: (photoZoom) => setSnapshot((prev) => ({ ...prev, photoZoom })),
    photoPanX: snapshot.photoPanX,
    onChangePhotoPanX: (photoPanX) => setSnapshot((prev) => ({ ...prev, photoPanX })),
    photoPanY: snapshot.photoPanY,
    onChangePhotoPanY: (photoPanY) => setSnapshot((prev) => ({ ...prev, photoPanY })),
    photoRotation: snapshot.photoRotation,
    onChangePhotoRotation: (photoRotation) => setSnapshot((prev) => ({ ...prev, photoRotation })),
    photoCrop: snapshot.photoCrop,
    onOpenCropModal: () => setCropModalOpen(true),
    onClearPhotoCrop: () => setSnapshot((prev) => ({ ...prev, photoCrop: null })),
    onTriggerPhotoUpload: () => photoInputRef.current?.click(),
    onDeletePhoto: () => setSnapshot((prev) => ({ ...prev, photoDeleted: true })),
    onResetPhoto: () =>
      setSnapshot((prev) => ({
        ...prev,
        photoSrc: activeTemplate.defaultPhotoSrc || DEFAULT_PHOTO_SRC,
        photoOriginalSrc: undefined,
        photoDeleted: false,
        photoZoom: 1,
        photoPanX: 0,
        photoPanY: 0,
        photoRotation: 0,
        photoCrop: null,
        photoBrightness: 100,
        photoContrast: 100,
        photoSaturation: 100,
        photoBorderWidth: 0,
        photoBorderColor: '#ffffff',
        photoCornerRadius: 0,
        templatePhotoTransforms: {},
        quoteSettings: {
          ...prev.quoteSettings,
          photoStyle: defaultQuote.photoStyle,
          photoRimColor: defaultQuote.photoRimColor,
        },
      })),
    photoBrightness: snapshot.photoBrightness ?? 100,
    onChangePhotoBrightness: (photoBrightness) => setSnapshot((prev) => ({ ...prev, photoBrightness })),
    photoContrast: snapshot.photoContrast ?? 100,
    onChangePhotoContrast: (photoContrast) => setSnapshot((prev) => ({ ...prev, photoContrast })),
    photoSaturation: snapshot.photoSaturation ?? 100,
    onChangePhotoSaturation: (photoSaturation) => setSnapshot((prev) => ({ ...prev, photoSaturation })),
    photoBorderWidth: snapshot.photoBorderWidth ?? 0,
    onChangePhotoBorderWidth: (photoBorderWidth) => setSnapshot((prev) => ({ ...prev, photoBorderWidth })),
    photoBorderColor: snapshot.photoBorderColor || '#ffffff',
    onChangePhotoBorderColor: (photoBorderColor) => setSnapshot((prev) => ({ ...prev, photoBorderColor })),
    photoCornerRadius: snapshot.photoCornerRadius ?? 0,
    onChangePhotoCornerRadius: (photoCornerRadius) => setSnapshot((prev) => ({ ...prev, photoCornerRadius })),
    onResetPhotoAdjustments: () =>
      setSnapshot((prev) => ({
        ...prev,
        photoBrightness: 100,
        photoContrast: 100,
        photoSaturation: 100,
        photoBorderWidth: 0,
        photoBorderColor: '#ffffff',
        photoCornerRadius: 0,
      })),
    backgroundImageSrc: snapshot.backgroundImageSrc || '',
    onTriggerBackgroundUpload: () => backgroundInputRef.current?.click(),
    onClearBackgroundImage: () => setSnapshot((prev) => ({ ...prev, backgroundImageSrc: '' })),
    backgroundColorOverride: snapshot.backgroundColorOverride || '',
    onChangeBackgroundColorOverride: (backgroundColorOverride) =>
      setSnapshot((prev) => ({
        ...prev,
        backgroundColorOverride,
        ...(backgroundColorOverride.trim() && prev.backgroundGradient?.enabled
          ? {
              backgroundGradient: {
                ...prev.backgroundGradient,
                enabled: false,
              },
            }
          : {}),
      })),
    backgroundGradient: snapshot.backgroundGradient ?? {
      ...DEFAULT_BACKGROUND_GRADIENT,
      colors: [...DEFAULT_BACKGROUND_GRADIENT.colors],
    },
    onUpdateBackgroundGradient: (patch: Partial<BackgroundGradient>) =>
      setSnapshot((prev) => {
        const cur = prev.backgroundGradient ?? {
          ...DEFAULT_BACKGROUND_GRADIENT,
          colors: [...DEFAULT_BACKGROUND_GRADIENT.colors],
        };
        const next: BackgroundGradient = {
          ...cur,
          ...patch,
          colors: patch.colors ? [...patch.colors] : [...cur.colors],
        };
        return {
          ...prev,
          backgroundGradient: next,
          ...(next.enabled ? { backgroundColorOverride: '' } : {}),
        };
      }),
    logoSettings: snapshot.logoSettings,
    onUpdateLogoSettings: (patch) =>
      setSnapshot((prev) => ({ ...prev, logoSettings: { ...prev.logoSettings, ...patch } })),
    onTriggerLogoUpload: () => logoInputRef.current?.click(),
    onResetLogo: () =>
      setSnapshot((prev) => ({
        ...prev,
        logoSettings: {
          dataUrl: '',
          scale: 100,
          x: 0,
          y: 0,
          shape: 'original',
          badgeStyle: 'none',
          hideDefaultBrand: false,
        },
      })),
    watermark: snapshot.watermark ?? { ...DEFAULT_WATERMARK_SETTINGS },
    onUpdateWatermark: (patch) =>
      setSnapshot((prev) => ({
        ...prev,
        watermark: { ...(prev.watermark ?? DEFAULT_WATERMARK_SETTINGS), ...patch },
      })),
    customTexts: snapshot.customTexts,
    activeCustomTextId,
    onSelectCustomText: (id) => {
      setActiveCustomTextId(id);
      if (id) {
        setSelectedLayerId(`text:${id}`);
        flashOutline(`text:${id}`);
      }
    },
    onAddCustomText: () => {
      const id = `txt-${Date.now()}`;
      const newText: CustomTextItem = {
        id,
        text: 'নতুন টেক্সট',
        x: 0.34,
        y: 0.84,
        fontSize: 34,
        color: '#0f172a',
        bgColor: '#ffffff',
        fontId: snapshot.fontId,
        align: 'center',
      };
      setSnapshot((prev) => ({
        ...prev,
        customTexts: [...prev.customTexts, newText],
        layerOrder: [
          ...resolveLayerOrder(
            prev.layerOrder,
            prev.customTexts,
            prev.extraImages,
            prev.decorShapes,
            prev.socialIcons ?? [],
          ),
          `text:${id}`,
        ],
      }));
      setSelectedLayerId(`text:${id}`);
      setActiveCustomTextId(id);
      flashOutline(`text:${id}`);
    },
    onUpdateCustomText: (id, patch) =>
      setSnapshot((prev) => ({
        ...prev,
        customTexts: prev.customTexts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      })),
    onDeleteCustomText: (id) => {
      setSnapshot((prev) => ({
        ...prev,
        customTexts: prev.customTexts.filter((t) => t.id !== id),
      }));
      if (activeCustomTextId === id) setActiveCustomTextId(null);
      if (selectedLayerId === `text:${id}`) setSelectedLayerId('headline');
    },
    extraImages: snapshot.extraImages,
    onTriggerAddExtraImage: () => extraImageInputRef.current?.click(),
    onUpdateExtraImage: (id, patch) =>
      setSnapshot((prev) => ({
        ...prev,
        extraImages: prev.extraImages.map((img) => (img.id === id ? { ...img, ...patch } : img)),
      })),
    onDeleteExtraImage: (id) => {
      setSnapshot((prev) => ({
        ...prev,
        extraImages: prev.extraImages.filter((img) => img.id !== id),
      }));
      if (activeExtraImageId === id) setActiveExtraImageId(null);
      if (selectedLayerId === `image:${id}`) setSelectedLayerId('headline');
    },
    onPromoteExtraImageToMain: (id) => {
      const found = snapshot.extraImages.find((img) => img.id === id);
      if (!found) return;
      commitHistory();
      setSnapshot((prev) => ({
        ...prev,
        photoSrc: found.dataUrl,
        photoDeleted: false,
        photoZoom: 1,
        photoPanX: 0,
        photoPanY: 0,
        photoRotation: 0,
        photoCrop: null,
        templatePhotoTransforms: {},
        extraImages: prev.extraImages.filter((img) => img.id !== id),
      }));
      setSelectedLayerId('photo');
      showToast('ছবিটি মূল ছবি হিসেবে সেট করা হয়েছে ✓');
    },
    decorShapes: snapshot.decorShapes,
    activeDecorShapeId,
    onSelectDecorShape: (id) => {
      setActiveDecorShapeId(id);
      if (id) {
        setSelectedLayerId(`shape:${id}`);
        flashOutline(`shape:${id}`);
      }
    },
    onAddDecorShape: (type) => {
      const id = `shp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const shape: DecorShapeItem = {
        id,
        name: SHAPE_LABELS[type] || 'শেপ',
        type,
        x: 0.5,
        y: 0.5,
        widthPercent: type === 'line' ? 42 : type === 'pill' ? 28 : 18,
        heightPercent: type === 'line' ? 1.4 : type === 'pill' ? 8 : 14,
        fillColor: snapshot.palette.accent || '#4F46E5',
        strokeColor: '#ffffff',
        strokeWidth: 0,
        opacity: 90,
        rotation: 0,
      };
      setSnapshot((prev) => ({
        ...prev,
        decorShapes: [...prev.decorShapes, shape],
        layerOrder: [
          ...resolveLayerOrder(
            prev.layerOrder,
            prev.customTexts,
            prev.extraImages,
            prev.decorShapes,
            prev.socialIcons ?? [],
          ),
          `shape:${id}`,
        ],
      }));
      setSelectedLayerId(`shape:${id}`);
      setActiveDecorShapeId(id);
      flashOutline(`shape:${id}`);
      showToast(`“${shape.name}” যোগ হয়েছে ✓`);
    },
    onUpdateDecorShape: (id, patch) =>
      setSnapshot((prev) => ({
        ...prev,
        decorShapes: prev.decorShapes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      })),
    onDeleteDecorShape: (id) => {
      setSnapshot((prev) => ({
        ...prev,
        decorShapes: prev.decorShapes.filter((s) => s.id !== id),
      }));
      if (activeDecorShapeId === id) setActiveDecorShapeId(null);
      if (selectedLayerId === `shape:${id}`) setSelectedLayerId('headline');
    },
    socialIcons: snapshot.socialIcons ?? [],
    activeSocialIconId,
    onSelectSocialIcon: (id) => {
      setActiveSocialIconId(id);
      if (id) {
        setSelectedLayerId(`social:${id}`);
        flashOutline(`social:${id}`);
      }
    },
    onAddSocialIcon: (platform: SocialPlatform) => {
      const preset = SOCIAL_ICON_PRESETS.find((p) => p.platform === platform) ?? SOCIAL_ICON_PRESETS[0];
      const existingCount = (snapshot.socialIcons ?? []).length;
      const offsetStep = ((existingCount % 5) - 2) * 0.08;
      const id = `soc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const surfaceBg =
        snapshot.backgroundColorOverride ||
        snapshot.palette.footerBg ||
        snapshot.palette.bgSecondary;
      const darkSurface = isHexColorDark(surfaceBg);
      const item: SocialIconItem = {
        id,
        platform,
        label: '',
        x: Math.max(0.12, Math.min(0.88, 0.5 + offsetStep)),
        y: 0.88,
        sizePercent: 9,
        badgeStyle: 'brand',
        iconColor: darkSurface ? '#ffffff' : '#0f172a',
        bgColor: preset.brandBg,
        opacity: 100,
      };
      setSnapshot((prev) => ({
        ...prev,
        socialIcons: [...(prev.socialIcons ?? []), item],
        layerOrder: [
          ...resolveLayerOrder(
            prev.layerOrder,
            prev.customTexts,
            prev.extraImages,
            prev.decorShapes,
            prev.socialIcons ?? [],
          ),
          `social:${id}`,
        ],
      }));
      setSelectedLayerId(`social:${id}`);
      setActiveSocialIconId(id);
      flashOutline(`social:${id}`);
      showToast(`“${preset.label}” আইকন যোগ হয়েছে ✓`);
    },
    onUpdateSocialIcon: (id, patch) =>
      setSnapshot((prev) => ({
        ...prev,
        socialIcons: (prev.socialIcons ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
      })),
    onDeleteSocialIcon: (id) => {
      setSnapshot((prev) => ({
        ...prev,
        socialIcons: (prev.socialIcons ?? []).filter((s) => s.id !== id),
      }));
      if (activeSocialIconId === id) setActiveSocialIconId(null);
      if (selectedLayerId === `social:${id}`) setSelectedLayerId('headline');
    },
    onOpenSocialIconsTab: () => {
      setActiveTab('style');
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileActiveTab('style');
      }
    },
    resolvedLayerOrder,
    selectedLayerId,
    onSelectLayer: (id) => {
      setSelectedLayerId(id);
      flashOutline(id);
      setActiveCustomTextId(id.startsWith('text:') ? id.slice(5) : null);
      setActiveExtraImageId(id.startsWith('image:') ? id.slice(6) : null);
      setActiveDecorShapeId(id.startsWith('shape:') ? id.slice(6) : null);
      setActiveSocialIconId(id.startsWith('social:') ? id.slice(7) : null);
    },
    layerVisibility: snapshot.layerVisibility,
    onToggleLayerVisibility: (id) => {
      commitHistory();
      setSnapshot((prev) => ({
        ...prev,
        layerVisibility: { ...prev.layerVisibility, [id]: prev.layerVisibility[id] === false },
      }));
    },
    layerOpacity: snapshot.layerOpacity,
    onChangeLayerOpacity: (id, val) =>
      setSnapshot((prev) => ({
        ...prev,
        layerOpacity: { ...prev.layerOpacity, [id]: Math.max(0, Math.min(100, val)) },
      })),
    layerLocks: snapshot.layerLocks,
    onToggleLayerLock: (id) =>
      setSnapshot((prev) => ({
        ...prev,
        layerLocks: { ...prev.layerLocks, [id]: !prev.layerLocks[id] },
      })),
    onMoveLayerStep: handleMoveLayerStep,
    onResetLayers: () =>
      setSnapshot((prev) => ({
        ...prev,
        layerOrder: [...BASE_LAYER_ORDER],
        layerVisibility: {},
        layerOpacity: {},
        layerLocks: {},
      })),
    exportFormat,
    onChangeExportFormat: setExportFormat,
    exportResolution,
    onChangeExportResolution: setExportResolution,
    exportQuality,
    onChangeExportQuality: setExportQuality,
    onDownload: handleDownload,
    onCopyImage: handleCopyImage,
    isDownloading,
    downloadProgress,
    downloadStage,
    downloadDone,
    copyDone,
    onCommitHistory: commitHistory,
  };

  const aspectRatio = activeTemplate.canvasWidth / activeTemplate.canvasHeight;
  const maxStageWidth = aspectRatio >= 1 ? 540 : 490;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0B0F19] dark:text-slate-100">
      <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
      <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
      <input
        ref={backgroundInputRef}
        type="file"
        accept="image/*"
        onChange={handleBackgroundImageUpload}
        className="hidden"
      />
      <input
        ref={extraImageInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleExtraImageUpload}
        className="hidden"
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        multiple
        onChange={handleCustomFontUpload}
        className="hidden"
      />

      <EditorTopBar
        templateName={activeTemplate.name}
        projectName={snapshot.projectName}
        onRenameProject={(projectName) => setSnapshot((prev) => ({ ...prev, projectName }))}
        saveStatus={saveStatus}
        onManualSave={handleManualSave}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        exportFormat={exportFormat}
        onChangeExportFormat={setExportFormat}
        exportResolution={exportResolution}
        onChangeExportResolution={setExportResolution}
        onDownload={handleDownload}
        isDownloading={isDownloading}
        downloadProgress={downloadProgress}
        downloadDone={downloadDone}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onNavigate={navigateTo}
        onBack={handleExitEditor}
        backLabel={
          editorReturnView === 'my-work'
            ? 'আমার কাজে ফিরুন'
            : editorReturnView === 'home'
              ? 'পূর্বের পেজে ফিরুন'
              : 'ক্যাটাগরি গ্যালারিতে ফিরুন'
        }
        visitorCount={siteStats.uniqueVisitors}
        totalVisits={siteStats.totalVisits}
      />

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="order-3 md:order-1 md:flex md:shrink-0">
          <EditorSidebar
            activeTab={activeTab}
            mobileActiveTab={mobileActiveTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setMobileActiveTab((prev) => (prev === tab ? null : tab));
            }}
            onShowShortcuts={() => setShortcutsOpen(true)}
          />
        </div>

        <main
          ref={stageContainerRef}
          tabIndex={-1}
          onDragEnter={(e: DragEvent<HTMLElement>) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              dragEnterCounterRef.current += 1;
              setIsDragOverFile(true);
            }
          }}
          onDragOver={(e: DragEvent<HTMLElement>) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!isDragOverFile) setIsDragOverFile(true);
            }
          }}
          onDragLeave={(e: DragEvent<HTMLElement>) => {
            dragEnterCounterRef.current = Math.max(0, dragEnterCounterRef.current - 1);
            if (dragEnterCounterRef.current === 0 || !e.currentTarget.contains(e.relatedTarget as Node)) {
              dragEnterCounterRef.current = 0;
              setIsDragOverFile(false);
            }
          }}
          onDrop={(e: DragEvent<HTMLElement>) => {
            if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
            e.preventDefault();
            dragEnterCounterRef.current = 0;
            setIsDragOverFile(false);

            const canvas = canvasRef.current;
            let dropCoords: { x: number; y: number } | undefined;
            if (canvas) {
              const rect = canvas.getBoundingClientRect();
              if (
                e.clientX >= rect.left &&
                e.clientX <= rect.right &&
                e.clientY >= rect.top &&
                e.clientY <= rect.bottom
              ) {
                dropCoords = {
                  x: (e.clientX - rect.left) / Math.max(1, rect.width),
                  y: (e.clientY - rect.top) / Math.max(1, rect.height),
                };
              }
            }

            const imageFiles = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
            if (imageFiles.length === 0) {
              showToast('শুধুমাত্র ছবি ফাইল ড্রপ করুন');
              return;
            }
            imageFiles.forEach((f, idx) =>
              addExtraImageFile(
                f,
                dropCoords
                  ? { x: Math.min(0.88, dropCoords.x + idx * 0.04), y: Math.min(0.88, dropCoords.y + idx * 0.04) }
                  : undefined,
              ),
            );
          }}
          onPointerDown={handleStagePointerDown}
          onDoubleClick={(e) => {
            const target = e.target as HTMLElement | null;
            if (e.target === e.currentTarget || target?.dataset.stageArea === 'true') {
              resetStageView();
            }
          }}
          className={`canvas-stage-dots relative order-1 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-3 py-2 outline-none md:order-2 md:p-5 ${
            spacePressed || panToolActive || isStageDragging ? 'touch-none' : ''
          } ${
            isStageDragging ? 'cursor-grabbing select-none' : spacePressed || panToolActive ? 'cursor-grab select-none' : ''
          }`}
        >
          {isDragOverFile && (
            <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#4F46E5] bg-[#EEF2FF]/90 backdrop-blur-xs dark:border-indigo-400 dark:bg-indigo-950/85">
              <p className="text-sm font-bold text-[#0F172A] dark:text-white">ছবি এখানে ছেড়ে দিন</p>
              <p className="text-xs font-medium text-[#4338CA] dark:text-indigo-200">
                ছবিটি সরাসরি এডিটর প্যানেলে ও লেয়ারে যোগ হয়ে যাবে
              </p>
            </div>
          )}

          {/* Desktop Stage Floating Toolbar */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="relative z-20 mb-3 hidden flex-wrap items-center justify-center gap-1 rounded-xl border border-[#E5E7EB] bg-white/95 px-2 py-1 text-xs shadow-sm backdrop-blur-xs md:flex dark:border-[#1F2937] dark:bg-[#111827]/95"
          >
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="পিছনে যান (Ctrl+Z)"
              aria-label="আনডু"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#0F172A] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-200 dark:hover:bg-gray-800"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="সামনে যান (Ctrl+Y)"
              aria-label="রিডু"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#0F172A] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-200 dark:hover:bg-gray-800"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>

            <span className="mx-0.5 h-4 w-px bg-[#E5E7EB] dark:bg-[#1F2937]" />

            <button
              type="button"
              onClick={() => setPanToolActive((p) => !p)}
              title="ডিজাইন ডানে-বামে সরাতে ক্লিক করুন অথবা Space চেপে টানুন"
              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold transition-colors ${
                panToolActive || spacePressed
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-gray-800'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              <span>সরান</span>
            </button>

            <span className="mx-0.5 h-4 w-px bg-[#E5E7EB] dark:bg-[#1F2937]" />

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setStageZoomMode('custom');
                  setStageZoomPercent((z) => Math.max(30, z - 10));
                }}
                title="ছোট করুন"
                aria-label="জুম আউট"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:hover:bg-gray-800 dark:hover:text-slate-100"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center text-[11.5px] font-semibold tabular-nums text-[#0F172A] dark:text-slate-200">
                {toBengaliNumber(stageZoomPercent)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setStageZoomMode('custom');
                  setStageZoomPercent((z) => Math.min(250, z + 10));
                }}
                title="বড় করুন"
                aria-label="জুম ইন"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:hover:bg-gray-800 dark:hover:text-slate-100"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>

              {(stageZoomMode !== 'fit' || stagePanX !== 0 || stagePanY !== 0) && (
                <button
                  type="button"
                  onClick={resetStageView}
                  title="মাঝে ও ডিফল্ট সাইজে ফেরান"
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>ফিট</span>
                </button>
              )}
            </div>

            <span className="mx-0.5 h-4 w-px bg-[#E5E7EB] dark:bg-[#1F2937]" />

            <span className="px-1.5 text-[11.5px] font-medium tabular-nums text-[#64748B] dark:text-slate-400">
              {toBengaliNumber(activeTemplate.canvasWidth)} × {toBengaliNumber(activeTemplate.canvasHeight)} px
            </span>

            <span className="mx-0.5 h-4 w-px bg-[#E5E7EB] dark:bg-[#1F2937]" />

            <button
              type="button"
              onClick={() => setPencilMode((p) => !p)}
              title="কার্ডের যেকোনো জায়গায় ক্লিক করে টেক্সট যোগ করুন"
              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold transition-colors ${
                pencilMode
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-gray-800'
              }`}
            >
              <PenTool className="h-3 w-3" />
              <span>পেন্সিল</span>
            </button>

            <button
              type="button"
              onClick={handlePasteFromClipboard}
              title="কপি করা ছবি পেস্ট করুন (Ctrl+V)"
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11.5px] font-semibold text-[#0F172A] transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-gray-800"
            >
              <ClipboardPaste className="h-3 w-3 text-[#4F46E5]" />
              <span>পেস্ট</span>
            </button>
          </div>

          <div
            data-stage-area="true"
            className="relative flex min-h-0 w-full flex-1 items-center justify-center"
          >
            <div
              className={`relative shrink-0 overflow-hidden rounded-xl bg-white shadow-[0_12px_36px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.45)] ${
                pencilMode
                  ? 'ring-2 ring-[#4F46E5]'
                  : 'ring-1 ring-black/5 dark:ring-white/10'
              } ${
                isStageDragging ? 'transition-none' : 'transition-[width,height,box-shadow] duration-200 ease-out'
              }`}
              style={{
                aspectRatio: `${activeTemplate.canvasWidth} / ${activeTemplate.canvasHeight}`,
                width:
                  stageZoomMode === 'fit'
                    ? `min(100%, ${maxStageWidth}px, calc((100dvh - 195px) * ${aspectRatio}))`
                    : `${Math.round((maxStageWidth * stageZoomPercent) / 100)}px`,
                transform: `translate3d(${stagePanX}px, ${stagePanY}px, 0)`,
                willChange: 'transform',
              }}
            >
              <canvas
                ref={canvasRef}
                width={activeTemplate.canvasWidth}
                height={activeTemplate.canvasHeight}
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (e.button !== 0 && e.pointerType === 'mouse') return;
                  if (spacePressed || panToolActive) return;
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore pointer capture fallback
                  }
                  activePointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

                  if (
                    activePointersRef.current.size === 2 &&
                    !snapshot.photoDeleted &&
                    activePhotoImg &&
                    !snapshot.layerLocks['photo'] &&
                    snapshot.layerVisibility['photo'] !== false
                  ) {
                    const pts = Array.from(activePointersRef.current.values());
                    const p1 = pts[0];
                    const p2 = pts[1];
                    const dist = Math.max(12, Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY));
                    const midX = (p1.clientX + p2.clientX) / 2;
                    const midY = (p1.clientY + p2.clientY) / 2;
                    if (!gestureHistoryCommittedRef.current) {
                      commitHistory();
                      gestureHistoryCommittedRef.current = true;
                    }
                    isDraggingRef.current = true;
                    setSelectedLayerId('photo');
                    setActiveCustomTextId(null);
                    setActiveExtraImageId(null);
                    setActiveDecorShapeId(null);
                    setActiveSocialIconId(null);
                    dragElementRef.current = {
                      ...dragElementRef.current,
                      mode: 'photo-pinch',
                      moved: true,
                      initZoom: snapshot.photoZoom,
                      initDist: dist,
                      initMidX: midX,
                      initMidY: midY,
                      initPanX: snapshot.photoPanX,
                      initPanY: snapshot.photoPanY,
                    };
                    return;
                  }

                  handleCanvasStart(e.clientX, e.clientY);
                }}
                className={`block h-full w-full select-none touch-none ${
                  isStageDragging
                    ? 'cursor-grabbing'
                    : spacePressed || panToolActive
                    ? 'cursor-grab'
                    : pencilMode
                    ? 'cursor-crosshair'
                    : 'cursor-grab active:cursor-grabbing'
                }`}
              />
            </div>
          </div>

        </main>

        {/* Desktop Inspector Sidebar */}
        <aside
          aria-label="প্রপার্টি ইন্সপেক্টর"
          className="order-2 hidden w-[348px] shrink-0 flex-col border-l border-[#E5E7EB] bg-white md:order-3 md:flex lg:w-[368px] dark:border-[#1F2937] dark:bg-[#111827]"
        >
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-4 dark:border-[#1F2937]">
            <h2 className="text-[13.5px] font-bold text-[#0F172A] dark:text-slate-100">
              {TAB_TITLES[activeTab]}
            </h2>
            <span className="max-w-[140px] truncate text-[11px] font-medium text-[#64748B] dark:text-slate-400">
              {activeTemplate.name}
            </span>
          </div>
          <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
            <InspectorPanel activeTab={activeTab} {...inspectorProps} />
          </div>
        </aside>

        {/* Mobile Bottom Drawer */}
        {mobileActiveTab && (
          <div className="order-2 flex max-h-[52dvh] flex-col border-t border-[#E5E7EB] bg-white shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:hidden dark:border-[#1F2937] dark:bg-[#111827]">
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-3.5 dark:border-[#1F2937]">
              <span className="text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                {TAB_TITLES[mobileActiveTab]}
              </span>
              <button
                type="button"
                onClick={() => setMobileActiveTab(null)}
                aria-label="প্যানেল বন্ধ করুন"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-3">
              <InspectorPanel activeTab={mobileActiveTab} {...inspectorProps} />
            </div>
          </div>
        )}
      </div>

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <PhotoCropModal
        open={cropModalOpen}
        photoSrc={snapshot.photoSrc || DEFAULT_PHOTO_SRC}
        initialCrop={snapshot.photoCrop}
        onApply={(crop) => {
          commitHistory();
          setSnapshot((prev) => ({ ...prev, photoCrop: crop }));
          showToast(crop ? 'ছবি ক্রপ করা হয়েছে ✓' : 'ক্রপ রিসেট হয়েছে');
        }}
        onClose={() => setCropModalOpen(false)}
      />

      {globalOverlays}
    </div>
  );
}
