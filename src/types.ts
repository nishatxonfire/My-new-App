export type ViewMode = 'home' | 'templates' | 'my-work' | 'learn' | 'editor';

export type EditorTab = 'text' | 'layers' | 'style' | 'photo' | 'logo' | 'template' | 'export';

export type HeadlineAlign = 'left' | 'center' | 'right';
export type LineMode = 'auto' | 'one' | 'two';
export type QuoteMarkStyle = 'classic' | 'bold-block' | 'slash' | 'circle-badge' | 'none';
export type PhotoStyle = 'original' | 'grayscale' | 'rim-glow' | 'duotone';
export type LogoShape = 'original' | 'circle' | 'rounded' | 'square' | 'pill';
export type LogoBadgeStyle = 'none' | 'white' | 'frosted' | 'auto';
export type ExportFormat = 'png' | 'jpeg';
export type ExportResolution = '720p' | 'hd' | '2k' | '4k';

export type DecorShapeType = 'circle' | 'rect' | 'pill' | 'star' | 'ring' | 'diamond' | 'line';
export type WatermarkPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'center' | 'tiled';
export type SocialPlatform = 'facebook' | 'tiktok' | 'instagram' | 'youtube' | 'x' | 'whatsapp';
export type SocialBadgeStyle = 'brand' | 'mono' | 'outline';

export type LayerId = string;

export interface FontPreset {
  id: string;
  label: string;
  family: string;
  weight?: number;
  italic?: boolean;
  isCustom?: boolean;
}

export interface TextHighlight {
  id: string;
  start: number;
  end: number;
  text: string;
  bgColor?: string;
  textColor?: string;
  style?: 'text' | 'brush' | 'ribbon';
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HeadlineBox {
  centerX: number;
  centerY: number;
  maxWidth: number;
  maxHeight: number;
  baseFontSize: number;
  singleLineFontSize: number;
}

export interface TemplatePalette {
  bgPrimary: string;
  bgSecondary: string;
  accent: string;
  footerBg: string;
  footerText: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
}

export interface QuoteSettings {
  authorName: string;
  authorTitle: string;
  sourceText: string;
  badgeText: string;
  ratingText: string;
  questionText: string;
  questionAuthor: string;
  questionMeta: string;
  quoteMarkStyle: QuoteMarkStyle;
  quoteMarkColor: string;
  quoteMarkSizePercent: number;
  showDecorShapes: boolean;
  showQuoteMarks: boolean;
  showSocialIcons: boolean;
  photoStyle: PhotoStyle;
  photoRimColor: string;
  cardSurfaceColor: string;
  authorNameColor: string;
  authorTitleColor: string;
}

export interface SubheadingSettings {
  text: string;
  fontSizePercent: number;
  color: string;
  offsetX: number;
  offsetY: number;
}

export interface LogoSettings {
  dataUrl: string;
  scale: number;
  x: number;
  y: number;
  shape: LogoShape;
  badgeStyle: LogoBadgeStyle;
  hideDefaultBrand: boolean;
}

export interface WatermarkSettings {
  enabled: boolean;
  text: string;
  opacity: number;
  position: WatermarkPosition;
  color: string;
  fontSize: number;
}

export interface CustomTextItem {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  bgColor: string;
  fontId?: string;
  align?: HeadlineAlign;
  bold?: boolean;
  italic?: boolean;
  shadow?: boolean;
  strokeWidth?: number;
  strokeColor?: string;
}

export interface ExtraImageItem {
  id: string;
  name: string;
  dataUrl: string;
  x: number;
  y: number;
  widthPercent: number;
  opacity: number;
  borderRadius: number;
  borderWidth?: number;
  borderColor?: string;
}

export interface DecorShapeItem {
  id: string;
  name: string;
  type: DecorShapeType;
  x: number;
  y: number;
  widthPercent: number;
  heightPercent: number;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  rotation: number;
}

export interface SocialIconItem {
  id: string;
  platform: SocialPlatform;
  label: string;
  x: number;
  y: number;
  sizePercent: number;
  badgeStyle: SocialBadgeStyle;
  iconColor: string;
  bgColor: string;
  opacity: number;
}

export interface PhotoCrop {
  x: number; // 0..1 normalized left
  y: number; // 0..1 normalized top
  width: number; // 0.05..1 normalized width
  height: number; // 0.05..1 normalized height
}

export interface PhotoTransform {
  photoZoom: number;
  photoPanX: number;
  photoPanY: number;
  photoRotation: number;
  photoCrop: PhotoCrop | null;
}

export type GradientType = 'linear' | 'radial';

export interface BackgroundGradient {
  enabled: boolean;
  type: GradientType;
  angle: number;
  colors: string[];
  presetId?: string;
}

export type TemplateStyleType =
  | 'quote-arc-halftone'
  | 'quote-dramatic-gradient'
  | 'quote-dark-glass-rating'
  | 'quote-violet-lime-card'
  | 'quote-wave-testimonial'
  | 'quote-neon-duotone'
  | 'quote-book-crimson-mark'
  | 'quote-press-halftone'
  | 'quote-qa-split'
  | 'quote-executive-box'
  | 'quote-chamfer-political'
  | 'quote-corporate-overlap'
  | 'quote-warm-bubble'
  | 'top-band-white-footer'
  | 'full-bleed-gradient'
  | 'broadcast-ticker'
  | 'editorial-broadsheet'
  | 'framed-bottom-box'
  | 'quote-spotlight'
  | 'split-header-badge'
  | 'quote-royal-gold'
  | 'quote-minimal-magazine'
  | 'news-breaking-red'
  | 'tech-cyber-spotlight'
  | 'sports-matchday-bold'
  | 'quote-sunset-polaroid'
  | 'quote-auroral-glass'
  | 'quote-duotone-ribbon'
  | 'quote-eid-islamic-gold'
  | 'quote-ramadan-lantern-night'
  | 'news-magazine-vogue'
  | 'news-live-bulletin'
  | 'quote-collage-polaroid'
  | 'quote-geometric-prism'
  | 'sports-champion-gold'
  | 'quote-minimal-signature'
  | 'news-economy-slate'
  | 'tech-ai-neon-mesh'
  | 'quote-islamic-arch-dome'
  | 'quote-cinema-film-frame'
  | 'quote-emerald-leaf-botanical'
  | 'news-retro-newspaper-front'
  | 'quote-midnight-gold-luxury'
  | 'sports-cricket-stadium-card'
  | 'quote-gradient-duotone-split'
  | 'news-field-reporter-live'
  | 'news-investigative-dossier'
  | 'news-tv-lower-third-anchor'
  | 'news-special-correspondent'
  | 'news-urgent-alert-crimson'
  | 'news-national-desk-report'
  | 'tiktok-chalkboard-quote'
  | 'tiktok-torn-paper-sad'
  | 'tiktok-soft-fade-sidebar'
  | 'tiktok-cream-arch-quote'
  | 'tiktok-crimson-fabric-bold'
  | 'tiktok-circle-aura-collage'
  | 'tiktok-neon-dark-lyric'
  | 'tiktok-gradient-glass-reel'
  | 'tiktok-split-meme-duo'
  | 'tiktok-poetry-minimal-glow';

export interface TemplateHighlightSpec {
  text: string;
  bgColor?: string;
  textColor?: string;
  style?: 'text' | 'brush' | 'ribbon';
}

export interface CardTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  styleType: TemplateStyleType;
  variantKey?: string;
  canvasWidth: number;
  canvasHeight: number;
  defaultPhotoSrc: string;
  photoBox: RectBox;
  headlineBox: HeadlineBox;
  headlineAlign: HeadlineAlign;
  defaultTextColor: string;
  defaultHighlightColor: string;
  kickerText: string;
  footerCtaText: string;
  hasWebsiteUrl: boolean;
  websiteUrl: string;
  palette: TemplatePalette;
  defaultHeadline: string;
  defaultHighlightText: string;
  defaultHighlights?: TemplateHighlightSpec[];
  defaultFontId: string;
  defaultQuoteSettings?: Partial<QuoteSettings>;
  defaultLogoSettings?: Partial<LogoSettings>;
  defaultCustomTexts?: CustomTextItem[];
  defaultBackgroundImageSrc?: string;
  defaultBackgroundGradient?: BackgroundGradient;
  isPopular?: boolean;
  isNew?: boolean;
  popularityScore?: number;
  createdAt?: number;
  tags?: string[];
  isCustom?: boolean;
}

export interface CardSnapshot {
  templateId: string;
  projectName: string;
  headline: string;
  highlights: TextHighlight[];
  lineMode: LineMode;
  fontId: string;
  fontSizePercent: number;
  lineGapPercent: number;
  textOffsetX: number;
  textOffsetY: number;
  authorOffsetX?: number;
  authorOffsetY?: number;
  dateOffsetX?: number;
  dateOffsetY?: number;
  footerOffsetX?: number;
  footerOffsetY?: number;
  textShadow: boolean;
  textColor: string;
  highlightColor: string;
  headlineAlign: HeadlineAlign;
  headlineBold?: boolean;
  headlineItalic?: boolean;
  headlineStrokeWidth?: number;
  headlineStrokeColor?: string;
  photoSrc: string;
  photoOriginalSrc?: string;
  photoDeleted: boolean;
  photoZoom: number;
  photoPanX: number;
  photoPanY: number;
  photoRotation: number;
  photoCrop: PhotoCrop | null;
  photoBrightness?: number;
  photoContrast?: number;
  photoSaturation?: number;
  photoBorderWidth?: number;
  photoBorderColor?: string;
  photoCornerRadius?: number;
  backgroundImageSrc?: string;
  backgroundColorOverride?: string;
  backgroundGradient?: BackgroundGradient;
  templatePhotoTransforms?: Record<string, PhotoTransform>;
  websiteUrl: string;
  dateText: string;
  kickerText: string;
  footerCtaText: string;
  palette: TemplatePalette;
  quoteSettings: QuoteSettings;
  subheading: SubheadingSettings;
  logoSettings: LogoSettings;
  watermark?: WatermarkSettings;
  customTexts: CustomTextItem[];
  extraImages: ExtraImageItem[];
  decorShapes: DecorShapeItem[];
  socialIcons?: SocialIconItem[];
  layerOrder: LayerId[];
  layerVisibility: Record<string, boolean>;
  layerOpacity: Record<string, number>;
  layerLocks: Record<string, boolean>;
}

export interface SavedProject {
  id: string;
  name: string;
  templateId: string;
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
  snapshot: CardSnapshot;
}

export interface DownloadHistoryItem {
  id: string;
  projectId?: string;
  projectName: string;
  templateId: string;
  templateName: string;
  format: ExportFormat;
  resolution: ExportResolution;
  timestamp: number;
  thumbnailDataUrl?: string;
}

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastVariant;
  message: string;
}

export interface SnapState {
  isDragging: boolean;
  snappedX: boolean;
  snappedY: boolean;
}

export interface RenderResult {
  canvasWidth: number;
  canvasHeight: number;
  textHitBox: RectBox;
  photoHitBox: RectBox;
  logoHitBox: RectBox | null;
  subheadingHitBox: RectBox | null;
  authorHitBoxes?: RectBox[];
  dateHitBoxes?: RectBox[];
  footerHitBoxes?: RectBox[];
  customTextHitBoxes: Array<{ id: string; box: RectBox }>;
  extraImageHitBoxes: Array<{ id: string; box: RectBox }>;
  decorShapeHitBoxes: Array<{ id: string; box: RectBox }>;
  socialIconHitBoxes?: Array<{ id: string; box: RectBox }>;
}
