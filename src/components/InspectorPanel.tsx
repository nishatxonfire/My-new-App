import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Bold,
  Calendar,
  Check,
  Copy,
  Crop,
  Download,
  Eye,
  EyeOff,
  Heart,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  LockOpen,
  Palette,
  PanelBottom,
  PenTool,
  Plus,
  Quote,
  RotateCcw,
  RotateCw,
  Search,
  Shapes,
  Share2,
  Sliders,
  Sparkles,
  Stamp,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Trash2,
  Type,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  BACKGROUND_GRADIENT_PRESETS,
  CARD_TEMPLATES,
  CATEGORY_LIST,
  DECOR_SHAPE_PRESETS,
  DEFAULT_BACKGROUND_GRADIENT,
  EXPORT_RESOLUTION_PRESETS,
  LOGO_BADGE_OPTIONS,
  LOGO_SHAPE_OPTIONS,
  PHOTO_STYLE_OPTIONS,
  QUOTE_MARK_STYLES,
  SOCIAL_ICON_PRESETS,
  getCategoryLabel,
  getExportDimensions,
  isQuoteTemplate,
  toBengaliNumber,
} from '../data/templates';
import type {
  BackgroundGradient,
  CardTemplate,
  CustomTextItem,
  DecorShapeItem,
  DecorShapeType,
  EditorTab,
  ExportFormat,
  ExportResolution,
  ExtraImageItem,
  FontPreset,
  HeadlineAlign,
  LayerId,
  LineMode,
  LogoSettings,
  PhotoCrop,
  QuoteSettings,
  SocialBadgeStyle,
  SocialIconItem,
  SocialPlatform,
  SubheadingSettings,
  TemplatePalette,
  TextHighlight,
  WatermarkPosition,
  WatermarkSettings,
} from '../types';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  displayValue?: string;
  onChange: (value: number) => void;
  onReset?: () => void;
  onCommit?: () => void;
}

function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  displayValue,
  onChange,
  onReset,
  onCommit,
}: SliderControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#0F172A] dark:text-slate-200">{label}</span>
        <div className="flex items-center gap-1">
          <span className="min-w-[44px] text-right text-[12px] font-semibold tabular-nums text-[#0F172A] dark:text-slate-200">
            {displayValue ?? `${toBengaliNumber(value)}${suffix}`}
          </span>
          {onReset && (
            <button
              type="button"
              onClick={() => {
                onCommit?.();
                onReset();
              }}
              title="ডিফল্টে ফেরত"
              aria-label={`${label} রিসেট`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-gray-800 dark:hover:text-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onPointerDown={onCommit}
        onChange={(e) => onChange(Number(e.target.value))}
        className="card-slider"
      />
    </div>
  );
}

interface ColorSwatchProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCommit?: () => void;
}

function ColorSwatch({ label, value, onChange, onCommit }: ColorSwatchProps) {
  const safeHex = /^#[0-9a-f]{6}$/i.test(value) ? value : '#1d75d8';
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 transition-colors hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827] dark:hover:border-slate-700">
      <span className="truncate text-[12px] font-medium text-[#0F172A] dark:text-slate-200">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        <span className="font-mono text-[10.5px] uppercase text-[#64748B] dark:text-slate-400">{safeHex}</span>
        <input
          type="color"
          value={safeHex}
          onClick={onCommit}
          onChange={(e) => onChange(e.target.value)}
          className="swatch-picker h-6 w-6 shrink-0"
        />
      </span>
    </label>
  );
}

export interface InspectorPanelProps {
  activeTab: EditorTab;
  activeTemplate: CardTemplate;
  customTemplates: CardTemplate[];
  favoriteTemplateIds: string[];
  downloadCounts?: Record<string, number>;
  onToggleFavoriteTemplate: (id: string) => void;
  defaultPhotoImg: HTMLImageElement | null;
  onSelectTemplate: (template: CardTemplate) => void;
  headline: string;
  onChangeHeadline: (value: string) => void;
  highlights: TextHighlight[];
  onAddHighlight: (
    text: string,
    start: number,
    end: number,
    options?: { bgColor?: string; textColor?: string; style?: 'text' | 'brush' | 'ribbon' },
  ) => void;
  onRemoveHighlight: (id: string) => void;
  onClearHighlights: () => void;
  lineMode: LineMode;
  onChangeLineMode: (mode: LineMode) => void;
  headlineAlign: HeadlineAlign;
  onChangeHeadlineAlign: (align: HeadlineAlign) => void;
  headlineBold?: boolean;
  onChangeHeadlineBold: (val: boolean) => void;
  headlineItalic?: boolean;
  onChangeHeadlineItalic: (val: boolean) => void;
  headlineStrokeWidth: number;
  onChangeHeadlineStrokeWidth: (val: number) => void;
  headlineStrokeColor: string;
  onChangeHeadlineStrokeColor: (val: string) => void;
  fonts: FontPreset[];
  fontId: string;
  onChangeFontId: (id: string) => void;
  onTriggerFontUpload: () => void;
  fontSizePercent: number;
  onChangeFontSizePercent: (value: number) => void;
  lineGapPercent: number;
  onChangeLineGapPercent: (value: number) => void;
  textOffsetX: number;
  textOffsetY: number;
  onChangeTextOffset: (x: number, y: number) => void;
  hasMovedAnyText?: boolean;
  onResetAllTextPositions?: () => void;
  textShadow: boolean;
  onChangeTextShadow: (enabled: boolean) => void;
  textColor: string;
  onChangeTextColor: (color: string) => void;
  highlightColor: string;
  onChangeHighlightColor: (color: string) => void;
  onResetStyleAll: () => void;
  onResetFullDesign: () => void;
  websiteUrl: string;
  onChangeWebsiteUrl: (url: string) => void;
  dateText: string;
  onChangeDateText: (value: string) => void;
  kickerText: string;
  onChangeKickerText: (value: string) => void;
  footerCtaText: string;
  onChangeFooterCtaText: (value: string) => void;
  palette: TemplatePalette;
  onUpdatePalette: <K extends keyof TemplatePalette>(key: K, value: TemplatePalette[K]) => void;
  quoteSettings: QuoteSettings;
  onUpdateQuoteSetting: <K extends keyof QuoteSettings>(key: K, value: QuoteSettings[K]) => void;
  onResetQuoteSettings: () => void;
  subheading: SubheadingSettings;
  onUpdateSubheading: (patch: Partial<SubheadingSettings>) => void;
  photoSrc: string;
  photoDeleted: boolean;
  photoZoom: number;
  onChangePhotoZoom: (zoom: number) => void;
  photoPanX: number;
  onChangePhotoPanX: (panX: number) => void;
  photoPanY: number;
  onChangePhotoPanY: (panY: number) => void;
  photoRotation: number;
  onChangePhotoRotation: (deg: number) => void;
  photoCrop: PhotoCrop | null;
  onOpenCropModal: () => void;
  onClearPhotoCrop: () => void;
  onTriggerPhotoUpload: () => void;
  onDeletePhoto: () => void;
  onResetPhoto: () => void;
  photoBrightness: number;
  onChangePhotoBrightness: (val: number) => void;
  photoContrast: number;
  onChangePhotoContrast: (val: number) => void;
  photoSaturation: number;
  onChangePhotoSaturation: (val: number) => void;
  photoBorderWidth: number;
  onChangePhotoBorderWidth: (val: number) => void;
  photoBorderColor: string;
  onChangePhotoBorderColor: (val: string) => void;
  photoCornerRadius: number;
  onChangePhotoCornerRadius: (val: number) => void;
  onResetPhotoAdjustments: () => void;
  backgroundImageSrc: string;
  onTriggerBackgroundUpload: () => void;
  onClearBackgroundImage: () => void;
  backgroundColorOverride: string;
  onChangeBackgroundColorOverride: (val: string) => void;
  backgroundGradient: BackgroundGradient;
  onUpdateBackgroundGradient: (patch: Partial<BackgroundGradient>) => void;
  logoSettings: LogoSettings;
  onUpdateLogoSettings: (patch: Partial<LogoSettings>) => void;
  onTriggerLogoUpload: () => void;
  onResetLogo: () => void;
  watermark: WatermarkSettings;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  customTexts: CustomTextItem[];
  activeCustomTextId: string | null;
  onSelectCustomText: (id: string | null) => void;
  onAddCustomText: () => void;
  onUpdateCustomText: (id: string, patch: Partial<CustomTextItem>) => void;
  onDeleteCustomText: (id: string) => void;
  extraImages: ExtraImageItem[];
  onTriggerAddExtraImage: () => void;
  onUpdateExtraImage: (id: string, patch: Partial<ExtraImageItem>) => void;
  onDeleteExtraImage: (id: string) => void;
  onPromoteExtraImageToMain: (id: string) => void;
  decorShapes: DecorShapeItem[];
  activeDecorShapeId: string | null;
  onSelectDecorShape: (id: string | null) => void;
  onAddDecorShape: (type: DecorShapeType) => void;
  onUpdateDecorShape: (id: string, patch: Partial<DecorShapeItem>) => void;
  onDeleteDecorShape: (id: string) => void;
  socialIcons: SocialIconItem[];
  activeSocialIconId: string | null;
  onSelectSocialIcon: (id: string | null) => void;
  onAddSocialIcon: (platform: SocialPlatform) => void;
  onUpdateSocialIcon: (id: string, patch: Partial<SocialIconItem>) => void;
  onDeleteSocialIcon: (id: string) => void;
  onOpenSocialIconsTab?: () => void;
  resolvedLayerOrder: LayerId[];
  selectedLayerId: LayerId;
  onSelectLayer: (id: LayerId) => void;
  layerVisibility: Record<string, boolean>;
  onToggleLayerVisibility: (id: LayerId) => void;
  layerOpacity: Record<string, number>;
  onChangeLayerOpacity: (id: LayerId, value: number) => void;
  layerLocks: Record<string, boolean>;
  onToggleLayerLock: (id: LayerId) => void;
  onMoveLayerStep: (id: LayerId, direction: 'up' | 'down') => void;
  onResetLayers: () => void;
  exportFormat: ExportFormat;
  onChangeExportFormat: (format: ExportFormat) => void;
  exportResolution: ExportResolution;
  onChangeExportResolution: (resolution: ExportResolution) => void;
  exportQuality: number;
  onChangeExportQuality: (quality: number) => void;
  onDownload: () => void;
  onCopyImage: () => void;
  isDownloading: boolean;
  downloadProgress: number;
  downloadStage: string;
  downloadDone: boolean;
  copyDone: boolean;
  onCommitHistory: () => void;
}

export function InspectorPanel(props: InspectorPanelProps) {
  const {
    activeTab,
    activeTemplate,
    customTemplates,
    favoriteTemplateIds,
    downloadCounts = {},
    onToggleFavoriteTemplate,
    defaultPhotoImg,
    onSelectTemplate,
    headline,
    onChangeHeadline,
    highlights,
    onAddHighlight,
    onRemoveHighlight,
    onClearHighlights,
    lineMode,
    onChangeLineMode,
    headlineAlign,
    onChangeHeadlineAlign,
    headlineBold,
    onChangeHeadlineBold,
    headlineItalic,
    onChangeHeadlineItalic,
    headlineStrokeWidth,
    onChangeHeadlineStrokeWidth,
    headlineStrokeColor,
    onChangeHeadlineStrokeColor,
    fonts,
    fontId,
    onChangeFontId,
    onTriggerFontUpload,
    fontSizePercent,
    onChangeFontSizePercent,
    lineGapPercent,
    onChangeLineGapPercent,
    textOffsetX,
    textOffsetY,
    onChangeTextOffset,
    hasMovedAnyText = false,
    onResetAllTextPositions,
    textShadow,
    onChangeTextShadow,
    textColor,
    onChangeTextColor,
    highlightColor,
    onChangeHighlightColor,
    onResetStyleAll,
    onResetFullDesign,
    websiteUrl,
    onChangeWebsiteUrl,
    dateText,
    onChangeDateText,
    kickerText,
    onChangeKickerText,
    footerCtaText,
    onChangeFooterCtaText,
    palette,
    onUpdatePalette,
    quoteSettings,
    onUpdateQuoteSetting,
    onResetQuoteSettings,
    subheading,
    onUpdateSubheading,
    photoSrc,
    photoDeleted,
    photoZoom,
    onChangePhotoZoom,
    photoPanX,
    onChangePhotoPanX,
    photoPanY,
    onChangePhotoPanY,
    photoRotation,
    onChangePhotoRotation,
    photoCrop,
    onOpenCropModal,
    onClearPhotoCrop,
    onTriggerPhotoUpload,
    onDeletePhoto,
    onResetPhoto,
    photoBrightness,
    onChangePhotoBrightness,
    photoContrast,
    onChangePhotoContrast,
    photoSaturation,
    onChangePhotoSaturation,
    photoBorderWidth,
    onChangePhotoBorderWidth,
    photoBorderColor,
    onChangePhotoBorderColor,
    photoCornerRadius,
    onChangePhotoCornerRadius,
    onResetPhotoAdjustments,
    backgroundImageSrc,
    onTriggerBackgroundUpload,
    onClearBackgroundImage,
    backgroundColorOverride,
    onChangeBackgroundColorOverride,
    backgroundGradient,
    onUpdateBackgroundGradient,
    logoSettings,
    onUpdateLogoSettings,
    onTriggerLogoUpload,
    onResetLogo,
    watermark,
    onUpdateWatermark,
    customTexts,
    activeCustomTextId,
    onSelectCustomText,
    onAddCustomText,
    onUpdateCustomText,
    onDeleteCustomText,
    extraImages,
    onTriggerAddExtraImage,
    onUpdateExtraImage,
    onDeleteExtraImage,
    onPromoteExtraImageToMain,
    decorShapes,
    activeDecorShapeId,
    onSelectDecorShape,
    onAddDecorShape,
    onUpdateDecorShape,
    onDeleteDecorShape,
    socialIcons,
    activeSocialIconId,
    onSelectSocialIcon,
    onAddSocialIcon,
    onUpdateSocialIcon,
    onDeleteSocialIcon,
    onOpenSocialIconsTab,
    resolvedLayerOrder,
    selectedLayerId,
    onSelectLayer,
    layerVisibility,
    onToggleLayerVisibility,
    layerOpacity,
    onChangeLayerOpacity,
    layerLocks,
    onToggleLayerLock,
    onMoveLayerStep,
    onResetLayers,
    exportFormat,
    onChangeExportFormat,
    exportResolution,
    onChangeExportResolution,
    exportQuality,
    onChangeExportQuality,
    onDownload,
    onCopyImage,
    isDownloading,
    downloadProgress,
    downloadStage,
    downloadDone,
    copyDone,
    onCommitHistory,
  } = props;

  const headlineInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [tplCategory, setTplCategory] = useState('সব');
  const [tplSearch, setTplSearch] = useState('');
  const [tplVisibleCount, setTplVisibleCount] = useState(20);
  const [highlightMode, setHighlightMode] = useState<'default' | 'yellow-brush' | 'red-brush' | 'black-brush' | 'red-ribbon'>('default');

  const isQuote = isQuoteTemplate(activeTemplate.styleType);
  const isQaSplit = activeTemplate.styleType === 'quote-qa-split';
  const isGlassRating = activeTemplate.styleType === 'quote-dark-glass-rating';

  const favoriteSet = useMemo(() => new Set(favoriteTemplateIds), [favoriteTemplateIds]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...CARD_TEMPLATES],
    [customTemplates],
  );

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (tplCategory === '__favorites__') {
        if (!favoriteSet.has(t.id)) return false;
      } else if (tplCategory !== 'সব' && t.category !== tplCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        getCategoryLabel(t.category).toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [allTemplates, tplCategory, tplSearch, favoriteSet]);

  const getHighlightStyleOptions = () => {
    if (highlightMode === 'yellow-brush') {
      return { bgColor: '#fde047', textColor: '#111827', style: 'brush' as const };
    }
    if (highlightMode === 'red-brush') {
      return { bgColor: '#dc2626', textColor: '#ffffff', style: 'brush' as const };
    }
    if (highlightMode === 'black-brush') {
      return { bgColor: '#111827', textColor: '#fde047', style: 'brush' as const };
    }
    if (highlightMode === 'red-ribbon') {
      return { bgColor: '#991b1b', textColor: '#ffffff', style: 'ribbon' as const };
    }
    return undefined;
  };

  const highlightSelection = () => {
    const el = headlineInputRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (end > start) {
      const selected = headline.slice(start, end).trim();
      if (selected) {
        onCommitHistory();
        onAddHighlight(selected, start, end, getHighlightStyleOptions());
      }
    }
  };

  const headlineWords = headline
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const getLayerMeta = (id: LayerId) => {
    if (id === 'headline') {
      return {
        title: 'মূল শিরোনাম',
        subtitle: headline.trim() ? headline.trim().slice(0, 26) : 'খালি',
        icon: Type,
      };
    }
    if (id === 'subheading') {
      return {
        title: 'সাব-হেডিং',
        subtitle: subheading.text.trim() ? subheading.text.trim().slice(0, 24) : 'যোগ করা হয়নি',
        icon: Type,
      };
    }
    if (id === 'date-badge') {
      return {
        title: 'তারিখ ও ব্যাজ',
        subtitle: kickerText.trim() || dateText.trim() || 'ডিফল্ট তারিখ',
        icon: Calendar,
      };
    }
    if (id === 'author') {
      return {
        title: 'লেখক ও পরিচিতি',
        subtitle: quoteSettings.authorName.trim() || quoteSettings.authorTitle.trim() || 'লেখকের নাম',
        icon: User,
      };
    }
    if (id === 'footer') {
      return {
        title: 'ফুটার ও ওয়েবসাইট',
        subtitle: footerCtaText.trim() || websiteUrl.trim() || 'কার্ডের নিচের অংশ',
        icon: PanelBottom,
      };
    }
    if (id === 'logo') {
      return {
        title: 'লোগো ও ব্র্যান্ড',
        subtitle: logoSettings.dataUrl ? 'কাস্টম লোগো' : logoSettings.hideDefaultBrand ? 'লুকানো' : 'ডিফল্ট ব্যাজ',
        icon: BadgeCheck,
      };
    }
    if (id === 'photo') {
      return {
        title: 'মূল ছবি',
        subtitle: photoDeleted ? 'মুছে ফেলা হয়েছে' : `জুম ${toBengaliNumber(Math.round(photoZoom * 100))}%`,
        icon: ImageIcon,
      };
    }
    if (id === 'frame') {
      return {
        title: isQuote ? 'উক্তির ডিজাইন, আইকন ও রং' : 'কার্ড ফ্রেম ও রং',
        subtitle: activeTemplate.name,
        icon: Shapes,
      };
    }
    if (id.startsWith('text:')) {
      const t = customTexts.find((item) => item.id === id.slice(5));
      return {
        title: t?.text.trim() ? t.text.trim().slice(0, 22) : 'ফ্রি টেক্সট',
        subtitle: `সাইজ ${toBengaliNumber(t?.fontSize ?? 34)}px`,
        icon: PenTool,
      };
    }
    if (id.startsWith('image:')) {
      const img = extraImages.find((item) => item.id === id.slice(6));
      return {
        title: img?.name || 'অতিরিক্ত ছবি',
        subtitle: `প্রস্থ ${toBengaliNumber(Math.round(img?.widthPercent ?? 36))}%`,
        icon: ImageIcon,
      };
    }
    if (id.startsWith('shape:')) {
      const sh = decorShapes.find((item) => item.id === id.slice(6));
      return {
        title: sh?.name || 'শেপ / অলংকরণ',
        subtitle: `প্রস্থ ${toBengaliNumber(Math.round(sh?.widthPercent ?? 20))}%`,
        icon: Shapes,
      };
    }
    if (id.startsWith('social:')) {
      const iconItem = socialIcons.find((item) => item.id === id.slice(7));
      const preset = SOCIAL_ICON_PRESETS.find((p) => p.platform === iconItem?.platform);
      return {
        title: `সোশাল আইকন: ${preset?.label || 'আইকন'}`,
        subtitle: iconItem?.label.trim() || `সাইজ ${toBengaliNumber(Math.round(iconItem?.sizePercent ?? 9))}%`,
        icon: Share2,
      };
    }
    return { title: id, subtitle: '', icon: Layers };
  };

  const inputClass =
    'w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] text-[#0F172A] outline-none transition-colors focus:border-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100';
  const sectionClass =
    'space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#1F2937] dark:bg-[#0B0F19]';
  const chipClass =
    'cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all';

  const gradColors = backgroundGradient?.colors?.length >= 2
    ? backgroundGradient.colors
    : [palette.bgPrimary, palette.bgSecondary];

  const renderGradientControls = () => (
    <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-white/75 p-2.5 dark:border-[#1F2937] dark:bg-[#111827]/70">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
          <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
          <span>কালার গ্রেডিয়েন্ট (Color Gradient)</span>
        </div>
        <div className="flex items-center gap-1.5">
          {backgroundGradient.enabled && (
            <button
              type="button"
              onClick={() => {
                onCommitHistory();
                onUpdateBackgroundGradient({
                  ...DEFAULT_BACKGROUND_GRADIENT,
                  enabled: false,
                  colors: [activeTemplate.palette.bgPrimary, activeTemplate.palette.bgSecondary],
                });
              }}
              className="cursor-pointer text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
            >
              রিসেট
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={backgroundGradient.enabled}
            onClick={() => {
              onCommitHistory();
              onUpdateBackgroundGradient({ enabled: !backgroundGradient.enabled });
            }}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              backgroundGradient.enabled
                ? 'bg-[#4F46E5] text-white'
                : 'border border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-300'
            }`}
          >
            {backgroundGradient.enabled ? 'চালু' : 'বন্ধ'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {BACKGROUND_GRADIENT_PRESETS.map((preset) => {
          const cssBg =
            preset.type === 'radial'
              ? `radial-gradient(circle at 50% 40%, ${preset.colors.join(', ')})`
              : `linear-gradient(${preset.angle}deg, ${preset.colors.join(', ')})`;
          const active = backgroundGradient.enabled && backgroundGradient.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.label}
              onClick={() => {
                onCommitHistory();
                onUpdateBackgroundGradient({
                  enabled: true,
                  type: preset.type,
                  angle: preset.angle,
                  colors: [...preset.colors],
                  presetId: preset.id,
                });
              }}
              className={`group relative h-8 cursor-pointer overflow-hidden rounded-lg border transition-all ${
                active
                  ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/40'
                  : 'border-black/10 hover:scale-[1.03] dark:border-white/15'
              }`}
              style={{ background: cssBg }}
            >
              <span className="sr-only">{preset.label}</span>
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/45 px-1 py-0.5 text-[8.5px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {preset.label}
              </span>
            </button>
          );
        })}
      </div>

      {backgroundGradient.enabled && (
        <div className="space-y-2 border-t border-[#E5E7EB] pt-2 dark:border-[#1F2937]">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'linear', label: 'লিনিয়ার (Linear)' },
                { id: 'radial', label: 'রেডিয়াল (Radial)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onUpdateBackgroundGradient({ type: opt.id, presetId: undefined });
                }}
                className={`${chipClass} ${
                  backgroundGradient.type === opt.id
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {backgroundGradient.type === 'linear' && (
            <SliderControl
              label="গ্রেডিয়েন্ট অ্যাঙ্গেল"
              value={backgroundGradient.angle ?? 135}
              min={0}
              max={360}
              suffix="°"
              onCommit={onCommitHistory}
              onChange={(angle) => onUpdateBackgroundGradient({ angle, presetId: undefined })}
              onReset={() => onUpdateBackgroundGradient({ angle: 135 })}
            />
          )}

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <ColorSwatch
              label="প্রথম রঙ"
              value={gradColors[0]}
              onCommit={onCommitHistory}
              onChange={(col) => {
                const next = [...gradColors];
                next[0] = col;
                onUpdateBackgroundGradient({ colors: next, presetId: undefined });
              }}
            />
            <ColorSwatch
              label="দ্বিতীয় রঙ"
              value={gradColors[1]}
              onCommit={onCommitHistory}
              onChange={(col) => {
                const next = [...gradColors];
                next[1] = col;
                onUpdateBackgroundGradient({ colors: next, presetId: undefined });
              }}
            />
            {gradColors.length >= 3 && (
              <ColorSwatch
                label="তৃতীয় রঙ"
                value={gradColors[2]}
                onCommit={onCommitHistory}
                onChange={(col) => {
                  const next = [...gradColors];
                  next[2] = col;
                  onUpdateBackgroundGradient({ colors: next, presetId: undefined });
                }}
              />
            )}
            <button
              type="button"
              onClick={() => {
                onCommitHistory();
                if (gradColors.length >= 3) {
                  onUpdateBackgroundGradient({ colors: gradColors.slice(0, 2), presetId: undefined });
                } else {
                  onUpdateBackgroundGradient({
                    colors: [...gradColors, palette.accent || '#f59e0b'],
                    presetId: undefined,
                  });
                }
              }}
              className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#4F46E5] hover:border-[#4F46E5] dark:border-[#334155] dark:bg-[#0B0F19] dark:text-indigo-300"
            >
              {gradColors.length >= 3 ? '− ৩য় রঙ সরান' : '+ ৩য় রঙ যোগ করুন'}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3.5 pb-6">
      {activeTab === 'text' && (
        <>
          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Type className="h-4 w-4 text-[#4F46E5]" />
                <span>{isQuote ? 'মূল উক্তি / শিরোনাম' : 'মূল শিরোনাম'}</span>
              </div>
              <button
                type="button"
                onClick={highlightSelection}
                title="টেক্সট সিলেক্ট করে ক্লিক করুন"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#EEF2FF] px-2 py-1 text-[11px] font-semibold text-[#4F46E5] transition-colors hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                <Highlighter className="h-3 w-3" />
                <span>হাইলাইট করুন</span>
              </button>
            </div>

            <textarea
              ref={headlineInputRef}
              rows={4}
              value={headline}
              onFocus={onCommitHistory}
              onChange={(e) => onChangeHeadline(e.target.value)}
              placeholder="এখানে আপনার উক্তি বা শিরোনাম লিখুন..."
              className={`${inputClass} resize-y leading-relaxed`}
            />

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                হাইলাইট ধরন (ব্রাশ / রিবন / সাধারণ)
              </span>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    { id: 'default', label: 'সাধারণ', swatch: highlightColor },
                    { id: 'yellow-brush', label: 'হলুদ ব্রাশ', swatch: '#fde047' },
                    { id: 'red-brush', label: 'লাল ব্রাশ', swatch: '#dc2626' },
                    { id: 'black-brush', label: 'কালো ব্রাশ', swatch: '#111827' },
                    { id: 'red-ribbon', label: 'রিবন', swatch: '#991b1b' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setHighlightMode(mode.id)}
                    className={`flex cursor-pointer items-center justify-center gap-1 rounded-md border px-1 py-1 text-[10.5px] font-semibold transition-all ${
                      highlightMode === mode.id
                        ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: mode.swatch }}
                    />
                    <span className="truncate">{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {headlineWords.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                    শব্দে ক্লিক করে হাইলাইট টগল করুন
                  </span>
                  {highlights.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onCommitHistory();
                        onClearHighlights();
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      সব মুছুন
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1">
                  {headlineWords.slice(0, 28).map((word, idx) => {
                    const match = highlights.find((h) => h.text === word);
                    return (
                      <button
                        key={`${word}-${idx}`}
                        type="button"
                        onClick={() => {
                          onCommitHistory();
                          if (match) {
                            onRemoveHighlight(match.id);
                          } else {
                            const start = headline.indexOf(word);
                            onAddHighlight(
                              word,
                              start >= 0 ? start : 0,
                              start >= 0 ? start + word.length : word.length,
                              getHighlightStyleOptions(),
                            );
                          }
                        }}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                          match
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#4F46E5]/50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {highlights.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-2 dark:border-[#1F2937]">
                {highlights.map((h) => (
                  <span
                    key={h.id}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11.5px] font-semibold text-[#4338CA] dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                  >
                    {(h.bgColor || h.textColor) && (
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: h.bgColor || h.textColor }}
                      />
                    )}
                    <span>{h.text}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onCommitHistory();
                        onRemoveHighlight(h.id);
                      }}
                      aria-label={`${h.text} হাইলাইট সরান`}
                      className="cursor-pointer rounded hover:bg-indigo-200/60 dark:hover:bg-indigo-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div
            className={`${sectionClass} ${
              selectedLayerId === 'footer' || selectedLayerId === 'date-badge'
                ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]/30'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Calendar className="h-4 w-4 text-[#4F46E5]" />
                <span>ক্যাটাগরি, তারিখ ও ফুটার বার্তা</span>
              </div>
              {onOpenSocialIconsTab && (
                <button
                  type="button"
                  onClick={onOpenSocialIconsTab}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#EEF2FF] px-2 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <Share2 className="h-3 w-3" />
                  <span>সোশাল আইকন</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  ক্যাটাগরি / ব্যাজ
                </label>
                <input
                  type="text"
                  value={kickerText}
                  onFocus={onCommitHistory}
                  onChange={(e) => onChangeKickerText(e.target.value)}
                  placeholder="ব্রেকিং নিউজ"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  তারিখ
                </label>
                <input
                  type="text"
                  value={dateText}
                  onFocus={onCommitHistory}
                  onChange={(e) => onChangeDateText(e.target.value)}
                  placeholder="আজকের তারিখ"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  ফুটার বার্তা
                </label>
                <input
                  type="text"
                  value={footerCtaText}
                  onFocus={onCommitHistory}
                  onChange={(e) => onChangeFooterCtaText(e.target.value)}
                  placeholder="বিস্তারিত কমেন্টে"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  ওয়েবসাইট / হ্যান্ডেল
                </label>
                <input
                  type="text"
                  value={websiteUrl}
                  onFocus={onCommitHistory}
                  onChange={(e) => onChangeWebsiteUrl(e.target.value)}
                  placeholder="nsphotocards.vercel.app"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {isQuote && (
            <div
              className={`${sectionClass} ${
                selectedLayerId === 'author'
                  ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]/30'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                  <User className="h-4 w-4 text-[#4F46E5]" />
                  <span>বক্তা ও কার্ডের তথ্য (বাংলা)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onResetQuoteSettings();
                  }}
                  className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>রিসেট</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                      বক্তার / লেখকের নাম
                    </label>
                    <input
                      type="text"
                      value={quoteSettings.authorName}
                      onFocus={onCommitHistory}
                      onChange={(e) => onUpdateQuoteSetting('authorName', e.target.value)}
                      placeholder="যেমন: নিশাত আহমেদ"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                      সূত্র / বই / #ট্যাগ
                    </label>
                    <input
                      type="text"
                      value={quoteSettings.sourceText}
                      onFocus={onCommitHistory}
                      onChange={(e) => onUpdateQuoteSetting('sourceText', e.target.value)}
                      placeholder="যেমন: সম্মেলন ২০২৬"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                    পদবি / পরিচিতি
                  </label>
                  <input
                    type="text"
                    value={quoteSettings.authorTitle}
                    onFocus={onCommitHistory}
                    onChange={(e) => onUpdateQuoteSetting('authorTitle', e.target.value)}
                    placeholder="যেমন: প্রধান নির্বাহী / উদ্যোক্তা"
                    className={inputClass}
                  />
                </div>

                {isGlassRating && (
                  <div>
                    <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                      রেটিং ব্যাজ
                    </label>
                    <input
                      type="text"
                      value={quoteSettings.ratingText}
                      onFocus={onCommitHistory}
                      onChange={(e) => onUpdateQuoteSetting('ratingText', e.target.value)}
                      placeholder="যেমন: ★ ৫.০"
                      className={inputClass}
                    />
                  </div>
                )}

                {isQaSplit && (
                  <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-900/40 dark:bg-amber-950/20">
                    <p className="text-[11.5px] font-bold text-amber-900 dark:text-amber-300">
                      উপরের প্রশ্ন ও প্রশ্নকারীর তথ্য
                    </p>
                    <input
                      type="text"
                      value={quoteSettings.questionText}
                      onFocus={onCommitHistory}
                      onChange={(e) => onUpdateQuoteSetting('questionText', e.target.value)}
                      placeholder="আপনার সেরা পরামর্শ কী?"
                      className={inputClass}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={quoteSettings.questionAuthor}
                        onFocus={onCommitHistory}
                        onChange={(e) => onUpdateQuoteSetting('questionAuthor', e.target.value)}
                        placeholder="প্রশ্নকারীর নাম"
                        className={inputClass}
                      />
                      <input
                        type="text"
                        value={quoteSettings.questionMeta}
                        onFocus={onCommitHistory}
                        onChange={(e) => onUpdateQuoteSetting('questionMeta', e.target.value)}
                        placeholder="তারিখ / সৌজন্যে"
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={sectionClass}>
            <div className="text-[13px] font-bold text-[#0F172A] dark:text-slate-100">সাব-হেডিং (ঐচ্ছিক)</div>
            <textarea
              rows={2}
              value={subheading.text}
              onFocus={onCommitHistory}
              onChange={(e) => onUpdateSubheading({ text: e.target.value })}
              placeholder="শিরোনামের নিচে অতিরিক্ত লাইন যোগ করতে চাইলে লিখুন..."
              className={`${inputClass} resize-none`}
            />
            {subheading.text.trim() && (
              <div className="space-y-2.5 pt-1">
                <SliderControl
                  label="সাব-হেডিং সাইজ"
                  value={subheading.fontSizePercent}
                  min={60}
                  max={180}
                  suffix="%"
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdateSubheading({ fontSizePercent: v })}
                  onReset={() => onUpdateSubheading({ fontSizePercent: 100 })}
                />
                <ColorSwatch
                  label="সাব-হেডিং রঙ"
                  value={subheading.color}
                  onCommit={onCommitHistory}
                  onChange={(color) => onUpdateSubheading({ color })}
                />
              </div>
            )}
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <PenTool className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>ফ্রি টেক্সট লেয়ার</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onAddCustomText();
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#4F46E5] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#4338CA]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>যোগ করুন</span>
              </button>
            </div>

            {customTexts.length === 0 ? (
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                উপরের “যোগ করুন” বা ক্যানভাসের “পেন্সিল” টুলে ক্লিক করে যেকোনো জায়গায় টেক্সট বসান।
              </p>
            ) : (
              <div className="space-y-2">
                {customTexts.map((item) => {
                  const selected = activeCustomTextId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectCustomText(item.id)}
                      className={`space-y-2 rounded-lg border p-2.5 transition-colors ${
                        selected
                          ? 'border-[#4F46E5] bg-white dark:bg-[#111827]'
                          : 'border-[#E5E7EB] bg-white/70 dark:border-[#1F2937] dark:bg-[#111827]/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={item.text}
                          onFocus={onCommitHistory}
                          onChange={(e) => onUpdateCustomText(item.id, { text: e.target.value })}
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCommitHistory();
                            onDeleteCustomText(item.id);
                          }}
                          aria-label="টেক্সট মুছুন"
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={item.fontId || fontId}
                          onChange={(e) => {
                            onCommitHistory();
                            onUpdateCustomText(item.id, { fontId: e.target.value });
                          }}
                          className={inputClass}
                        >
                          {fonts.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>

                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'left', icon: TextAlignStart, label: 'বামে' },
                              { id: 'center', icon: TextAlignCenter, label: 'মাঝে' },
                              { id: 'right', icon: TextAlignEnd, label: 'ডানে' },
                            ] as const
                          ).map((a) => {
                            const Icon = a.icon;
                            const activeAlign = (item.align ?? 'center') === a.id;
                            return (
                              <button
                                key={a.id}
                                type="button"
                                title={a.label}
                                onClick={() => {
                                  onCommitHistory();
                                  onUpdateCustomText(item.id, { align: a.id });
                                }}
                                className={`flex cursor-pointer items-center justify-center rounded-lg border py-1.5 transition-colors ${
                                  activeAlign
                                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                                    : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <SliderControl
                        label="সাইজ"
                        value={item.fontSize}
                        min={16}
                        max={96}
                        suffix="px"
                        onCommit={onCommitHistory}
                        onChange={(v) => onUpdateCustomText(item.id, { fontSize: v })}
                      />

                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onCommitHistory();
                            onUpdateCustomText(item.id, { bold: !(item.bold ?? true) });
                          }}
                          className={`flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition-colors ${
                            item.bold !== false
                              ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                              : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                          }`}
                        >
                          <Bold className="h-3.5 w-3.5" />
                          <span>Bold</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCommitHistory();
                            onUpdateCustomText(item.id, { italic: !item.italic });
                          }}
                          className={`flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition-colors ${
                            item.italic
                              ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                              : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                          }`}
                        >
                          <Italic className="h-3.5 w-3.5" />
                          <span>Italic</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCommitHistory();
                            onUpdateCustomText(item.id, { shadow: !(item.shadow ?? !item.bgColor) });
                          }}
                          className={`flex h-8 cursor-pointer items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
                            item.shadow === true || (item.shadow !== false && !item.bgColor)
                              ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                          }`}
                        >
                          শ্যাডো
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <ColorSwatch
                          label="টেক্সট"
                          value={item.color}
                          onCommit={onCommitHistory}
                          onChange={(color) => onUpdateCustomText(item.id, { color })}
                        />
                        <ColorSwatch
                          label="ব্যাকগ্রাউন্ড"
                          value={item.bgColor || '#ffffff'}
                          onCommit={onCommitHistory}
                          onChange={(bgColor) => onUpdateCustomText(item.id, { bgColor })}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <SliderControl
                          label="আউটলাইন"
                          value={item.strokeWidth ?? 0}
                          min={0}
                          max={12}
                          suffix="px"
                          onCommit={onCommitHistory}
                          onChange={(strokeWidth) => onUpdateCustomText(item.id, { strokeWidth })}
                        />
                        <ColorSwatch
                          label="আউটলাইন রং"
                          value={item.strokeColor || '#000000'}
                          onCommit={onCommitHistory}
                          onChange={(strokeColor) => onUpdateCustomText(item.id, { strokeColor })}
                        />
                      </div>

                      {item.bgColor && (
                        <button
                          type="button"
                          onClick={() => onUpdateCustomText(item.id, { bgColor: '' })}
                          className="cursor-pointer text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
                        >
                          ব্যাকগ্রাউন্ড স্বচ্ছ করুন
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'layers' && (
        <div className={sectionClass}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
              <Layers className="h-4 w-4 text-[#4F46E5]" />
              <span>লেয়ার ম্যানেজার</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onCommitHistory();
                onResetLayers();
              }}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {[...resolvedLayerOrder].reverse().map((id, revIdx, arr) => {
              const meta = getLayerMeta(id);
              const Icon = meta.icon;
              const selected = selectedLayerId === id;
              const visible = layerVisibility[id] !== false;
              const locked = !!layerLocks[id];
              const opacity = layerOpacity[id] ?? 100;
              const removable =
                id.startsWith('text:') ||
                id.startsWith('image:') ||
                id.startsWith('shape:') ||
                id.startsWith('social:');

              return (
                <div
                  key={id}
                  onClick={() => onSelectLayer(id)}
                  className={`cursor-pointer rounded-xl border p-2.5 transition-all ${
                    selected
                      ? 'border-[#4F46E5] bg-white shadow-xs dark:bg-[#111827]'
                      : 'border-[#E5E7EB] bg-white/75 hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827]/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/70 dark:text-indigo-300'
                            : 'bg-slate-100 text-[#64748B] dark:bg-gray-800 dark:text-slate-400'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                          {meta.title}
                        </div>
                        <div className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
                          {meta.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={revIdx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveLayerStep(id, 'up');
                        }}
                        title="সামনে আনুন (উপরে তুলুন)"
                        aria-label="সামনে আনুন"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-gray-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={revIdx === arr.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveLayerStep(id, 'down');
                        }}
                        title="পিছনে পাঠান (নিচে নামান)"
                        aria-label="পিছনে পাঠান"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-gray-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLayerVisibility(id);
                        }}
                        title={visible ? 'লুকান' : 'দেখান'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded ${
                          visible
                            ? 'text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-gray-800'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-gray-800'
                        }`}
                      >
                        {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLayerLock(id);
                        }}
                        title={locked ? 'আনলক করুন' : 'লক করুন'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded ${
                          locked
                            ? 'text-amber-600 hover:bg-amber-50 dark:text-amber-400'
                            : 'text-[#64748B] hover:bg-slate-100 dark:hover:bg-gray-800'
                        }`}
                      >
                        {locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                      </button>
                      {removable && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCommitHistory();
                            if (id.startsWith('text:')) onDeleteCustomText(id.slice(5));
                            if (id.startsWith('image:')) onDeleteExtraImage(id.slice(6));
                            if (id.startsWith('shape:')) onDeleteDecorShape(id.slice(6));
                            if (id.startsWith('social:')) onDeleteSocialIcon(id.slice(7));
                          }}
                          title="মুছুন"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {selected && (
                    <div className="mt-2.5 space-y-2 border-t border-[#E5E7EB] pt-2.5 dark:border-[#1F2937]">
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={revIdx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLayerStep(id, 'up');
                          }}
                          className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-40 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200"
                        >
                          <ArrowUp className="h-3 w-3" />
                          <span>সামনে আনুন</span>
                        </button>
                        <button
                          type="button"
                          disabled={revIdx === arr.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLayerStep(id, 'down');
                          }}
                          className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-40 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200"
                        >
                          <ArrowDown className="h-3 w-3" />
                          <span>পিছনে পাঠান</span>
                        </button>
                      </div>
                      <SliderControl
                        label="অপাসিটি (স্বচ্ছতা)"
                        value={opacity}
                        min={0}
                        max={100}
                        suffix="%"
                        onCommit={onCommitHistory}
                        onChange={(v) => onChangeLayerOpacity(id, v)}
                        onReset={() => onChangeLayerOpacity(id, 100)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'style' && (
        <>
          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Type className="h-4 w-4 text-[#4F46E5]" />
                <span>ফন্ট ও টাইপোগ্রাফি</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onResetStyleAll();
                }}
                className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>স্টাইল রিসেট</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  ফন্ট নির্বাচন করুন
                </label>
                <button
                  type="button"
                  onClick={onTriggerFontUpload}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
                >
                  <Upload className="h-3 w-3" />
                  <span>কাস্টম ফন্ট</span>
                </button>
              </div>
              <select
                value={fontId}
                onChange={(e) => {
                  onCommitHistory();
                  onChangeFontId(e.target.value);
                }}
                className={inputClass}
              >
                {fonts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  লাইন মোড
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'auto', label: 'অটো' },
                      { id: 'one', label: '১ লাইন' },
                      { id: 'two', label: '২ লাইন' },
                    ] as Array<{ id: LineMode; label: string }>
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        onCommitHistory();
                        onChangeLineMode(mode.id);
                      }}
                      className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold transition-colors ${
                        lineMode === mode.id
                          ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  অ্যালাইনমেন্ট
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'left', icon: TextAlignStart, label: 'বামে' },
                      { id: 'center', icon: TextAlignCenter, label: 'মাঝে' },
                      { id: 'right', icon: TextAlignEnd, label: 'ডানে' },
                    ] as Array<{ id: HeadlineAlign; icon: typeof TextAlignStart; label: string }>
                  ).map((align) => {
                    const Icon = align.icon;
                    return (
                      <button
                        key={align.id}
                        type="button"
                        title={align.label}
                        onClick={() => {
                          onCommitHistory();
                          onChangeHeadlineAlign(align.id);
                        }}
                        className={`flex cursor-pointer items-center justify-center rounded-lg border py-1.5 transition-colors ${
                          headlineAlign === align.id
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <SliderControl
              label="ফন্ট সাইজ"
              value={fontSizePercent}
              min={50}
              max={160}
              suffix="%"
              onCommit={onCommitHistory}
              onChange={onChangeFontSizePercent}
              onReset={() => onChangeFontSizePercent(100)}
            />

            <SliderControl
              label="লাইন গ্যাপ"
              value={lineGapPercent}
              min={60}
              max={150}
              suffix="%"
              onCommit={onCommitHistory}
              onChange={onChangeLineGapPercent}
              onReset={() => onChangeLineGapPercent(92)}
            />

            <div className="grid grid-cols-2 gap-2">
              <SliderControl
                label="ডানে-বামে"
                value={Math.round(textOffsetX * 100)}
                min={-35}
                max={35}
                suffix="%"
                onCommit={onCommitHistory}
                onChange={(v) => onChangeTextOffset(v / 100, textOffsetY)}
                onReset={() => onChangeTextOffset(0, textOffsetY)}
              />
              <SliderControl
                label="উপরে-নিচে"
                value={Math.round(textOffsetY * 100)}
                min={-35}
                max={35}
                suffix="%"
                onCommit={onCommitHistory}
                onChange={(v) => onChangeTextOffset(textOffsetX, v / 100)}
                onReset={() => onChangeTextOffset(textOffsetX, 0)}
              />
            </div>

            {onResetAllTextPositions && (
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onResetAllTextPositions();
                }}
                className={`${chipClass} flex w-full items-center justify-center gap-1.5 ${
                  hasMovedAnyText
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300'
                    : 'border-[#E5E7EB] bg-white text-[#64748B] hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-400'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>সব টেক্সটের অবস্থান রিসেট করুন</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onChangeHeadlineBold(!(headlineBold ?? true));
                }}
                className={`${chipClass} flex items-center justify-center gap-1.5 ${
                  headlineBold === true
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                    : headlineBold === false
                      ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                      : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                }`}
              >
                <Bold className="h-3.5 w-3.5" />
                <span>বোল্ড (Bold)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onChangeHeadlineItalic(!headlineItalic);
                }}
                className={`${chipClass} flex items-center justify-center gap-1.5 ${
                  headlineItalic
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#475569] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                }`}
              >
                <Italic className="h-3.5 w-3.5" />
                <span>ইটালিক (Italic)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <ColorSwatch label="উক্তির রঙ" value={textColor} onCommit={onCommitHistory} onChange={onChangeTextColor} />
              <ColorSwatch
                label="হাইলাইট রঙ"
                value={highlightColor}
                onCommit={onCommitHistory}
                onChange={onChangeHighlightColor}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <SliderControl
                label="টেক্সট আউটলাইন"
                value={headlineStrokeWidth}
                min={0}
                max={12}
                suffix="px"
                onCommit={onCommitHistory}
                onChange={onChangeHeadlineStrokeWidth}
                onReset={() => onChangeHeadlineStrokeWidth(0)}
              />
              <ColorSwatch
                label="আউটলাইন রঙ"
                value={headlineStrokeColor}
                onCommit={onCommitHistory}
                onChange={onChangeHeadlineStrokeColor}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onCommitHistory();
                onChangeTextShadow(!textShadow);
              }}
              className={`${chipClass} flex w-full items-center justify-between ${
                textShadow
                  ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
              }`}
            >
              <span>টেক্সট শ্যাডো (ছায়া)</span>
              <span>{textShadow ? 'চালু' : 'বন্ধ'}</span>
            </button>
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Share2 className="h-4 w-4 text-[#4F46E5]" />
                <span>সোশাল আইকন</span>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[#64748B] dark:text-slate-400">
                {toBengaliNumber(socialIcons.length)}টি
              </span>
            </div>

            <p className="text-[11.5px] leading-relaxed text-[#64748B] dark:text-slate-400">
              ফেইসবুক, টিকটক বা অন্যান্য আইকন আলাদাভাবে যোগ করুন এবং কার্ডের যেকোনো স্থানে টেনে বসান।
            </p>

            <div className="flex flex-wrap gap-1.5">
              {SOCIAL_ICON_PRESETS.map((preset) => (
                <button
                  key={preset.platform}
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onAddSocialIcon(preset.platform);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0F172A] transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: preset.brandBg }}
                  />
                  <span>{preset.label}</span>
                  <Plus className="h-3 w-3 text-[#4F46E5]" />
                </button>
              ))}
            </div>

            {socialIcons.length > 0 && (
              <div className="space-y-2 pt-1">
                {socialIcons.map((item) => {
                  const preset = SOCIAL_ICON_PRESETS.find((p) => p.platform === item.platform);
                  const selected = activeSocialIconId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectSocialIcon(item.id)}
                      className={`space-y-2 rounded-lg border p-2.5 transition-colors ${
                        selected
                          ? 'border-[#4F46E5] bg-white dark:bg-[#111827]'
                          : 'border-[#E5E7EB] bg-white/70 dark:border-[#1F2937] dark:bg-[#111827]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: preset?.brandBg || '#4F46E5' }}
                          />
                          <span className="text-[12px] font-bold text-[#0F172A] dark:text-slate-100">
                            {preset?.label || 'সোশাল আইকন'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCommitHistory();
                            onDeleteSocialIcon(item.id);
                          }}
                          aria-label="সোশাল আইকন মুছুন"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                          হ্যান্ডেল / নাম (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          value={item.label}
                          onFocus={onCommitHistory}
                          onChange={(e) => onUpdateSocialIcon(item.id, { label: e.target.value })}
                          placeholder="শুধু আইকন রাখতে খালি রাখুন"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <span className="mb-1 block text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                          আইকন স্টাইল
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { id: 'brand', label: 'ব্র্যান্ড' },
                              { id: 'mono', label: 'পিল ব্যাজ' },
                              { id: 'outline', label: 'আউটলাইন' },
                            ] as Array<{ id: SocialBadgeStyle; label: string }>
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                onCommitHistory();
                                onUpdateSocialIcon(item.id, { badgeStyle: st.id });
                              }}
                              className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-semibold transition-colors ${
                                item.badgeStyle === st.id
                                  ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                                  : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <SliderControl
                          label="সাইজ"
                          value={Math.round(item.sizePercent)}
                          min={4}
                          max={24}
                          suffix="%"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateSocialIcon(item.id, { sizePercent: v })}
                        />
                        <SliderControl
                          label="অপাসিটি"
                          value={Math.round(item.opacity)}
                          min={10}
                          max={100}
                          suffix="%"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateSocialIcon(item.id, { opacity: v })}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <ColorSwatch
                          label="আইকন ও লেখা"
                          value={item.iconColor}
                          onCommit={onCommitHistory}
                          onChange={(iconColor) => onUpdateSocialIcon(item.id, { iconColor })}
                        />
                        <ColorSwatch
                          label="ব্যাকগ্রাউন্ড"
                          value={item.bgColor}
                          onCommit={onCommitHistory}
                          onChange={(bgColor) => onUpdateSocialIcon(item.id, { bgColor })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Shapes className="h-4 w-4 text-[#4F46E5]" />
                <span>শেপ ও ডেকোরেশন যোগ করুন</span>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[#64748B] dark:text-slate-400">
                {toBengaliNumber(decorShapes.length)}টি
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DECOR_SHAPE_PRESETS.map((preset) => (
                <button
                  key={preset.type}
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onAddDecorShape(preset.type);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0F172A] transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
                >
                  <Plus className="h-3 w-3 text-[#4F46E5]" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {decorShapes.length > 0 && (
              <div className="space-y-2 pt-1">
                {decorShapes.map((shape) => {
                  const selected = activeDecorShapeId === shape.id;
                  return (
                    <div
                      key={shape.id}
                      onClick={() => onSelectDecorShape(shape.id)}
                      className={`space-y-2 rounded-lg border p-2.5 transition-colors ${
                        selected
                          ? 'border-[#4F46E5] bg-white dark:bg-[#111827]'
                          : 'border-[#E5E7EB] bg-white/70 dark:border-[#1F2937] dark:bg-[#111827]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-[#0F172A] dark:text-slate-100">
                          {shape.name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCommitHistory();
                            onDeleteDecorShape(shape.id);
                          }}
                          aria-label="শেপ মুছুন"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <ColorSwatch
                          label="রঙ"
                          value={shape.fillColor}
                          onCommit={onCommitHistory}
                          onChange={(fillColor) => onUpdateDecorShape(shape.id, { fillColor })}
                        />
                        <ColorSwatch
                          label="বর্ডার"
                          value={shape.strokeColor}
                          onCommit={onCommitHistory}
                          onChange={(strokeColor) => onUpdateDecorShape(shape.id, { strokeColor })}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <SliderControl
                          label="সাইজ (প্রস্থ)"
                          value={Math.round(shape.widthPercent)}
                          min={4}
                          max={90}
                          suffix="%"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateDecorShape(shape.id, { widthPercent: v })}
                        />
                        <SliderControl
                          label="ঘূর্ণন"
                          value={shape.rotation}
                          min={-180}
                          max={180}
                          suffix="°"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateDecorShape(shape.id, { rotation: v })}
                          onReset={() => onUpdateDecorShape(shape.id, { rotation: 0 })}
                        />
                      </div>

                      {(shape.type === 'rect' || shape.type === 'pill' || shape.type === 'line') && (
                        <SliderControl
                          label="উচ্চতা"
                          value={Math.round(shape.heightPercent)}
                          min={1}
                          max={60}
                          suffix="%"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateDecorShape(shape.id, { heightPercent: v })}
                        />
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <SliderControl
                          label="বর্ডার পুরুত্ব"
                          value={shape.strokeWidth}
                          min={0}
                          max={24}
                          suffix="px"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateDecorShape(shape.id, { strokeWidth: v })}
                        />
                        <SliderControl
                          label="অপাসিটি"
                          value={shape.opacity}
                          min={10}
                          max={100}
                          suffix="%"
                          onCommit={onCommitHistory}
                          onChange={(v) => onUpdateDecorShape(shape.id, { opacity: v })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={sectionClass}>
            {isQuote && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                    <Quote className="h-4 w-4 text-[#4F46E5]" />
                    <span>কোটেশন আইকন ও এলিমেন্ট</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={quoteSettings.showQuoteMarks}
                    onClick={() => {
                      onCommitHistory();
                      onUpdateQuoteSetting('showQuoteMarks', !quoteSettings.showQuoteMarks);
                    }}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                      quoteSettings.showQuoteMarks
                        ? 'bg-[#4F46E5] text-white'
                        : 'border border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                    }`}
                  >
                    আইকন: {quoteSettings.showQuoteMarks ? 'চালু' : 'বন্ধ'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {QUOTE_MARK_STYLES.map((st) => {
                    const active = quoteSettings.quoteMarkStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory();
                          onUpdateQuoteSetting('quoteMarkStyle', st.id);
                          onUpdateQuoteSetting('showQuoteMarks', st.id !== 'none');
                        }}
                        className={`${chipClass} ${
                          active
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#0F172A] hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                {quoteSettings.showQuoteMarks && quoteSettings.quoteMarkStyle !== 'none' && (
                  <SliderControl
                    label="কোটেশন আইকনের সাইজ"
                    value={quoteSettings.quoteMarkSizePercent}
                    min={50}
                    max={160}
                    suffix="%"
                    onCommit={onCommitHistory}
                    onChange={(v) => onUpdateQuoteSetting('quoteMarkSizePercent', v)}
                    onReset={() => onUpdateQuoteSetting('quoteMarkSizePercent', 100)}
                  />
                )}

                <div
                  className={`grid gap-2 pt-1 ${
                    activeTemplate.styleType.startsWith('tiktok-') ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      onUpdateQuoteSetting('showDecorShapes', !quoteSettings.showDecorShapes);
                    }}
                    className={`${chipClass} flex items-center justify-center gap-1.5 ${
                      quoteSettings.showDecorShapes
                        ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/40 dark:text-indigo-300'
                        : 'border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                    }`}
                  >
                    <Shapes className="h-3.5 w-3.5" />
                    <span>শেপ ও নকশা {quoteSettings.showDecorShapes ? 'চালু' : 'বন্ধ'}</span>
                  </button>
                  {!activeTemplate.styleType.startsWith('tiktok-') && (
                    <button
                      type="button"
                      onClick={() => {
                        onCommitHistory();
                        onUpdateQuoteSetting('showSocialIcons', !quoteSettings.showSocialIcons);
                      }}
                      className={`${chipClass} flex items-center justify-center gap-1.5 ${
                        quoteSettings.showSocialIcons
                          ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/40 dark:text-indigo-300'
                          : 'border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                      }`}
                    >
                      <span>সোশ্যাল আইকন {quoteSettings.showSocialIcons ? 'চালু' : 'বন্ধ'}</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {renderGradientControls()}

            <div className="pt-1">
              <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                <Palette className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>সম্পূর্ণ কালার কাস্টমাইজেশন</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <ColorSwatch
                  label="মূল ব্যাকগ্রাউন্ড"
                  value={palette.bgPrimary}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdatePalette('bgPrimary', v)}
                />
                <ColorSwatch
                  label="সেকেন্ডারি ব্যাকগ্রাউন্ড"
                  value={palette.bgSecondary}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdatePalette('bgSecondary', v)}
                />
                <ColorSwatch
                  label="কার্ড / বক্স"
                  value={quoteSettings.cardSurfaceColor}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdateQuoteSetting('cardSurfaceColor', v)}
                />
                <ColorSwatch
                  label="অ্যাক্সেন্ট / রিবন"
                  value={palette.accent}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdatePalette('accent', v)}
                />
                {isQuote && (
                  <>
                    <ColorSwatch
                      label="কোট আইকনের রঙ"
                      value={quoteSettings.quoteMarkColor}
                      onCommit={onCommitHistory}
                      onChange={(v) => onUpdateQuoteSetting('quoteMarkColor', v)}
                    />
                    <ColorSwatch
                      label="বক্তার নামের রঙ"
                      value={quoteSettings.authorNameColor}
                      onCommit={onCommitHistory}
                      onChange={(v) => onUpdateQuoteSetting('authorNameColor', v)}
                    />
                    <ColorSwatch
                      label="পদবির রঙ"
                      value={quoteSettings.authorTitleColor}
                      onCommit={onCommitHistory}
                      onChange={(v) => onUpdateQuoteSetting('authorTitleColor', v)}
                    />
                  </>
                )}
                <ColorSwatch
                  label="ব্যাজ ব্যাকগ্রাউন্ড"
                  value={palette.badgeBg}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdatePalette('badgeBg', v)}
                />
                <ColorSwatch
                  label="ফুটার / আর্ক"
                  value={palette.footerBg}
                  onCommit={onCommitHistory}
                  onChange={(v) => onUpdatePalette('footerBg', v)}
                />
              </div>
            </div>

            <div className="border-t border-[#E5E7EB] pt-2.5 dark:border-[#1F2937]">
              <button
                type="button"
                onClick={onResetFullDesign}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>সম্পূর্ণ ডিজাইন রিসেট করুন</span>
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === 'photo' && (
        <>
          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <ImageIcon className="h-4 w-4 text-[#4F46E5]" />
                <span>মূল পোর্ট্রেট ছবি</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onResetPhoto();
                }}
                className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>ডিফল্ট ছবি</span>
              </button>
            </div>

            {!photoDeleted && photoSrc && (
              <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-2 dark:border-[#1F2937] dark:bg-[#111827]">
                <img
                  src={photoSrc}
                  alt="বর্তমান পোর্ট্রেট ছবি"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg border border-slate-200 bg-slate-100 object-cover dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                    সক্রিয় ছবি {photoCrop ? '(ক্রপ করা)' : ''}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    ছবি ফ্রেমের ভেতর টেনে বা জুম করে সেট করুন (প্রতিটি টেমপ্লেটের পজিশন আলাদা থাকবে)
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onTriggerPhotoUpload}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4F46E5] px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#4338CA]"
              >
                <Upload className="h-4 w-4" />
                <span>{photoDeleted ? 'ছবি আপলোড করুন' : 'ছবি পরিবর্তন করুন'}</span>
              </button>
              {!photoDeleted && (
                <>
                  <button
                    type="button"
                    onClick={onOpenCropModal}
                    title="ছবি ক্রপ করুন"
                    className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-gray-800"
                  >
                    <Crop className="h-4 w-4 text-[#4F46E5]" />
                    <span>ক্রপ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      onDeletePhoto();
                    }}
                    title="ছবি মুছুন"
                    className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {photoCrop && !photoDeleted && (
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onClearPhotoCrop();
                }}
                className="w-full cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50/80 py-1.5 text-[11.5px] font-semibold text-[#4338CA] hover:bg-indigo-100 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300"
              >
                ক্রপ বাতিল করে পূর্ণ ছবি দেখান
              </button>
            )}

            {!photoDeleted && (
              <div className="space-y-2.5 pt-1">
                <div className="rounded-lg border border-indigo-200/70 bg-indigo-50/70 px-2.5 py-2 text-[11px] leading-relaxed font-medium text-[#4338CA] dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300">
                  টিপস: সরাসরি ছবির ওপর দুই আঙুলে পিঞ্চ করে, ছবির কোণা টেনে অথবা মাউস হুইল দিয়ে হাত দিয়েই জুম ইন/আউট করতে পারবেন।
                </div>
                <SliderControl
                  label="ছবির জুম"
                  value={Math.round(photoZoom * 100)}
                  min={35}
                  max={300}
                  suffix="%"
                  onCommit={onCommitHistory}
                  onChange={(v) => onChangePhotoZoom(Number((v / 100).toFixed(2)))}
                  onReset={() => onChangePhotoZoom(1)}
                />
                <SliderControl
                  label="ডানে-বামে প্যান"
                  value={photoPanX}
                  min={-200}
                  max={200}
                  onCommit={onCommitHistory}
                  onChange={onChangePhotoPanX}
                  onReset={() => onChangePhotoPanX(0)}
                />
                <SliderControl
                  label="উপরে-নিচে প্যান"
                  value={photoPanY}
                  min={-200}
                  max={200}
                  onCommit={onCommitHistory}
                  onChange={onChangePhotoPanY}
                  onReset={() => onChangePhotoPanY(0)}
                />
                {(photoPanX !== 0 || photoPanY !== 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      onChangePhotoPanX(0);
                      onChangePhotoPanY(0);
                    }}
                    className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[11.5px] font-semibold text-[#4F46E5] transition-colors hover:bg-indigo-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-indigo-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ছবির অবস্থান মাঝে আনুন</span>
                  </button>
                )}
                <SliderControl
                  label="ছবি ঘোরান (Rotate)"
                  value={photoRotation}
                  min={-180}
                  max={180}
                  suffix="°"
                  onCommit={onCommitHistory}
                  onChange={onChangePhotoRotation}
                  onReset={() => onChangePhotoRotation(0)}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      const next = photoRotation - 90;
                      onChangePhotoRotation(next < -180 ? next + 360 : next);
                    }}
                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-white text-[11.5px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>-৯০°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      onChangePhotoRotation(0);
                    }}
                    className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[11.5px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
                  >
                    ০° সোজা
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      const next = photoRotation + 90;
                      onChangePhotoRotation(next > 180 ? next - 360 : next);
                    }}
                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-white text-[11.5px] font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>+৯০°</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                <Sliders className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>কালার অ্যাডজাস্টমেন্ট, বর্ডার ও রাউন্ডেড</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onResetPhotoAdjustments();
                }}
                className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
              >
                <RotateCcw className="h-3 w-3" />
                <span>রিসেট</span>
              </button>
            </div>

            <SliderControl
              label="উজ্জ্বলতা (Brightness)"
              value={photoBrightness}
              min={40}
              max={180}
              suffix="%"
              onCommit={onCommitHistory}
              onChange={onChangePhotoBrightness}
              onReset={() => onChangePhotoBrightness(100)}
            />
            <SliderControl
              label="কনট্রাস্ট (Contrast)"
              value={photoContrast}
              min={40}
              max={180}
              suffix="%"
              onCommit={onCommitHistory}
              onChange={onChangePhotoContrast}
              onReset={() => onChangePhotoContrast(100)}
            />
            <SliderControl
              label="রঙের গভীরতা (Saturation)"
              value={photoSaturation}
              min={0}
              max={200}
              suffix="%"
              onCommit={onCommitHistory}
              onChange={onChangePhotoSaturation}
              onReset={() => onChangePhotoSaturation(100)}
            />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <SliderControl
                label="ছবির বর্ডার"
                value={photoBorderWidth}
                min={0}
                max={20}
                suffix="px"
                onCommit={onCommitHistory}
                onChange={onChangePhotoBorderWidth}
                onReset={() => onChangePhotoBorderWidth(0)}
              />
              <ColorSwatch
                label="বর্ডার রঙ"
                value={photoBorderColor}
                onCommit={onCommitHistory}
                onChange={onChangePhotoBorderColor}
              />
            </div>

            <SliderControl
              label="ছবির কোণা গোল (Rounded)"
              value={photoCornerRadius}
              min={0}
              max={120}
              suffix="px"
              onCommit={onCommitHistory}
              onChange={onChangePhotoCornerRadius}
              onReset={() => onChangePhotoCornerRadius(0)}
            />
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                <Palette className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>কার্ড ব্যাকগ্রাউন্ড পরিবর্তন</span>
              </div>
              {(backgroundImageSrc || backgroundColorOverride || backgroundGradient.enabled) && (
                <button
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onClearBackgroundImage();
                    onChangeBackgroundColorOverride('');
                    onUpdateBackgroundGradient({
                      ...DEFAULT_BACKGROUND_GRADIENT,
                      enabled: false,
                      colors: [activeTemplate.palette.bgPrimary, activeTemplate.palette.bgSecondary],
                    });
                  }}
                  className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  ডিফল্ট ব্যাকগ্রাউন্ড
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onTriggerBackgroundUpload}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[12px] font-semibold text-[#0F172A] hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>{backgroundImageSrc ? 'ব্যাকগ্রাউন্ড ছবি বদলান' : 'ব্যাকগ্রাউন্ড ছবি দিন'}</span>
              </button>
              {backgroundImageSrc && (
                <button
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onClearBackgroundImage();
                  }}
                  aria-label="ব্যাকগ্রাউন্ড ছবি সরান"
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <ColorSwatch
              label="সলিড ব্যাকগ্রাউন্ড রঙ"
              value={backgroundColorOverride || palette.bgPrimary}
              onCommit={onCommitHistory}
              onChange={onChangeBackgroundColorOverride}
            />

            {renderGradientControls()}
          </div>

          <div className={sectionClass}>
            <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
              <span>পোর্ট্রেট ছবির স্টাইল ও ইফেক্ট</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PHOTO_STYLE_OPTIONS.map((opt) => {
                const active = quoteSettings.photoStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onCommitHistory();
                      onUpdateQuoteSetting('photoStyle', opt.id);
                    }}
                    className={`${chipClass} ${
                      active
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#0F172A] hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {(quoteSettings.photoStyle === 'rim-glow' || quoteSettings.photoStyle === 'duotone') && (
              <ColorSwatch
                label="আউটলাইন / রিম কালার"
                value={quoteSettings.photoRimColor}
                onCommit={onCommitHistory}
                onChange={(v) => onUpdateQuoteSetting('photoRimColor', v)}
              />
            )}
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                <ImageIcon className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>অতিরিক্ত ছবি লেয়ার</span>
              </div>
              <button
                type="button"
                onClick={onTriggerAddExtraImage}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#EEF2FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#4F46E5] hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ছবি যোগ করুন</span>
              </button>
            </div>

            {extraImages.length === 0 ? (
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                ক্যানভাসে ছবি ড্রপ করে বা Ctrl+V পেস্ট করেও অতিরিক্ত ছবি যোগ করতে পারবেন।
              </p>
            ) : (
              <div className="space-y-2">
                {extraImages.map((img) => (
                  <div
                    key={img.id}
                    className="space-y-2 rounded-xl border border-[#E5E7EB] bg-white p-2.5 dark:border-[#1F2937] dark:bg-[#111827]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-md object-cover"
                        />
                        <span className="truncate text-[12px] font-semibold text-[#0F172A] dark:text-slate-100">
                          {img.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPromoteExtraImageToMain(img.id)}
                          title="মূল ছবি হিসেবে সেট করুন"
                          className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] px-2 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 dark:border-[#374151] dark:text-indigo-400"
                        >
                          <ArrowUp className="h-3 w-3" />
                          <span>মূল ছবি</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCommitHistory();
                            onDeleteExtraImage(img.id);
                          }}
                          aria-label="মুছুন"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <SliderControl
                      label="প্রস্থ"
                      value={Math.round(img.widthPercent)}
                      min={10}
                      max={100}
                      suffix="%"
                      onCommit={onCommitHistory}
                      onChange={(v) => onUpdateExtraImage(img.id, { widthPercent: v })}
                    />
                    <SliderControl
                      label="কোণা গোল (Radius)"
                      value={img.borderRadius}
                      min={0}
                      max={120}
                      suffix="px"
                      onCommit={onCommitHistory}
                      onChange={(v) => onUpdateExtraImage(img.id, { borderRadius: v })}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <SliderControl
                        label="বর্ডার"
                        value={img.borderWidth ?? 0}
                        min={0}
                        max={16}
                        suffix="px"
                        onCommit={onCommitHistory}
                        onChange={(v) => onUpdateExtraImage(img.id, { borderWidth: v })}
                      />
                      <ColorSwatch
                        label="বর্ডার রঙ"
                        value={img.borderColor || '#ffffff'}
                        onCommit={onCommitHistory}
                        onChange={(borderColor) => onUpdateExtraImage(img.id, { borderColor })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'logo' && (
        <>
          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <BadgeCheck className="h-4 w-4 text-[#4F46E5]" />
                <span>লোগো ও ব্র্যান্ডিং</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onResetLogo();
                }}
                className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>রিসেট</span>
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onTriggerLogoUpload}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4F46E5] px-3 py-2 text-[12.5px] font-semibold text-white hover:bg-[#4338CA]"
              >
                <Upload className="h-4 w-4" />
                <span>{logoSettings.dataUrl ? 'লোগো পাল্টান' : 'কাস্টম লোগো আপলোড'}</span>
              </button>
              {logoSettings.dataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onCommitHistory();
                    onUpdateLogoSettings({ dataUrl: '' });
                  }}
                  aria-label="লোগো মুছুন"
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {activeTemplate.styleType === 'tiktok-torn-paper-sad' && (
              <p className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                নিচের বাম কোণের ছোট ছবির বক্সটিতে আপনার কাস্টম লোগো/ছবি দেখাবে।
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                onCommitHistory();
                onUpdateLogoSettings({ hideDefaultBrand: !logoSettings.hideDefaultBrand });
              }}
              className={`${chipClass} flex w-full items-center justify-between ${
                logoSettings.hideDefaultBrand
                  ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
              }`}
            >
              <span>ডিফল্ট ব্র্যান্ড আইকন লুকান</span>
              <span>{logoSettings.hideDefaultBrand ? 'লুকানো' : 'দৃশ্যমান'}</span>
            </button>

            {logoSettings.dataUrl && (
              <>
                <div>
                  <span className="mb-1.5 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                    লোগো শেপ
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LOGO_SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory();
                          onUpdateLogoSettings({ shape: opt.id });
                        }}
                        className={`${chipClass} ${
                          logoSettings.shape === opt.id
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                    লোগো ব্যাজ ব্যাকগ্রাউন্ড
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LOGO_BADGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory();
                          onUpdateLogoSettings({ badgeStyle: opt.id });
                        }}
                        className={`${chipClass} ${
                          logoSettings.badgeStyle === opt.id
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2.5 pt-1">
              <SliderControl
                label="লোগো সাইজ"
                value={logoSettings.scale}
                min={25}
                max={200}
                suffix="%"
                onCommit={onCommitHistory}
                onChange={(v) => onUpdateLogoSettings({ scale: v })}
                onReset={() => onUpdateLogoSettings({ scale: 100 })}
              />
              <SliderControl
                label="ডানে-বামে"
                value={logoSettings.x}
                min={-200}
                max={200}
                onCommit={onCommitHistory}
                onChange={(v) => onUpdateLogoSettings({ x: v })}
                onReset={() => onUpdateLogoSettings({ x: 0 })}
              />
              <SliderControl
                label="উপরে-নিচে"
                value={logoSettings.y}
                min={-200}
                max={200}
                onCommit={onCommitHistory}
                onChange={(v) => onUpdateLogoSettings({ y: v })}
                onReset={() => onUpdateLogoSettings({ y: 0 })}
              />
            </div>
          </div>

          <div className={sectionClass}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
                <Stamp className="h-4 w-4 text-[#4F46E5]" />
                <span>ওয়াটারমার্ক (Watermark)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCommitHistory();
                  onUpdateWatermark({ enabled: !watermark.enabled });
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                  watermark.enabled
                    ? 'bg-[#4F46E5] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#64748B] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                }`}
              >
                {watermark.enabled ? 'চালু' : 'বন্ধ'}
              </button>
            </div>

            {watermark.enabled && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                    ওয়াটারমার্ক লেখা
                  </label>
                  <input
                    type="text"
                    value={watermark.text}
                    onFocus={onCommitHistory}
                    onChange={(e) => onUpdateWatermark({ text: e.target.value })}
                    placeholder="© Nishat Studio"
                    className={inputClass}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                    অবস্থান (Position)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'bottom-right', label: 'নিচে ডানে' },
                        { id: 'bottom-left', label: 'নিচে বামে' },
                        { id: 'top-right', label: 'উপরে ডানে' },
                        { id: 'center', label: 'মাঝখানে' },
                        { id: 'tiled', label: 'টাইল্ড (প্যাটার্ন)' },
                      ] as Array<{ id: WatermarkPosition; label: string }>
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => {
                          onCommitHistory();
                          onUpdateWatermark({ position: pos.id });
                        }}
                        className={`${chipClass} ${
                          watermark.position === pos.id
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderControl
                  label="স্বচ্ছতা (Opacity)"
                  value={watermark.opacity}
                  min={5}
                  max={85}
                  suffix="%"
                  onCommit={onCommitHistory}
                  onChange={(opacity) => onUpdateWatermark({ opacity })}
                  onReset={() => onUpdateWatermark({ opacity: 24 })}
                />
                <SliderControl
                  label="ফন্ট সাইজ"
                  value={watermark.fontSize}
                  min={14}
                  max={48}
                  suffix="px"
                  onCommit={onCommitHistory}
                  onChange={(fontSize) => onUpdateWatermark({ fontSize })}
                  onReset={() => onUpdateWatermark({ fontSize: 22 })}
                />
                <ColorSwatch
                  label="ওয়াটারমার্ক রঙ"
                  value={watermark.color}
                  onCommit={onCommitHistory}
                  onChange={(color) => onUpdateWatermark({ color })}
                />
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'template' && (
        <div className={sectionClass}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
              <LayoutTemplate className="h-4 w-4 text-[#4F46E5]" />
              <span>টেমপ্লেট পরিবর্তন করুন</span>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-[#64748B] dark:text-slate-400">
              {toBengaliNumber(filteredTemplates.length)}টি ডিজাইন
            </span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={tplSearch}
              onChange={(e) => {
                setTplSearch(e.target.value);
                setTplVisibleCount(20);
              }}
              placeholder="টেমপ্লেট খুঁজুন..."
              className={`${inputClass} pl-8`}
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORY_LIST.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setTplCategory(cat.id);
                  setTplVisibleCount(20);
                }}
                className={`cursor-pointer rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                  tplCategory === cat.id
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-white text-[#64748B] hover:text-[#0F172A] dark:bg-[#111827] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setTplCategory('__favorites__');
                setTplVisibleCount(20);
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                tplCategory === '__favorites__'
                  ? 'bg-rose-500 text-white'
                  : 'bg-white text-[#64748B] hover:text-rose-500 dark:bg-[#111827] dark:text-slate-400'
              }`}
            >
              <Heart className="h-2.5 w-2.5" />
              <span>ফেভারিট</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filteredTemplates.slice(0, tplVisibleCount).map((tpl) => {
              const active = tpl.id === activeTemplate.id;
              const isFav = favoriteSet.has(tpl.id);
              return (
                <div
                  key={tpl.id}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white p-1.5 text-left transition-all dark:bg-[#111827] ${
                    active
                      ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/30'
                      : 'border-[#E5E7EB] hover:border-[#4F46E5]/50 dark:border-[#1F2937]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800"
                  >
                    <TemplatePreviewCanvas template={tpl} defaultPhotoImg={defaultPhotoImg} maxEdge={200} />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#4F46E5] text-white shadow">
                        <Check className="h-3 w-3 stroke-[2.5]" />
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavoriteTemplate(tpl.id);
                    }}
                    aria-label="ফেভারিট"
                    className={`absolute top-2.5 left-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border backdrop-blur-xs transition-colors ${
                      isFav
                        ? 'border-rose-500 bg-rose-500 text-white'
                        : 'border-white/30 bg-slate-900/55 text-white hover:bg-slate-900/80'
                    }`}
                  >
                    <Heart className={`h-3 w-3 ${isFav ? 'fill-white' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="mt-1.5 cursor-pointer px-0.5 text-left"
                  >
                    <div className="truncate text-[11.5px] font-bold text-[#0F172A] dark:text-slate-100">
                      {tpl.name}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] text-[#64748B] dark:text-slate-400">
                      <span className="truncate">{getCategoryLabel(tpl.category)}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {toBengaliNumber(downloadCounts[tpl.id] ?? 0)} ডাউনলোড
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {tplVisibleCount < filteredTemplates.length && (
            <button
              type="button"
              onClick={() => setTplVisibleCount((c) => c + 24)}
              className="w-full cursor-pointer rounded-xl border border-[#E5E7EB] bg-white py-2 text-xs font-bold text-[#4F46E5] hover:bg-indigo-50/50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-indigo-300"
            >
              আরও টেমপ্লেট দেখুন ({toBengaliNumber(filteredTemplates.length - tplVisibleCount)}টি বাকি)
            </button>
          )}
        </div>
      )}

      {activeTab === 'export' && (() => {
        const exportDims = getExportDimensions(
          activeTemplate.canvasWidth,
          activeTemplate.canvasHeight,
          exportResolution,
        );
        return (
          <div className={sectionClass}>
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A] dark:text-slate-100">
              <Download className="h-4 w-4 text-[#4F46E5]" />
              <span>হাই-রেজোলিউশন এক্সপোর্ট</span>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 dark:border-[#1F2937] dark:bg-[#111827]">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="text-[#64748B] dark:text-slate-400">আউটপুট রেজোলিউশন</span>
                <span className="font-bold tabular-nums text-[#4F46E5] dark:text-indigo-300">
                  {toBengaliNumber(exportDims.width)} × {toBengaliNumber(exportDims.height)} px
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[12.5px]">
                <span className="text-[#64748B] dark:text-slate-400">টেমপ্লেট</span>
                <span className="max-w-[160px] truncate font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeTemplate.name}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[12.5px]">
                <span className="text-[#64748B] dark:text-slate-400">এই কার্ড ডাউনলোড</span>
                <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {toBengaliNumber(downloadCounts[activeTemplate.id] ?? 0)} বার
                </span>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                কোয়ালিটি / রেজোলিউশন (4K, 2K, HD, 720p)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {EXPORT_RESOLUTION_PRESETS.map((res) => {
                  const dims = getExportDimensions(
                    activeTemplate.canvasWidth,
                    activeTemplate.canvasHeight,
                    res.id,
                  );
                  const active = exportResolution === res.id;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => onChangeExportResolution(res.id)}
                      className={`${chipClass} py-2 text-center ${
                        active
                          ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#0F172A] hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                      }`}
                    >
                      <div className="text-[13px] font-extrabold">{res.label}</div>
                      <div className="text-[10px] font-medium tabular-nums opacity-85">
                        {toBengaliNumber(dims.width)}×{toBengaliNumber(dims.height)} px
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                ফাইল ফরম্যাট (PNG / JPG)
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['png', 'jpeg'] as ExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onChangeExportFormat(fmt)}
                    className={`${chipClass} py-2.5 text-center ${
                      exportFormat === fmt
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200'
                    }`}
                  >
                    <div>{fmt === 'png' ? 'PNG' : 'JPG'}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {fmt === 'png' ? 'সর্বোচ্চ শার্প কোয়ালিটি' : 'দ্রুত শেয়ার ও ছোট ফাইল'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {exportFormat === 'jpeg' && (
              <SliderControl
                label="JPG কোয়ালিটি"
                value={exportQuality}
                min={60}
                max={100}
                suffix="%"
                onChange={onChangeExportQuality}
                onReset={() => onChangeExportQuality(95)}
              />
            )}

            {isDownloading && (
              <div className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <div className="flex items-center justify-between text-xs font-semibold text-[#4338CA] dark:text-indigo-300">
                  <span>{downloadStage || 'রেন্ডারিং হচ্ছে...'}</span>
                  <span className="tabular-nums">{toBengaliNumber(downloadProgress)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/70 dark:bg-indigo-900/50">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-violet-500 to-emerald-500 transition-all duration-200"
                    style={{ width: `${Math.max(8, downloadProgress)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onDownload}
                disabled={isDownloading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-[#4338CA] disabled:cursor-wait disabled:opacity-80"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {exportResolution.toUpperCase()} {exportFormat === 'jpeg' ? 'JPG' : 'PNG'} তৈরি হচ্ছে (
                      {toBengaliNumber(downloadProgress)}%)
                    </span>
                  </>
                ) : downloadDone ? (
                  <>
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    <span>ডাউনলোড হয়েছে ✓</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>
                      {exportResolution.toUpperCase()} {exportFormat === 'jpeg' ? 'JPG' : 'PNG'} ডাউনলোড করুন
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onCopyImage}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-gray-800"
              >
                {copyDone ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>ক্লিপবোর্ডে কপি হয়েছে ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#4F46E5]" />
                    <span>ছবি ক্লিপবোর্ডে কপি করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
