import {
  BASE_LAYER_ORDER,
  BUILTIN_FONTS,
  getTodayBengaliDate,
  isQuoteTemplate,
} from '../data/templates';
import type {
  BackgroundGradient,
  CardSnapshot,
  CardTemplate,
  CustomTextItem,
  DecorShapeItem,
  ExtraImageItem,
  FontPreset,
  HeadlineAlign,
  LayerId,
  LineMode,
  LogoSettings,
  PhotoCrop,
  PhotoStyle,
  QuoteMarkStyle,
  QuoteSettings,
  RectBox,
  RenderResult,
  SnapState,
  SocialIconItem,
  SocialPlatform,
  SubheadingSettings,
  TemplatePalette,
  TextHighlight,
  WatermarkSettings,
} from '../types';

const silhouetteCache = new WeakMap<HTMLImageElement, { key: string; canvas: HTMLCanvasElement }>();
const backdropCache = new Map<string, HTMLCanvasElement>();
let currentRenderIsExport = false;

function getCachedBackdrop(
  key: string,
  w: number,
  h: number,
  paint: (offCtx: CanvasRenderingContext2D, cw: number, ch: number) => void,
): HTMLCanvasElement | null {
  if (currentRenderIsExport || typeof document === 'undefined' || w <= 0 || h <= 0) return null;
  const cw = Math.max(1, Math.round(w));
  const ch = Math.max(1, Math.round(h));
  const fullKey = `${key}:${cw}x${ch}`;
  const hit = backdropCache.get(fullKey);
  if (hit) {
    backdropCache.delete(fullKey);
    backdropCache.set(fullKey, hit);
    return hit;
  }
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const octx = off.getContext('2d');
  if (!octx) return null;
  paint(octx, cw, ch);
  if (backdropCache.size >= 10) {
    const oldest = backdropCache.keys().next().value;
    if (oldest) backdropCache.delete(oldest);
  }
  backdropCache.set(fullKey, off);
  return off;
}

interface AlphaBounds {
  hasAlpha: boolean;
  minXRatio: number;
  minYRatio: number;
  maxXRatio: number;
  maxYRatio: number;
}

interface TextSegment {
  text: string;
  highlighted: boolean;
  highlightId?: string;
  bgColor?: string;
  textColor?: string;
  style?: 'text' | 'brush' | 'ribbon';
}

interface WordToken {
  raw: string;
  segments: TextSegment[];
  trailingSpaceHighlight?: TextHighlight | null;
}

interface LogoSlot {
  x: number;
  y: number;
  maxWidth: number;
  maxHeight: number;
  align: 'left' | 'center' | 'right';
  surfaceIsDark: boolean;
  padX?: number;
  padY?: number;
  pillRadius?: number;
  variant?: 'default' | 'author-square';
}

const alphaCache = new WeakMap<HTMLImageElement, AlphaBounds>();

function detectAlphaBounds(img: HTMLImageElement): AlphaBounds {
  const cached = alphaCache.get(img);
  if (cached) return cached;

  const fallback: AlphaBounds = {
    hasAlpha: false,
    minXRatio: 0,
    minYRatio: 0,
    maxXRatio: 1,
    maxYRatio: 1,
  };

  if (typeof document === 'undefined' || !img.naturalWidth || !img.naturalHeight) {
    return fallback;
  }

  try {
    const sampleWidth = 96;
    const sampleHeight = Math.max(32, Math.min(160, Math.round((img.naturalHeight / img.naturalWidth) * sampleWidth)));
    const canvas = document.createElement('canvas');
    canvas.width = sampleWidth;
    canvas.height = sampleHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;

    ctx.clearRect(0, 0, sampleWidth, sampleHeight);
    ctx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
    const data = ctx.getImageData(0, 0, sampleWidth, sampleHeight).data;

    let minX = sampleWidth;
    let minY = sampleHeight;
    let maxX = 0;
    let maxY = 0;
    let transparentPixels = 0;
    const totalPixels = sampleWidth * sampleHeight;

    for (let y = 0; y < sampleHeight; y++) {
      for (let x = 0; x < sampleWidth; x++) {
        const alpha = data[(y * sampleWidth + x) * 4 + 3];
        if (alpha < 210) transparentPixels++;
        if (alpha >= 25) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const result: AlphaBounds =
      transparentPixels / totalPixels > 0.06 && maxX > minX && maxY > minY
        ? {
            hasAlpha: true,
            minXRatio: Math.max(0, minX / sampleWidth),
            minYRatio: Math.max(0, minY / sampleHeight),
            maxXRatio: Math.min(1, (maxX + 1) / sampleWidth),
            maxYRatio: Math.min(1, (maxY + 1) / sampleHeight),
          }
        : fallback;

    alphaCache.set(img, result);
    return result;
  } catch {
    alphaCache.set(img, fallback);
    return fallback;
  }
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number | [number, number, number, number],
): void {
  const [tlRaw, trRaw, brRaw, blRaw] = Array.isArray(radius) ? radius : [radius, radius, radius, radius];
  const tl = Math.min(tlRaw, width / 2, height / 2);
  const tr = Math.min(trRaw, width / 2, height / 2);
  const br = Math.min(brRaw, width / 2, height / 2);
  const bl = Math.min(blRaw, width / 2, height / 2);

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + width - tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + tr);
  ctx.lineTo(x + width, y + height - br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - br, y + height);
  ctx.lineTo(x + bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function drawChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  tlChamfer: number,
  trChamfer: number,
  brChamfer: number,
  blChamfer: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + Math.max(radius, tlChamfer), y);
  ctx.lineTo(x + width - Math.max(radius, trChamfer), y);
  if (trChamfer > 0) {
    ctx.lineTo(x + width, y + trChamfer);
  } else {
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  }
  ctx.lineTo(x + width, y + height - Math.max(radius, brChamfer));
  if (brChamfer > 0) {
    ctx.lineTo(x + width - brChamfer, y + height);
  } else {
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  }
  ctx.lineTo(x + Math.max(radius, blChamfer), y + height);
  if (blChamfer > 0) {
    ctx.lineTo(x, y + height - blChamfer);
  } else {
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  }
  ctx.lineTo(x, y + Math.max(radius, tlChamfer));
  if (tlChamfer > 0) {
    ctx.lineTo(x + tlChamfer, y);
  } else {
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.closePath();
}

function drawIslamicArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const apexX = x + width / 2;
  const springY = y + height * 0.34;
  const bottomR = Math.min(24, width * 0.06, height * 0.06);

  ctx.beginPath();
  ctx.moveTo(apexX, y);
  ctx.bezierCurveTo(x + width * 0.78, y + height * 0.06, x + width, y + height * 0.17, x + width, springY);
  ctx.lineTo(x + width, y + height - bottomR);
  ctx.quadraticCurveTo(x + width, y + height, x + width - bottomR, y + height);
  ctx.lineTo(x + bottomR, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - bottomR);
  ctx.lineTo(x, springY);
  ctx.bezierCurveTo(x, y + height * 0.17, x + width * 0.22, y + height * 0.06, apexX, y);
  ctx.closePath();
}

function isDarkColor(color: string): boolean {
  const hex = color.trim().replace('#', '');
  let r = 0;
  let g = 0;
  let b = 0;

  if (/^[0-9a-f]{3}$/i.test(hex)) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
  } else if (/^[0-9a-f]{6}$/i.test(hex)) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else {
    return true;
  }

  return 0.299 * r + 0.587 * g + 0.114 * b < 175;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawHalftoneDots(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  width: number,
  height: number,
  spacing: number,
  radius: number,
  color: string,
  alpha = 0.16,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let y = startY; y <= startY + height; y += spacing) {
    for (let x = startX; x <= startX + width; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSocialIcons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  bgColor: string,
  textColor: string,
): void {
  const icons = ['f', 'x', 'in', 'yt'];
  ctx.save();
  const gap = size * 0.32;
  for (let i = 0; i < icons.length; i++) {
    const iconX = x + i * (size + gap);
    ctx.fillStyle = bgColor;
    drawRoundedRect(ctx, iconX, y, size, size, [8, 8, 8, 8]);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.font = `800 ${Math.round(size * 0.52)}px 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icons[i], iconX + size / 2, y + size / 2 + 1);
  }
  ctx.restore();
}

function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  height: number,
  bgColor: string,
  textColor: string,
  radius = 8,
  align: 'left' | 'center' | 'right' = 'left',
  fontSize = 26,
): void {
  if (!text.trim()) return;
  ctx.save();
  ctx.font = `700 ${fontSize}px 'Hind Siliguri', sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const width = Math.max(160, Math.min(680, textWidth + 52));
  const pillX = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, pillX, y, width, height, radius);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pillX + width / 2, y + height / 2 + 1, width - 32);
  ctx.restore();
}

function drawQuoteMark(
  ctx: CanvasRenderingContext2D,
  style: QuoteMarkStyle,
  x: number,
  y: number,
  size: number,
  color: string,
  closing = false,
): void {
  if (style === 'none' || size <= 2) return;

  ctx.save();
  ctx.translate(x, y);
  if (closing) ctx.rotate(Math.PI);

  if (style === 'slash') {
    ctx.fillStyle = color;
    const barWidth = size * 0.32;
    const barHeight = size * 0.78;
    const gap = size * 0.14;
    for (let i = 0; i < 2; i++) {
      const startX = -size * 0.45 + i * (barWidth + gap);
      ctx.beginPath();
      ctx.moveTo(startX + barWidth * 0.25, -barHeight * 0.42);
      ctx.lineTo(startX + barWidth, -barHeight * 0.42);
      ctx.lineTo(startX + barWidth * 0.72, barHeight * 0.42);
      ctx.lineTo(startX, barHeight * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (style === 'circle-badge') {
    if (closing) ctx.rotate(-Math.PI);
    const r = size * 0.52;
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = size * 0.25;
    ctx.shadowOffsetY = size * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.38, r * 0.65, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(size * 1.15)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(closing ? '”' : '“', 0, size * 0.22);
    ctx.restore();
    return;
  }

  if (style === 'bold-block') {
    ctx.fillStyle = color;
    const w = size * 0.38;
    const gap = size * 0.14;
    for (let i = 0; i < 2; i++) {
      const qx = -w - gap * 0.5 + i * (w + gap);
      const qy = -w * 0.75;
      ctx.beginPath();
      ctx.moveTo(qx, qy + w * 0.55);
      ctx.quadraticCurveTo(qx, qy, qx + w * 0.85, qy);
      ctx.lineTo(qx + w * 0.85, qy + w * 0.34);
      ctx.quadraticCurveTo(qx + w * 0.45, qy + w * 0.38, qx + w * 0.45, qy + w * 0.62);
      ctx.lineTo(qx + w * 0.88, qy + w * 0.62);
      ctx.lineTo(qx + w * 0.88, qy + w * 1.38);
      ctx.lineTo(qx, qy + w * 1.38);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = color;
  ctx.font = `900 ${Math.round(size * 1.5)}px Georgia, 'Noto Serif Bengali', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('“', 0, size * 0.18);
  ctx.restore();
}

function getSourceRect(img: HTMLImageElement, crop?: PhotoCrop | null) {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!crop) {
    return { sx: 0, sy: 0, sw: nw, sh: nh };
  }
  const cx = Math.max(0, Math.min(0.95, crop.x));
  const cy = Math.max(0, Math.min(0.95, crop.y));
  const cw = Math.max(0.05, Math.min(1 - cx, crop.width));
  const ch = Math.max(0.05, Math.min(1 - cy, crop.height));
  return {
    sx: Math.round(cx * nw),
    sy: Math.round(cy * nh),
    sw: Math.max(10, Math.round(cw * nw)),
    sh: Math.max(10, Math.round(ch * nh)),
  };
}

export interface PhotoAdjustments {
  brightness?: number;
  contrast?: number;
  saturation?: number;
  borderWidth?: number;
  borderColor?: string;
  cornerRadius?: number;
}

function buildPhotoFilter(photoStyle: PhotoStyle, adj?: PhotoAdjustments): string {
  const parts: string[] = [];
  const b = Math.max(20, Math.min(200, adj?.brightness ?? 100));
  const c = Math.max(20, Math.min(200, adj?.contrast ?? 100));
  const s = Math.max(0, Math.min(200, adj?.saturation ?? 100));

  if (b !== 100) parts.push(`brightness(${(b / 100).toFixed(2)})`);
  if (c !== 100) parts.push(`contrast(${(c / 100).toFixed(2)})`);
  if (s !== 100) parts.push(`saturate(${(s / 100).toFixed(2)})`);

  if (photoStyle === 'grayscale' || photoStyle === 'duotone') {
    parts.push('grayscale(100%)', 'contrast(1.08)');
  } else if (photoStyle === 'rim-glow') {
    parts.push('contrast(1.04)', 'saturate(1.06)');
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function drawPhotoCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  box: RectBox,
  canvasW: number,
  canvasH: number,
  zoom: number,
  panX: number,
  panY: number,
  photoStyle: PhotoStyle,
  photoRotation = 0,
  photoCrop?: PhotoCrop | null,
  verticalBias = 0.43,
  extraScale = 1.04,
  fullCanvasPan = false,
  photoAdj?: PhotoAdjustments,
): RectBox {
  const { sx, sy, sw, sh } = getSourceRect(img, photoCrop);
  if (!sw || !sh) return box;

  const baseScale = Math.max(box.width / sw, box.height / sh);
  const panBoost = zoom <= 1.02 && !fullCanvasPan && (Math.abs(panX) > 1 || Math.abs(panY) > 1) ? 1.12 : 1;
  const rotationBoost = photoRotation !== 0 && !fullCanvasPan ? 1.08 : 1;
  const scale = baseScale * Math.max(0.35, Math.min(3.5, zoom)) * extraScale * panBoost * rotationBoost;
  const drawW = sw * scale;
  const drawH = sh * scale;

  const offsetX = fullCanvasPan
    ? (panX / 100) * (canvasW * 0.5)
    : (panX / 100) * Math.max((drawW - box.width) / 2, box.width * 0.25);
  const offsetY = fullCanvasPan
    ? (panY / 100) * (canvasH * 0.5)
    : (panY / 100) * Math.max((drawH - box.height) / 2, box.height * 0.25);

  const drawX = box.x + (box.width - drawW) / 2 + offsetX;
  const rawY = box.y + box.height * 0.5 - drawH * verticalBias;
  const minY = box.y + box.height - drawH;
  const drawY = Math.min(box.y, Math.max(minY, rawY)) + offsetY;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  const filterStr = buildPhotoFilter(photoStyle, photoAdj);
  if (filterStr !== 'none') {
    ctx.filter = filterStr;
  }

  if (photoRotation !== 0) {
    const cx = drawX + drawW / 2;
    const cy = drawY + drawH / 2;
    ctx.translate(cx, cy);
    ctx.rotate((photoRotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  ctx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
  ctx.restore();

  return { x: drawX, y: drawY, width: drawW, height: drawH };
}

function drawCutoutPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  bounds: AlphaBounds,
  box: RectBox,
  canvasW: number,
  canvasH: number,
  zoom: number,
  panX: number,
  panY: number,
  photoStyle: PhotoStyle,
  rimColor: string,
  photoRotation = 0,
  photoCrop?: PhotoCrop | null,
  confinedToBox = false,
  photoAdj?: PhotoAdjustments,
  stickerOutlineWidth = 0,
  stickerOutlineColor = '#ffffff',
): RectBox {
  const { sx, sy, sw, sh } = getSourceRect(img, photoCrop);
  if (!sw || !sh) return box;

  const effectiveBounds = photoCrop
    ? { minXRatio: 0, minYRatio: 0, maxXRatio: 1, maxYRatio: 1 }
    : bounds;

  const subjectW = Math.max(10, sw * (effectiveBounds.maxXRatio - effectiveBounds.minXRatio));
  const subjectH = Math.max(10, sh * (effectiveBounds.maxYRatio - effectiveBounds.minYRatio));
  const centerRatioX = (effectiveBounds.minXRatio + effectiveBounds.maxXRatio) / 2;
  const centerRatioY = (effectiveBounds.minYRatio + effectiveBounds.maxYRatio) / 2;

  const fitW = (box.width * (confinedToBox ? 1.04 : 0.96)) / subjectW;
  const fitH = (box.height * (confinedToBox ? 1.02 : 0.94)) / subjectH;
  const baseScale = confinedToBox
    ? Math.max(fitW * 0.92, fitH * 0.98)
    : Math.max(fitH * 0.9, Math.min(fitW * 1.06, fitH * 1.02));
  const scale = baseScale * Math.max(0.35, Math.min(3.5, zoom));

  const drawW = sw * scale;
  const drawH = sh * scale;

  const offsetX = confinedToBox
    ? (panX / 100) * Math.max(box.width * 0.6, 120)
    : (panX / 100) * (canvasW * 0.5);
  const offsetY = confinedToBox
    ? (panY / 100) * Math.max(box.height * 0.6, 120)
    : (panY / 100) * (canvasH * 0.5);

  const drawX = box.x + box.width / 2 - centerRatioX * drawW + offsetX;
  const drawY = box.y + box.height - effectiveBounds.maxYRatio * drawH + offsetY;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  if (photoRotation !== 0) {
    const cx = drawX + centerRatioX * drawW;
    const cy = drawY + centerRatioY * drawH;
    ctx.translate(cx, cy);
    ctx.rotate((photoRotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  // Crisp sticker cutout outline around transparent alpha silhouette (cached per image & dimensions)
  if (stickerOutlineWidth > 0 && typeof document !== 'undefined') {
    try {
      const silScale = Math.min(1, 520 / Math.max(drawW, drawH, 1));
      const silW = Math.max(24, Math.round(drawW * silScale));
      const silH = Math.max(24, Math.round(drawH * silScale));
      const fillCol = stickerOutlineColor || '#ffffff';
      const cacheKey = `${sx},${sy},${sw},${sh},${silW},${silH},${fillCol}`;
      let off = silhouetteCache.get(img)?.key === cacheKey ? silhouetteCache.get(img)!.canvas : null;
      if (!off) {
        const created = document.createElement('canvas');
        created.width = silW;
        created.height = silH;
        const octx = created.getContext('2d');
        if (octx) {
          octx.drawImage(img, sx, sy, sw, sh, 0, 0, silW, silH);
          octx.globalCompositeOperation = 'source-in';
          octx.fillStyle = fillCol;
          octx.fillRect(0, 0, silW, silH);
          silhouetteCache.set(img, { key: cacheKey, canvas: created });
          off = created;
        }
      }
      if (off) {
        const steps = 12;
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * Math.PI * 2;
          const ox = Math.cos(ang) * stickerOutlineWidth;
          const oy = Math.sin(ang) * stickerOutlineWidth;
          ctx.drawImage(off, drawX + ox, drawY + oy, drawW, drawH);
        }
      }
    } catch {
      // Ignore offscreen security/taint fallback
    }
  }

  const filterStr = buildPhotoFilter(photoStyle, photoAdj);
  if (filterStr !== 'none') {
    ctx.filter = filterStr;
  }

  if (photoStyle === 'rim-glow') {
    ctx.shadowColor = rimColor;
    ctx.shadowBlur = Math.max(22, box.width * 0.045);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  ctx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

  if (photoStyle === 'duotone') {
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = rimColor;
    ctx.fillRect(drawX - 40, drawY - 40, drawW + 80, drawH + 80);
  }

  ctx.restore();

  if (confinedToBox) {
    return box;
  }

  return {
    x: drawX + effectiveBounds.minXRatio * drawW,
    y: drawY + effectiveBounds.minYRatio * drawH,
    width: Math.max(80, (effectiveBounds.maxXRatio - effectiveBounds.minXRatio) * drawW),
    height: Math.max(80, (effectiveBounds.maxYRatio - effectiveBounds.minYRatio) * drawH),
  };
}

type PhotoFrameShape = 'circle' | 'rounded' | 'chamfer' | 'arch' | 'soft-blend' | 'rect';

interface PhotoFrameOptions {
  shape: PhotoFrameShape;
  radius?: number | [number, number, number, number];
  chamfers?: [number, number, number, number];
  borderWidth?: number;
  borderColor?: string;
  fadeColor?: string;
  backdropColor?: string;
  backdropSecondary?: string;
  clipBounds?: RectBox;
  photoDeleted?: boolean;
  stickerOutlineWidth?: number;
  stickerOutlineColor?: string;
  featherLeft?: boolean;
}

function tracePhotoFramePath(
  ctx: CanvasRenderingContext2D,
  shape: Exclude<PhotoFrameShape, 'soft-blend'>,
  box: RectBox,
  radius?: number | [number, number, number, number],
  chamfers?: [number, number, number, number],
): void {
  if (shape === 'circle') {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const r = Math.min(box.width, box.height) / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'rounded') {
    drawRoundedRect(ctx, box.x, box.y, box.width, box.height, radius ?? 28);
  } else if (shape === 'chamfer') {
    const c = chamfers ?? [36, 36, 36, 36];
    const r = typeof radius === 'number' ? radius : 18;
    drawChamferedRect(ctx, box.x, box.y, box.width, box.height, r, c[0], c[1], c[2], c[3]);
  } else if (shape === 'arch') {
    drawIslamicArchPath(ctx, box.x, box.y, box.width, box.height);
  } else {
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.width, box.height);
  }
}

function drawFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  box: RectBox,
  primary: string,
  secondary?: string,
): void {
  const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.height);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, secondary || primary);
  ctx.fillStyle = grad;
  ctx.fillRect(box.x - 2, box.y - 2, box.width + 4, box.height + 4);
}

function drawQuotePhotoBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  box: RectBox,
  canvasW: number,
  canvasH: number,
  zoom: number,
  panX: number,
  panY: number,
  photoStyle: PhotoStyle,
  rimColor: string,
  photoRotation: number,
  photoCrop: PhotoCrop | null | undefined,
  opts: PhotoFrameOptions,
  photoAdj?: PhotoAdjustments,
): RectBox {
  if (opts.photoDeleted || !img || !img.naturalWidth) return box;

  const alphaBounds = detectAlphaBounds(img);
  const customRadius = photoAdj?.cornerRadius && photoAdj.cornerRadius > 0 ? photoAdj.cornerRadius : undefined;
  const effectiveBorderW =
    photoAdj?.borderWidth && photoAdj.borderWidth > 0 ? photoAdj.borderWidth * (canvasW / 540) : opts.borderWidth;
  const effectiveBorderColor =
    photoAdj?.borderWidth && photoAdj.borderWidth > 0 ? photoAdj.borderColor || '#ffffff' : opts.borderColor || rimColor;

  if (opts.shape === 'soft-blend' && !customRadius) {
    ctx.save();
    if (opts.clipBounds) {
      ctx.beginPath();
      ctx.rect(opts.clipBounds.x, opts.clipBounds.y, opts.clipBounds.width, opts.clipBounds.height);
      ctx.clip();
    }
    const resultBox = alphaBounds.hasAlpha
      ? drawCutoutPortrait(
          ctx,
          img,
          alphaBounds,
          box,
          canvasW,
          canvasH,
          zoom,
          panX,
          panY,
          photoStyle,
          rimColor,
          photoRotation,
          photoCrop,
          false,
          photoAdj,
          opts.stickerOutlineWidth || 0,
          opts.stickerOutlineColor || '#ffffff',
        )
      : (() => {
          if (!opts.clipBounds) {
            if (opts.stickerOutlineWidth && opts.stickerOutlineWidth > 0) {
              drawRoundedRect(ctx, box.x, box.y, box.width, box.height, 34);
            } else {
              ctx.beginPath();
              ctx.rect(box.x, box.y, box.width, box.height);
            }
            ctx.clip();
          }
          return drawPhotoCover(
            ctx,
            img,
            box,
            canvasW,
            canvasH,
            zoom,
            panX,
            panY,
            photoStyle,
            photoRotation,
            photoCrop,
            0.43,
            1.04,
            true,
            photoAdj,
          );
        })();
    if (opts.featherLeft && opts.fadeColor) {
      const fadeGrad = ctx.createLinearGradient(box.x, 0, box.x + box.width * 0.42, 0);
      fadeGrad.addColorStop(0, opts.fadeColor);
      fadeGrad.addColorStop(0.45, `${opts.fadeColor}b8`);
      fadeGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(box.x - 10, box.y - 20, box.width * 0.52, box.height + 40);
    }
    ctx.restore();
    if (!alphaBounds.hasAlpha && opts.stickerOutlineWidth && opts.stickerOutlineWidth > 0) {
      ctx.save();
      drawRoundedRect(ctx, box.x, box.y, box.width, box.height, 34);
      ctx.lineWidth = opts.stickerOutlineWidth;
      ctx.strokeStyle = opts.stickerOutlineColor || '#ffffff';
      ctx.stroke();
      ctx.restore();
    }
    if (effectiveBorderW && effectiveBorderW > 0) {
      const bBox = opts.clipBounds ? box : resultBox;
      ctx.save();
      drawRoundedRect(ctx, bBox.x, bBox.y, bBox.width, bBox.height, 16);
      ctx.lineWidth = effectiveBorderW;
      ctx.strokeStyle = effectiveBorderColor;
      ctx.stroke();
      ctx.restore();
    }
    return opts.clipBounds ? box : resultBox;
  }

  // Framed shapes ('circle', 'rounded', 'chamfer', 'arch', 'rect') ALWAYS clip strictly inside their border!
  const framedShape: Exclude<PhotoFrameShape, 'soft-blend'> =
    opts.shape === 'soft-blend' ? 'rounded' : opts.shape;
  const effectiveRadius = customRadius ?? opts.radius;
  ctx.save();

  if (framedShape === 'circle' && photoStyle === 'rim-glow') {
    ctx.save();
    ctx.shadowColor = rimColor;
    ctx.shadowBlur = Math.max(18, box.width * 0.06);
    tracePhotoFramePath(ctx, 'circle', box, effectiveRadius, opts.chamfers);
    ctx.fillStyle = effectiveBorderColor;
    ctx.fill();
    ctx.restore();
  }

  tracePhotoFramePath(ctx, framedShape, box, effectiveRadius, opts.chamfers);
  ctx.clip();

  if (alphaBounds.hasAlpha) {
    if (opts.backdropColor) {
      drawFrameBackdrop(ctx, box, opts.backdropColor, opts.backdropSecondary);
    }
    drawCutoutPortrait(
      ctx,
      img,
      alphaBounds,
      box,
      canvasW,
      canvasH,
      zoom,
      panX,
      panY,
      photoStyle,
      rimColor,
      photoRotation,
      photoCrop,
      true,
      photoAdj,
    );
  } else {
    drawPhotoCover(
      ctx,
      img,
      box,
      canvasW,
      canvasH,
      zoom,
      panX,
      panY,
      photoStyle,
      photoRotation,
      photoCrop,
      framedShape === 'circle' ? 0.36 : 0.42,
      framedShape === 'circle' ? 1.12 : 1.04,
      false,
      photoAdj,
    );
    if (photoStyle === 'duotone') {
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = rimColor;
      ctx.fillRect(box.x, box.y, box.width, box.height);
    }
  }

  ctx.restore();

  if (effectiveBorderW && effectiveBorderW > 0) {
    ctx.save();
    if (photoStyle === 'rim-glow') {
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = Math.max(14, box.width * 0.035);
    }
    tracePhotoFramePath(ctx, framedShape, box, effectiveRadius, opts.chamfers);
    ctx.lineWidth = effectiveBorderW;
    ctx.strokeStyle = effectiveBorderColor;
    ctx.stroke();
    ctx.restore();
  }

  return box;
}

function drawNewsPhotoBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  box: RectBox,
  canvasW: number,
  canvasH: number,
  zoom: number,
  panX: number,
  panY: number,
  photoStyle: PhotoStyle,
  rimColor: string,
  backdropSecondary: string,
  photoDeleted: boolean,
  photoRotation: number,
  photoCrop?: PhotoCrop | null,
  opts?: {
    shape?: 'rect' | 'rounded' | 'chamfer';
    radius?: number | [number, number, number, number];
    chamfers?: [number, number, number, number];
    backdropPrimary?: string;
    borderWidth?: number;
    borderColor?: string;
  },
  photoAdj?: PhotoAdjustments,
): RectBox {
  if (photoDeleted || !img || !img.naturalWidth) return box;

  const alphaBounds = detectAlphaBounds(img);
  const customRadius = photoAdj?.cornerRadius && photoAdj.cornerRadius > 0 ? photoAdj.cornerRadius : undefined;
  const shape = customRadius ? 'rounded' : opts?.shape ?? 'rect';
  const effectiveRadius = customRadius ?? opts?.radius;
  const effectiveBorderW =
    photoAdj?.borderWidth && photoAdj.borderWidth > 0 ? photoAdj.borderWidth * (canvasW / 540) : opts?.borderWidth;
  const effectiveBorderColor =
    photoAdj?.borderWidth && photoAdj.borderWidth > 0 ? photoAdj.borderColor || '#ffffff' : opts?.borderColor || rimColor;

  ctx.save();
  tracePhotoFramePath(ctx, shape, box, effectiveRadius, opts?.chamfers);
  ctx.clip();

  if (alphaBounds.hasAlpha) {
    if (opts?.backdropPrimary !== 'transparent') {
      drawFrameBackdrop(ctx, box, opts?.backdropPrimary || backdropSecondary, backdropSecondary);
    }
    drawCutoutPortrait(
      ctx,
      img,
      alphaBounds,
      box,
      canvasW,
      canvasH,
      zoom,
      panX,
      panY,
      photoStyle,
      rimColor,
      photoRotation,
      photoCrop,
      true,
      photoAdj,
    );
  } else {
    drawPhotoCover(
      ctx,
      img,
      box,
      canvasW,
      canvasH,
      zoom,
      panX,
      panY,
      photoStyle,
      photoRotation,
      photoCrop,
      0.38,
      1.02,
      false,
      photoAdj,
    );
    if (photoStyle === 'duotone') {
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = rimColor;
      ctx.fillRect(box.x, box.y, box.width, box.height);
    }
  }
  ctx.restore();

  if (effectiveBorderW && effectiveBorderW > 0) {
    ctx.save();
    tracePhotoFramePath(ctx, shape, box, effectiveRadius, opts?.chamfers);
    ctx.lineWidth = effectiveBorderW;
    ctx.strokeStyle = effectiveBorderColor;
    ctx.stroke();
    ctx.restore();
  }

  return box;
}

function buildHighlightMask(text: string, highlights: TextHighlight[]): Array<TextHighlight | null> {
  const mask = Array<TextHighlight | null>(text.length).fill(null);
  for (const h of highlights) {
    if (!h.text || !h.text.trim()) continue;
    const start = Math.max(0, Math.min(text.length, h.start));
    const end = Math.max(start, Math.min(text.length, h.end));
    if (text.slice(start, end) === h.text) {
      for (let i = start; i < end; i++) mask[i] = h;
    } else {
      const idx = text.indexOf(h.text);
      if (idx >= 0) {
        for (let i = idx; i < idx + h.text.length; i++) mask[i] = h;
      }
    }
  }
  return mask;
}

function tokenizeLine(
  line: string,
  lineStartIndex: number,
  mask: Array<TextHighlight | null>,
): WordToken[] {
  const tokens: WordToken[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    const raw = match[0];
    const wordStart = lineStartIndex + match.index;
    const segments: TextSegment[] = [];
    let currentText = '';
    let currentHi: TextHighlight | null = mask[wordStart] ?? null;

    const pushSeg = (txt: string, hi: TextHighlight | null) => {
      segments.push({
        text: txt,
        highlighted: !!hi,
        highlightId: hi?.id,
        bgColor: hi?.bgColor,
        textColor: hi?.textColor,
        style: hi?.style,
      });
    };

    for (let i = 0; i < raw.length; i++) {
      const hi = mask[wordStart + i] ?? null;
      const sameGroup =
        (hi === null && currentHi === null) ||
        (hi !== null &&
          currentHi !== null &&
          hi.id === currentHi.id &&
          hi.bgColor === currentHi.bgColor &&
          hi.textColor === currentHi.textColor);
      if (!sameGroup && currentText.length > 0) {
        pushSeg(currentText, currentHi);
        currentText = raw[i];
        currentHi = hi;
      } else {
        currentText += raw[i];
      }
    }

    if (currentText.length > 0) {
      pushSeg(currentText, currentHi);
    }

    const spaceIdx = wordStart + raw.length;
    const trailingSpaceHighlight =
      match.index + raw.length < line.length ? (mask[spaceIdx] ?? null) : null;
    tokens.push({ raw, segments, trailingSpaceHighlight });
  }

  return tokens;
}

function createBackgroundGradientFill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  grad: BackgroundGradient,
): CanvasGradient | string {
  const colors = (grad.colors || []).filter((c) => /^#[0-9a-f]{3,8}$/i.test(c) || c.startsWith('rgb'));
  if (colors.length === 0) return '#0f172a';
  if (colors.length === 1) return colors[0];

  let cg: CanvasGradient;
  if (grad.type === 'radial') {
    const cx = x + w * 0.5;
    const cy = y + h * 0.42;
    const r = Math.max(w, h) * 0.78;
    cg = ctx.createRadialGradient(cx, cy, Math.max(8, r * 0.06), cx, cy, r);
  } else {
    const rad = (((grad.angle ?? 135) - 90) * Math.PI) / 180;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const halfSpan = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
    const dx = Math.cos(rad) * halfSpan;
    const dy = Math.sin(rad) * halfSpan;
    cg = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  }

  const last = colors.length - 1;
  colors.forEach((col, i) => {
    cg.addColorStop(i / last, col);
  });
  return cg;
}

function drawBrushStrokeHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  yCenter: number,
  width: number,
  fontSize: number,
  bgColor: string,
  style: 'brush' | 'ribbon' | 'text' = 'brush',
): void {
  const padX = style === 'ribbon' ? Math.max(18, fontSize * 0.36) : Math.max(16, fontSize * 0.32);
  const h = style === 'ribbon' ? fontSize * 1.24 : fontSize * 1.18;
  const rx = x - padX;
  const ry = yCenter - h * 0.52;
  const rw = width + padX * 2;

  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.fillStyle = bgColor;

  if (style === 'ribbon') {
    ctx.fillRect(rx, ry, rw, h);
    ctx.restore();
    return;
  }

  // Organic deterministic brush-marker strokes on left & right ends
  const bristleCount = 9;
  const seed = Math.abs(Math.round(x * 0.37 + yCenter * 0.71)) + 13;
  const jit = (i: number, amp: number) => Math.sin(seed * 1.31 + i * 2.17) * amp;

  ctx.beginPath();
  ctx.moveTo(rx + 6, ry + 2);
  ctx.quadraticCurveTo(rx + rw * 0.5, ry - 3, rx + rw - 6, ry + 2);

  // Right jagged brush tips
  for (let i = 0; i <= bristleCount; i++) {
    const t = i / bristleCount;
    const by = ry + t * h;
    const bx = rx + rw + jit(i + 5, 11) + (i % 2 === 0 ? 5 : -4);
    ctx.lineTo(bx, by);
  }

  ctx.quadraticCurveTo(rx + rw * 0.5, ry + h + 3, rx + 6, ry + h - 1);

  // Left jagged brush tips
  for (let i = bristleCount; i >= 0; i--) {
    const t = i / bristleCount;
    const by = ry + t * h;
    const bx = rx + jit(i + 19, 11) - (i % 2 === 0 ? 5 : -3);
    ctx.lineTo(bx, by);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawChalkboardScienceBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variantKey: string | undefined,
  chalkTag: string,
  accentColor: string,
  fontFamily: string,
): void {
  if (w <= 0 || h <= 0) return;
  const cached = getCachedBackdrop(
    `chalk:${variantKey || ''}:${chalkTag}:${accentColor}:${fontFamily}`,
    w,
    h,
    (offCtx, cw, ch) => {
      paintChalkboardScienceBackdrop(offCtx, 0, 0, cw, ch, variantKey, chalkTag, accentColor, fontFamily);
    },
  );
  if (cached) {
    ctx.drawImage(cached, x, y, w, h);
    return;
  }
  paintChalkboardScienceBackdrop(ctx, x, y, w, h, variantKey, chalkTag, accentColor, fontFamily);
}

function paintChalkboardScienceBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variantKey: string | undefined,
  chalkTag: string,
  accentColor: string,
  fontFamily: string,
): void {
  ctx.save();
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  bgGrad.addColorStop(0, '#07080b');
  bgGrad.addColorStop(0.55, '#0e1015');
  bgGrad.addColorStop(1, '#050608');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  // Subtle dusty chalkboard radial sheen
  const dust = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, 20, x + w * 0.5, y + h * 0.45, w * 0.65);
  dust.addColorStop(0, 'rgba(255,255,255,0.06)');
  dust.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = dust;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (variantKey === 'physics') {
    // Physics / Calculus formulas matching screenshot 115120
    ctx.font = `italic 600 ${Math.round(w * 0.032)}px Georgia, serif`;
    ctx.fillText('Sₙ = π(R² - (R - h)²)', x + w * 0.03, y + h * 0.27);
    ctx.fillText('f(x)', x + w * 0.25, y + h * 0.46);
    ctx.fillText('S = ½', x + w * 0.26, y + h * 0.37);
    ctx.fillText('A₀ / 2 + Σ Aₙ', x + w * 0.69, y + h * 0.65);
    ctx.fillText('(b² + c² - a²)²', x + w * 0.67, y + h * 0.14);
    ctx.fillText('2c', x + w * 0.75, y + h * 0.21);

    // Top-left circuit resistor ladder
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const rx = x + w * (0.04 + i * 0.065);
      ctx.strokeRect(rx, y + h * 0.05, w * 0.042, h * 0.055);
      ctx.beginPath();
      ctx.moveTo(rx + w * 0.021, y + h * 0.105);
      ctx.lineTo(rx + w * 0.021, y + h * 0.14);
      ctx.stroke();
    }

    // Left curve plot
    ctx.beginPath();
    ctx.moveTo(x + w * 0.07, y + h * 0.36);
    ctx.lineTo(x + w * 0.07, y + h * 0.51);
    ctx.lineTo(x + w * 0.22, y + h * 0.51);
    ctx.moveTo(x + w * 0.075, y + h * 0.49);
    ctx.bezierCurveTo(x + w * 0.11, y + h * 0.37, x + w * 0.15, y + h * 0.51, x + w * 0.21, y + h * 0.41);
    ctx.stroke();

    // Right unit circle graph
    const ucx = x + w * 0.87;
    const ucy = y + h * 0.37;
    const ur = w * 0.095;
    ctx.beginPath();
    ctx.arc(ucx, ucy, ur, 0, Math.PI * 2);
    ctx.moveTo(ucx - ur * 1.25, ucy);
    ctx.lineTo(ucx + ur * 1.25, ucy);
    ctx.moveTo(ucx, ucy - ur * 1.25);
    ctx.lineTo(ucx, ucy + ur * 1.25);
    ctx.moveTo(ucx, ucy);
    ctx.lineTo(ucx + ur * 0.65, ucy - ur * 0.72);
    ctx.stroke();

    // Wireframe prism
    ctx.beginPath();
    ctx.moveTo(x + w * 0.57, y + h * 0.38);
    ctx.lineTo(x + w * 0.70, y + h * 0.34);
    ctx.lineTo(x + w * 0.68, y + h * 0.50);
    ctx.closePath();
    ctx.stroke();
  } else {
    // Chemistry / Math formulas matching screenshots 114944, 114743, 115037
    ctx.font = `italic 600 ${Math.round(w * 0.032)}px Georgia, serif`;
    ctx.fillText('x = √(a² - b²) / 2', x + w * 0.025, y + h * 0.15);
    ctx.fillText('100,24', x + w * 0.055, y + h * 0.31);
    ctx.fillText('2H₂ + O₂', x + w * 0.028, y + h * 0.46);
    ctx.fillText('2H₂O', x + w * 0.145, y + h * 0.58);
    ctx.fillText('H', x + w * 0.195, y + h * 0.71);
    ctx.fillText('2π · σ²', x + w * 0.62, y + h * 0.67);

    // Chalk test tube left bottom
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x + w * 0.045, y + h * 0.53, w * 0.068, h * 0.21, [6, 6, 30, 30]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.062, y + h * 0.63);
    ctx.lineTo(x + w * 0.095, y + h * 0.68);
    ctx.stroke();

    // Red atom orbital behind portrait
    ctx.save();
    ctx.strokeStyle = accentColor === '#ffffff' ? '#ef4444' : accentColor;
    ctx.lineWidth = 3.2;
    const ax = x + w * 0.355;
    const ay = y + h * 0.33;
    for (let r = 0; r < 3; r++) {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate((r * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.095, w * 0.032, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Right side DNA double helix
    ctx.lineWidth = 2.6;
    const hx = x + w * 0.89;
    ctx.beginPath();
    for (let step = 0; step <= 24; step++) {
      const py = y + h * 0.06 + (step / 24) * h * 0.68;
      const dx = Math.sin(step * 0.55) * (w * 0.055);
      if (step === 0) ctx.moveTo(hx + dx, py);
      else ctx.lineTo(hx + dx, py);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let step = 0; step <= 24; step++) {
      const py = y + h * 0.06 + (step / 24) * h * 0.68;
      const dx = -Math.sin(step * 0.55) * (w * 0.055);
      if (step === 0) ctx.moveTo(hx + dx, py);
      else ctx.lineTo(hx + dx, py);
    }
    ctx.stroke();
    for (let step = 2; step < 24; step += 2) {
      const py = y + h * 0.06 + (step / 24) * h * 0.68;
      const dx = Math.sin(step * 0.55) * (w * 0.055);
      ctx.beginPath();
      ctx.moveTo(hx - dx, py);
      ctx.lineTo(hx + dx, py);
      ctx.stroke();
    }

    // Chalk tag text ("বিষাক্ত মানব" / "Copy Caption")
    if (chalkTag.trim()) {
      ctx.save();
      const tagX = variantKey === 'abbu' ? x + w * 0.77 : x + w * 0.31;
      const tagY = variantKey === 'abbu' ? y + h * 0.25 : y + h * 0.62;
      ctx.translate(tagX, tagY);
      ctx.rotate(-0.14);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = `700 ${Math.round(w * 0.038)}px ${fontFamily}`;
      ctx.fillText(chalkTag.trim(), 0, 0, w * 0.26);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawTornPaperEdgePath(
  ctx: CanvasRenderingContext2D,
  W: number,
  splitY: number,
  H: number,
  seed = 17,
): void {
  ctx.beginPath();
  ctx.moveTo(0, splitY);
  const segments = 68;
  for (let i = 0; i <= segments; i++) {
    const px = (i / segments) * W;
    const wave1 = Math.sin(i * 0.55 + seed) * 26;
    const wave2 = Math.cos(i * 1.45 + seed * 1.7) * 16;
    const wave3 = Math.sin(i * 3.1 + seed * 0.4) * 10;
    const py = splitY + wave1 + wave2 + wave3;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
}

function drawCrimsonFabricTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
): void {
  if (w <= 0 || h <= 0) return;
  const cached = getCachedBackdrop(`fabric:${c1}:${c2}`, w, h, (offCtx, cw, ch) => {
    paintCrimsonFabricTexture(offCtx, 0, 0, cw, ch, c1, c2);
  });
  if (cached) {
    ctx.drawImage(cached, x, y, w, h);
    return;
  }
  paintCrimsonFabricTexture(ctx, x, y, w, h, c1, c2);
}

function paintCrimsonFabricTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let gx = x; gx < x + w; gx += 12) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let gy = y; gy < y + h; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTikTokSocialFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  y: number,
  h: number,
  leftText: string,
  rightText: string,
  bgColor: string,
  textColor: string,
  fontFamily: string,
  options?: {
    hideAuthor?: boolean;
    hideFooter?: boolean;
    runAuthor?: (fn: () => void) => void;
    runFooter?: (fn: () => void) => void;
  },
): void {
  const leftClean = leftText.trim();
  const rightClean = rightText.trim();
  const showLeft = !options?.hideAuthor && leftClean.length > 0;
  const showRight = !options?.hideFooter && rightClean.length > 0;
  if (!showLeft && !showRight) return;

  const cy = y + h / 2;
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, y, W, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, cy);
  ctx.lineTo(W * 0.085, cy);
  ctx.moveTo(W * 0.915, cy);
  ctx.lineTo(W * 0.97, cy);
  ctx.stroke();

  if (showLeft && showRight) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(W * 0.495, cy - 16, 2, 32);
  }
  ctx.restore();

  const drawLeftAuthor = () => {
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = `700 25px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(leftClean, W * 0.105, cy + 1, showRight ? W * 0.36 : W * 0.78);
    ctx.restore();
  };

  const drawRightFooter = () => {
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = `700 23px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(rightClean, W * 0.895, cy + 1, showLeft ? W * 0.36 : W * 0.78);
    ctx.restore();
  };

  if (showLeft) {
    if (options?.runAuthor) options.runAuthor(drawLeftAuthor);
    else drawLeftAuthor();
  }
  if (showRight) {
    if (options?.runFooter) options.runFooter(drawRightFooter);
    else drawRightFooter();
  }
}

function measureWordLine(ctx: CanvasRenderingContext2D, tokens: WordToken[], spaceWidth: number): number {
  if (tokens.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < tokens.length; i++) {
    total += ctx.measureText(tokens[i].raw).width;
    if (i < tokens.length - 1) total += spaceWidth;
  }
  return total;
}

function wrapWordTokens(
  ctx: CanvasRenderingContext2D,
  tokens: WordToken[],
  maxWidth: number,
  spaceWidth: number,
): WordToken[][] {
  if (tokens.length === 0) return [];
  const lines: WordToken[][] = [];
  let currentLine: WordToken[] = [tokens[0]];
  let currentWidth = ctx.measureText(tokens[0].raw).width;

  for (let i = 1; i < tokens.length; i++) {
    const wordWidth = ctx.measureText(tokens[i].raw).width;
    if (currentWidth + spaceWidth + wordWidth <= maxWidth) {
      currentLine.push(tokens[i]);
      currentWidth += spaceWidth + wordWidth;
    } else {
      lines.push(currentLine);
      currentLine = [tokens[i]];
      currentWidth = wordWidth;
    }
  }
  lines.push(currentLine);
  return lines;
}

function splitIntoTwoBalancedLines(
  ctx: CanvasRenderingContext2D,
  tokens: WordToken[],
  spaceWidth: number,
): WordToken[][] {
  if (tokens.length <= 1) return [tokens];
  let bestIndex = 1;
  let bestDiff = Infinity;

  for (let i = 1; i < tokens.length; i++) {
    const w1 = measureWordLine(ctx, tokens.slice(0, i), spaceWidth);
    const w2 = measureWordLine(ctx, tokens.slice(i), spaceWidth);
    const diff = Math.abs(w1 - w2);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIndex = i;
    }
  }
  return [tokens.slice(0, bestIndex), tokens.slice(bestIndex)];
}

function drawCustomLogo(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  slot: LogoSlot,
  img: HTMLImageElement,
  settings: LogoSettings,
): RectBox {
  const scaleFactor = Math.max(0.25, Math.min(2, (settings.scale || 100) / 100));
  const shape = settings.shape ?? 'original';
  const isAuthorSquare = slot.variant === 'author-square';

  let drawW: number;
  let drawH: number;

  if (isAuthorSquare) {
    const size = Math.min(slot.maxWidth, slot.maxHeight) * scaleFactor;
    drawW = size;
    drawH = size;
  } else if (shape === 'circle') {
    const diameter = Math.min(slot.maxWidth, slot.maxHeight * 1.2) * scaleFactor;
    drawW = diameter;
    drawH = diameter;
  } else {
    const fit = Math.min(slot.maxWidth / img.naturalWidth, slot.maxHeight / img.naturalHeight);
    drawW = img.naturalWidth * fit * scaleFactor;
    drawH = img.naturalHeight * fit * scaleFactor;
  }

  let anchorX = slot.x + slot.maxWidth / 2;
  if (slot.align === 'left') anchorX = slot.x + drawW / 2;
  else if (slot.align === 'right') anchorX = slot.x + slot.maxWidth - drawW / 2;

  const anchorY = slot.y + slot.maxHeight / 2;
  const cx = anchorX + (settings.x / 100) * (canvasW * 0.45);
  const cy = anchorY + (settings.y / 100) * (canvasH * 0.45);
  const left = cx - drawW / 2;
  const top = cy - drawH / 2;

  if (isAuthorSquare && shape === 'original') {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2, Math.round(drawW * 0.055));
    ctx.fillRect(left, top, drawW, drawH);
    ctx.strokeRect(left, top, drawW, drawH);

    const inset = Math.max(2, Math.round(drawW * 0.045));
    const iw = Math.max(4, drawW - inset * 2);
    const ih = Math.max(4, drawH - inset * 2);
    ctx.beginPath();
    ctx.rect(left + inset, top + inset, iw, ih);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const coverScale = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
    const cw = img.naturalWidth * coverScale;
    const ch = img.naturalHeight * coverScale;
    ctx.drawImage(img, cx - cw / 2, cy - ch / 2, cw, ch);
    ctx.restore();
    return { x: left, y: top, width: drawW, height: drawH };
  }

  const badgeStyle = settings.badgeStyle ?? 'none';
  const showBadge =
    badgeStyle === 'white' ||
    badgeStyle === 'frosted' ||
    (badgeStyle === 'auto' && slot.surfaceIsDark);

  const padX = shape === 'circle' ? Math.max(5, Math.round(drawW * 0.08)) : slot.padX ?? Math.max(10, Math.round(drawH * 0.22));
  const padY = shape === 'circle' ? padX : slot.padY ?? Math.max(6, Math.round(drawH * 0.14));

  const badgeX = left - padX;
  const badgeY = top - padY;
  const badgeW = drawW + padX * 2;
  const badgeH = drawH + padY * 2;

  const getRadius = (w: number, h: number) =>
    shape === 'circle'
      ? Math.max(w, h) / 2
      : shape === 'square'
      ? 0
      : shape === 'rounded'
      ? Math.round(Math.min(w, h) * 0.22)
      : shape === 'pill'
      ? Math.round(Math.min(w, h) / 2)
      : slot.pillRadius ?? Math.round(w / 2);

  ctx.save();

  if (showBadge) {
    const r = getRadius(badgeW, badgeH);
    ctx.save();
    ctx.shadowColor = badgeStyle === 'frosted' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = Math.max(8, Math.round(badgeH * 0.18));
    ctx.shadowOffsetY = Math.max(2, Math.round(badgeH * 0.04));
    ctx.fillStyle =
      badgeStyle === 'frosted'
        ? slot.surfaceIsDark
          ? 'rgba(255, 255, 255, 0.34)'
          : 'rgba(241, 245, 249, 0.72)'
        : 'rgba(255, 255, 255, 0.97)';

    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(badgeW, badgeH) / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    } else {
      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, r);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (shape === 'original') {
    ctx.drawImage(img, left, top, drawW, drawH);
  } else {
    ctx.save();
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(cx, cy, drawW / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const coverScale = Math.max(drawW / img.naturalWidth, drawH / img.naturalHeight);
      const cw = img.naturalWidth * coverScale;
      const ch = img.naturalHeight * coverScale;
      ctx.drawImage(img, cx - cw / 2, cy - ch / 2, cw, ch);
    } else {
      const r = getRadius(drawW, drawH);
      drawRoundedRect(ctx, left, top, drawW, drawH, r);
      ctx.clip();
      if (isAuthorSquare) {
        const coverScale = Math.max(drawW / img.naturalWidth, drawH / img.naturalHeight);
        const cw = img.naturalWidth * coverScale;
        const ch = img.naturalHeight * coverScale;
        ctx.drawImage(img, cx - cw / 2, cy - ch / 2, cw, ch);
      } else {
        ctx.drawImage(img, left, top, drawW, drawH);
      }
    }
    ctx.restore();
  }

  ctx.restore();

  return showBadge
    ? { x: badgeX, y: badgeY, width: badgeW, height: badgeH }
    : { x: left, y: top, width: drawW, height: drawH };
}

function drawDefaultBrandBadge(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  slot: LogoSlot,
  settings: LogoSettings,
  accentColor: string,
  photoImg?: HTMLImageElement | null,
  photoDeleted?: boolean,
): RectBox {
  const scaleFactor = Math.max(0.25, Math.min(2, (settings.scale || 100) / 100));
  const isAuthorSquare = slot.variant === 'author-square';
  const size = isAuthorSquare
    ? Math.min(slot.maxWidth, slot.maxHeight) * scaleFactor
    : Math.min(slot.maxHeight, 72) * scaleFactor;

  let anchorX = slot.x + slot.maxWidth / 2;
  if (slot.align === 'left') anchorX = slot.x + size / 2;
  else if (slot.align === 'right') anchorX = slot.x + slot.maxWidth - size / 2;

  anchorX += (settings.x / 100) * (canvasW * 0.45);
  const anchorY = slot.y + slot.maxHeight / 2 + (settings.y / 100) * (canvasH * 0.45);
  const left = anchorX - size / 2;
  const top = anchorY - size / 2;

  if (isAuthorSquare) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(2, Math.round(size * 0.055));
    ctx.fillRect(left, top, size, size);
    ctx.strokeRect(left, top, size, size);

    const inset = Math.max(2, Math.round(size * 0.045));
    const iw = Math.max(4, size - inset * 2);
    const ih = Math.max(4, size - inset * 2);
    if (photoImg && photoImg.naturalWidth > 0 && !photoDeleted) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left + inset, top + inset, iw, ih);
      ctx.clip();
      ctx.filter = 'grayscale(100%) contrast(1.18)';
      const sc = Math.max(iw / photoImg.naturalWidth, ih / photoImg.naturalHeight);
      const dw = photoImg.naturalWidth * sc;
      const dh = photoImg.naturalHeight * sc;
      ctx.drawImage(photoImg, anchorX - dw / 2, anchorY - dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#111827';
      ctx.font = `900 ${Math.round(size * 0.44)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✒️', anchorX, anchorY + 1);
    }
    ctx.restore();
    return { x: left, y: top, width: size, height: size };
  }

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = accentColor;
  drawRoundedRect(ctx, left, top, size, size, Math.round(size * 0.26));
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = isDarkColor(accentColor) ? '#ffffff' : '#111827';
  ctx.font = `900 ${Math.round(size * 0.55)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('“', anchorX, anchorY + size * 0.14);
  ctx.restore();

  return { x: left, y: top, width: size, height: size };
}

interface FrameTextGroupOptions {
  hideAuthor?: boolean;
  authorOffsetX?: number;
  authorOffsetY?: number;
  dateOffsetX?: number;
  dateOffsetY?: number;
  footerOffsetX?: number;
  footerOffsetY?: number;
  authorOpacity?: number;
  dateOpacity?: number;
  footerOpacity?: number;
}

function drawTemplateFrame(
  ctx: CanvasRenderingContext2D,
  template: CardTemplate,
  palette: TemplatePalette,
  qs: QuoteSettings,
  font: FontPreset,
  photoImg: HTMLImageElement | null,
  photoZoom: number,
  photoPanX: number,
  photoPanY: number,
  photoDeleted: boolean,
  photoRotation: number,
  photoCrop: PhotoCrop | null | undefined,
  drawPhotoWithFrame: boolean,
  websiteUrl: string,
  dateText: string,
  kickerText: string,
  footerCtaText: string,
  hideDateBadge: boolean,
  hideFooter: boolean,
  photoAdj?: PhotoAdjustments,
  bgGradient?: BackgroundGradient,
  textOpts?: FrameTextGroupOptions,
): {
  logoSlot: LogoSlot;
  photoHitBox: RectBox;
  authorHitBoxes: RectBox[];
  dateHitBoxes: RectBox[];
  footerHitBoxes: RectBox[];
} {
  const W = template.canvasWidth;
  const H = template.canvasHeight;
  const quoteScale = Math.max(0.5, Math.min(1.6, (qs.quoteMarkSizePercent || 100) / 100));
  const showQuotes = qs.showQuoteMarks && qs.quoteMarkStyle !== 'none';
  const trimmedUrl = (websiteUrl ?? '').trim();
  const categoryLabel = (kickerText ?? '').trim();
  const trimmedDate = (dateText ?? '').trim();
  const trimmedCta = (footerCtaText ?? '').trim();
  const trimmedSource = (qs.sourceText ?? '').trim();
  const shouldDrawPhoto = drawPhotoWithFrame && !photoDeleted;
  const hideAuthor = Boolean(textOpts?.hideAuthor);
  const authorOffsetX = textOpts?.authorOffsetX ?? 0;
  const authorOffsetY = textOpts?.authorOffsetY ?? 0;
  const dateOffsetX = textOpts?.dateOffsetX ?? 0;
  const dateOffsetY = textOpts?.dateOffsetY ?? 0;
  const footerOffsetX = textOpts?.footerOffsetX ?? 0;
  const footerOffsetY = textOpts?.footerOffsetY ?? 0;
  const authorOpacity = textOpts?.authorOpacity ?? 1;
  const dateOpacity = textOpts?.dateOpacity ?? 1;
  const footerOpacity = textOpts?.footerOpacity ?? 1;

  const authorHitBoxes: RectBox[] = [];
  const dateHitBoxes: RectBox[] = [];
  const footerHitBoxes: RectBox[] = [];

  const runOffsetGroup = (
    ox: number,
    oy: number,
    opacityVal: number,
    boxesOut: RectBox[],
    fn: () => void,
  ) => {
    const clampedAlpha = Math.max(0, Math.min(1, opacityVal));
    if (clampedAlpha <= 0) return;
    const dx = ox * W;
    const dy = oy * H;
    const origFillText = ctx.fillText.bind(ctx);
    const origStrokeText = ctx.strokeText.bind(ctx);

    const recordTextHitBox = (text: string, x: number, y: number, maxWidth?: number) => {
      const clean = String(text ?? '').trim();
      if (!clean) return;
      const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font || '');
      const fSize = m ? parseFloat(m[1]) : 24;
      const measured = ctx.measureText(clean).width;
      const w = maxWidth ? Math.min(measured, maxWidth) : measured;
      const h = fSize * 1.25;

      let bx = x;
      if (ctx.textAlign === 'center') bx = x - w / 2;
      else if (ctx.textAlign === 'right' || ctx.textAlign === 'end') bx = x - w;

      let by = y;
      if (ctx.textBaseline === 'middle') by = y - h / 2;
      else if (ctx.textBaseline === 'bottom' || ctx.textBaseline === 'alphabetic' || ctx.textBaseline === 'ideographic') {
        by = y - h * 0.85;
      }

      const padX = Math.max(16, fSize * 0.45);
      const padY = Math.max(14, fSize * 0.4);
      boxesOut.push({
        x: bx + dx - padX,
        y: by + dy - padY,
        width: Math.max(48, w + padX * 2),
        height: Math.max(38, h + padY * 2),
      });
    };

    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * clampedAlpha;
    if (dx !== 0 || dy !== 0) {
      ctx.translate(dx, dy);
    }
    ctx.fillText = ((text: string, x: number, y: number, maxWidth?: number) => {
      recordTextHitBox(text, x, y, maxWidth);
      if (maxWidth !== undefined) origFillText(text, x, y, maxWidth);
      else origFillText(text, x, y);
    }) as typeof ctx.fillText;
    ctx.strokeText = ((text: string, x: number, y: number, maxWidth?: number) => {
      recordTextHitBox(text, x, y, maxWidth);
      if (maxWidth !== undefined) origStrokeText(text, x, y, maxWidth);
      else origStrokeText(text, x, y);
    }) as typeof ctx.strokeText;

    try {
      fn();
    } finally {
      ctx.fillText = origFillText;
      ctx.strokeText = origStrokeText;
      ctx.restore();
    }
  };

  const runAuthorGroup = (fn: () => void) =>
    runOffsetGroup(authorOffsetX, authorOffsetY, authorOpacity, authorHitBoxes, fn);
  const runDateGroup = (fn: () => void) =>
    runOffsetGroup(dateOffsetX, dateOffsetY, dateOpacity, dateHitBoxes, fn);
  const runFooterGroup = (fn: () => void) =>
    runOffsetGroup(footerOffsetX, footerOffsetY, footerOpacity, footerHitBoxes, fn);

  let renderedPhotoBox: RectBox = template.photoBox;

  const drawQuotePhoto = (box: RectBox, opts: PhotoFrameOptions) => {
    renderedPhotoBox = drawQuotePhotoBox(
      ctx,
      photoImg,
      box,
      W,
      H,
      photoZoom,
      photoPanX,
      photoPanY,
      qs.photoStyle,
      qs.photoRimColor,
      photoRotation,
      photoCrop,
      opts,
      photoAdj,
    );
  };

  const drawNewsPhoto = (
    box: RectBox,
    opts?: {
      shape?: 'rect' | 'rounded' | 'chamfer';
      radius?: number | [number, number, number, number];
      chamfers?: [number, number, number, number];
      backdropPrimary?: string;
      borderWidth?: number;
      borderColor?: string;
    },
  ) => {
    renderedPhotoBox = drawNewsPhotoBox(
      ctx,
      photoImg,
      box,
      W,
      H,
      photoZoom,
      photoPanX,
      photoPanY,
      qs.photoStyle,
      qs.photoRimColor,
      palette.bgSecondary,
      photoDeleted,
      photoRotation,
      photoCrop,
      opts,
      photoAdj,
    );
  };

  const done = (logoSlot: LogoSlot) => ({
    logoSlot,
    photoHitBox: renderedPhotoBox,
    authorHitBoxes,
    dateHitBoxes,
    footerHitBoxes,
  });

  switch (template.styleType) {
    case 'quote-arc-halftone': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        drawHalftoneDots(ctx, 20, 20, W - 40, H - 40, 24, 2.8, palette.accent, 0.1);
        ctx.save();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 86;
        ctx.beginPath();
        ctx.arc(W * 1.38, H * 0.69, W * 0.72, Math.PI * 0.86, Math.PI * 1.38);
        ctx.stroke();

        ctx.strokeStyle = palette.footerBg;
        ctx.lineWidth = 72;
        ctx.beginPath();
        ctx.arc(-W * 0.08, H * 1.04, W * 0.38, Math.PI * 1.48, Math.PI * 1.98);
        ctx.stroke();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = palette.footerBg;
        ctx.beginPath();
        ctx.arc(W * 0.85, H * 0.05, 118, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '900 120px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('”', W * 0.85, H * 0.065);
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, 'bold-block', W * 0.12, H * 0.205, 58 * quoteScale, qs.quoteMarkColor, false);
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.35, H * 0.675, 116 * quoteScale, qs.quoteMarkColor, true);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle)) {
        runAuthorGroup(() => {
          const cardW = W * 0.44;
          const cardX = W * 0.47;
          const cardY = H * 0.78;
          const cardH = qs.sourceText.trim() ? 186 : 164;

          ctx.save();
          ctx.shadowColor = 'rgba(15,23,42,0.18)';
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 12;
          ctx.fillStyle = qs.cardSurfaceColor || palette.badgeBg;
          drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
          ctx.fill();
          ctx.shadowColor = 'transparent';

          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#111827';
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, cardX + 34, cardY + 28, cardW - 68);

          ctx.fillStyle = qs.authorTitleColor || '#334155';
          ctx.font = `500 25px ${font.family}`;
          const titleLines = wrapLines(ctx, qs.authorTitle, cardW - 68).slice(0, 2);
          titleLines.forEach((line, idx) => ctx.fillText(line, cardX + 34, cardY + 84 + idx * 32));

          if (qs.sourceText.trim()) {
            ctx.fillStyle = palette.accent;
            ctx.font = `600 20px ${font.family}`;
            ctx.fillText(qs.sourceText.trim(), cardX + 34, cardY + 84 + Math.max(1, titleLines.length) * 32 + 4, cardW - 68);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, W * 0.085, H * 0.89, 40, palette.accent, '#ffffff');
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const metaText = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, metaText, W * 0.085, H * 0.128, 38, palette.badgeBg, palette.badgeText, 19, 'left', 19);
        });
      }

      if (!hideFooter && (trimmedUrl || trimmedCta)) {
        runFooterGroup(() => {
          if (trimmedUrl) {
            ctx.save();
            ctx.fillStyle = palette.accent;
            ctx.font = `700 26px ${font.family}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedUrl, W * 0.19, H * 0.088);
            ctx.restore();
          }

          if (trimmedCta) {
            ctx.save();
            ctx.fillStyle = '#334155';
            ctx.font = `700 23px ${font.family}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedCta, W * 0.085, H * 0.948, W * 0.36);
            ctx.restore();
          }
        });
      }

      return done({ x: W * 0.085, y: H * 0.055, maxWidth: 110, maxHeight: 90, align: 'left', surfaceIsDark: false });
    }

    case 'quote-dramatic-gradient': {
      const grad = ctx.createRadialGradient(W * 0.72, H * 0.42, W * 0.08, W * 0.35, H * 0.55, W * 1.15);
      grad.addColorStop(0, palette.accent);
      grad.addColorStop(0.42, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W * 0.55, 0);
        ctx.lineTo(W * 0.12, H * 0.65);
        ctx.lineTo(0, H * 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(W * 0.085, H * 0.56);
        ctx.lineTo(W * 0.085, H * 0.615);
        ctx.lineTo(W * 0.43, H * 0.615);
        ctx.stroke();
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.11, H * 0.17, 74 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideDateBadge && (categoryLabel || trimmedSource || trimmedDate)) {
        runDateGroup(() => {
          const bx = W * 0.085;
          const by = H * 0.068;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 26px ${font.family}`;
          const topLine = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ') || trimmedSource;
          ctx.fillText(topLine, bx, by - 10, W * 0.56);
          if (topLine !== trimmedSource && trimmedSource) {
            ctx.fillStyle = 'rgba(255,255,255,0.78)';
            ctx.font = `500 20px ${font.family}`;
            ctx.fillText(trimmedSource, bx, by + 18, W * 0.56);
          }
          ctx.restore();
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle)) {
        const bottomGrad = ctx.createLinearGradient(0, H * 0.72, 0, H);
        bottomGrad.addColorStop(0, 'rgba(2,23,66,0)');
        bottomGrad.addColorStop(0.55, `${palette.bgSecondary}88`);
        bottomGrad.addColorStop(1, `${palette.bgSecondary}dd`);
        ctx.fillStyle = bottomGrad;
        ctx.fillRect(0, H * 0.72, W * 0.56, H * 0.28);

        runAuthorGroup(() => {
          const ax = W * 0.085;
          const ay = H * 0.77;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `800 50px ${font.family}`;
          const nameLines = wrapLines(ctx, qs.authorName, W * 0.5).slice(0, 2);
          nameLines.forEach((line, idx) => ctx.fillText(line, ax, ay + idx * 58));

          ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
          ctx.font = `500 27px ${font.family}`;
          const titleY = ay + Math.max(1, nameLines.length) * 58 + 10;
          wrapLines(ctx, qs.authorTitle, W * 0.5)
            .slice(0, 2)
            .forEach((line, idx) => ctx.fillText(line, ax, titleY + idx * 34));
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.86)';
          ctx.font = `600 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.92, H * 0.955, W * 0.45);
          ctx.restore();
        });
      }

      return done({ x: W * 0.72, y: H * 0.04, maxWidth: 260, maxHeight: 74, align: 'right', surfaceIsDark: true });
    }

    case 'quote-dark-glass-rating': {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.5, W * 0.85);
      grad.addColorStop(0, palette.bgSecondary);
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(W * 0.32, H * 0.46, W * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(W * 0.62, H * 0.72, W * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        drawHalftoneDots(ctx, W * 0.68, H * 0.82, 360, 260, 26, 4.5, palette.accent, 0.25);
        ctx.restore();
      }

      const cx = W * 0.145;
      const cy = H * 0.22;
      const cw = W * 0.735;
      const ch = H * 0.59;

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#0b2566';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 40;
      drawRoundedRect(ctx, cx, cy, cw, ch, [24, 240, 24, 24]);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(96,165,250,0.22)';
      ctx.stroke();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'circle',
          borderWidth: 8,
          borderColor: '#ffffff',
          backdropColor: palette.bgSecondary,
          backdropSecondary: palette.bgPrimary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, cx + 60, cy - 12, 130 * quoteScale, qs.quoteMarkColor);
        drawQuoteMark(ctx, qs.quoteMarkStyle, cx + cw - 65, cy + ch + 5, 130 * quoteScale, qs.quoteMarkColor, true);
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.92, H * 0.078, 44, palette.badgeBg, palette.badgeText, 22, 'right', 20);
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, cx + 74, cy + 68, cw * 0.52);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, cx + 74, cy + 116, cw * 0.54);
          }
          ctx.restore();
        });
      }

      if (qs.ratingText.trim()) {
        ctx.save();
        const rx = cx + 74;
        const ry = cy + ch - 110;
        ctx.fillStyle = palette.badgeBg;
        drawRoundedRect(ctx, rx, ry, 174, 66, 33);
        ctx.fill();
        ctx.fillStyle = palette.badgeText;
        ctx.font = `800 30px ${font.family}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(qs.ratingText.trim(), rx + 87, ry + 34);
        ctx.restore();
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `600 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W / 2, H * 0.92, W * 0.84);
          ctx.restore();
        });
      }

      return done({ x: W * 0.08, y: H * 0.05, maxWidth: 220, maxHeight: 74, align: 'left', surfaceIsDark: true });
    }

    case 'quote-violet-lime-card': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(W * 0.58, H * 0.48, W * 0.42, -Math.PI * 0.35, Math.PI * 0.62);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, H * 0.6);
        ctx.lineTo(W, H * 0.6);
        ctx.stroke();
        ctx.restore();
      }

      const cx = W * 0.165;
      const cy = H * 0.235;
      const cw = W * 0.665;
      const ch = H * 0.54;

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 42;
      drawRoundedRect(ctx, cx, cy, cw, ch, [20, 260, 20, 20]);
      ctx.fill();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'circle',
          borderWidth: 10,
          borderColor: '#ffffff',
          backdropColor: palette.bgPrimary,
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, cx + 35, cy - 10, 140 * quoteScale, qs.quoteMarkColor);
        drawQuoteMark(ctx, qs.quoteMarkStyle, cx + cw - 50, cy + ch + 10, 140 * quoteScale, qs.quoteMarkColor, true);
      }

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.font = `600 23px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, W * 0.93, H * 0.072);
          ctx.restore();
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, cx + 68, cy + 88, cw * 0.52);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#475569';
            ctx.font = `500 25px ${font.family}`;
            ctx.fillText(subLine, cx + 68, cy + 138, cw * 0.54);
          }
          ctx.restore();
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          ctx.save();
          const bx = cx + 68;
          const by = cy + ch - 105;
          ctx.font = `700 26px ${font.family}`;
          const bw = Math.min(cw * 0.65, ctx.measureText(categoryLabel).width + 64);
          ctx.fillStyle = palette.badgeBg;
          drawRoundedRect(ctx, bx, by, bw, 64, 32);
          ctx.fill();
          ctx.fillStyle = palette.badgeText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(categoryLabel, bx + bw / 2, by + 33, bw - 24);
          ctx.restore();
        });
      }

      if (!hideFooter) {
        if (qs.showSocialIcons) {
          drawSocialIcons(ctx, W * 0.068, H * 0.892, 34, '#ffffff', palette.bgPrimary);
        }
        const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (footerMeta) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = palette.footerText;
            ctx.font = `700 24px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(footerMeta, W * 0.93, H * 0.908, W * 0.62);
            ctx.restore();
          });
        }
      }

      return done({ x: W * 0.07, y: H * 0.045, maxWidth: 220, maxHeight: 74, align: 'left', surfaceIsDark: true });
    }

    case 'quote-wave-testimonial': {
      ctx.fillStyle = palette.bgSecondary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.arc(W * 0.14, H * 0.95, W * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = palette.bgPrimary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.78, 0);
      ctx.bezierCurveTo(W * 1.02, H * 0.25, W * 1.06, H * 0.56, W * 0.72, H * 0.69);
      ctx.bezierCurveTo(W * 0.45, H * 0.79, W * 0.18, H * 0.74, 0, H * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = palette.accent;
          ctx.font = `700 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(topMeta, W * 0.075, H * 0.062, W * 0.65);
          ctx.restore();
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.125, H * 0.165, 118 * quoteScale, qs.quoteMarkColor);
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'circle',
          borderWidth: 14,
          borderColor: palette.accent,
          backdropColor: '#f5f3ff',
          backdropSecondary: '#e9d5ff',
          photoDeleted,
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.095;
          const ay = H * 0.63;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, ax, ay, W * 0.46);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          ctx.fillStyle = qs.authorTitleColor || '#334155';
          ctx.font = `500 25px ${font.family}`;
          wrapLines(ctx, subLine, W * 0.46)
            .slice(0, 2)
            .forEach((line, idx) => ctx.fillText(line, ax, ay + 48 + idx * 34));
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.94, H * 0.942, W * 0.56);
          ctx.restore();
        });
      }

      return done({ x: W * 0.06, y: H * 0.91, maxWidth: 240, maxHeight: 68, align: 'left', surfaceIsDark: true });
    }

    case 'quote-neon-duotone': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        const grad = ctx.createRadialGradient(W * 0.15, H * 0.1, 20, W * 0.25, H * 0.2, W * 0.75);
        grad.addColorStop(0, palette.bgSecondary);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        drawHalftoneDots(ctx, W * 0.28, 0, W * 0.72, H, 22, 2.5, palette.accent, 0.08);
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 46,
          borderWidth: qs.photoStyle === 'rim-glow' ? 7 : 0,
          borderColor: qs.photoRimColor,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.08, H * 0.072, 42, palette.badgeBg, palette.badgeText, 21, 'left', 20);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.15, H * 0.215, 118 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.08;
          const ay = H * 0.775;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `italic 700 32px ${font.family}`;
          ctx.fillText(`${qs.authorName},`, ax, ay, W * 0.45);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          ctx.fillStyle = qs.authorTitleColor || '#e2e8f0';
          ctx.font = `italic 500 24px ${font.family}`;
          wrapLines(ctx, subLine, W * 0.45)
            .slice(0, 2)
            .forEach((line, idx) => ctx.fillText(line, ax, ay + 42 + idx * 32));
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.92, H * 0.935, W * 0.52);
          ctx.restore();
        });
      }

      return done({ x: W * 0.075, y: H * 0.9, maxWidth: 240, maxHeight: 70, align: 'left', surfaceIsDark: true });
    }

    case 'quote-book-crimson-mark': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.028)';
        ctx.lineWidth = 2;
        for (let x = -H; x < W + H; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x - H * 0.4, H);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!hideDateBadge && (categoryLabel || trimmedSource || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedSource, trimmedDate].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = '#334155';
          ctx.font = `600 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(topMeta, W * 0.055, H * 0.062, W * 0.72);
          ctx.restore();
        });
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 36,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.455, H * 0.725, 195 * quoteScale, qs.quoteMarkColor, true);
      }

      if (!hideAuthor && qs.authorName) {
        runAuthorGroup(() => {
          const ax = W * 0.095;
          const ay = H * 0.655;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorTitleColor || '#475569';
          ctx.font = `600 26px ${font.family}`;
          ctx.fillText('বলেছেন:', ax, ay);

          ctx.fillStyle = qs.authorNameColor || '#111827';
          ctx.font = `800 50px ${font.family}`;
          const nameLines = wrapLines(ctx, qs.authorName, W * 0.34).slice(0, 2);
          nameLines.forEach((line, idx) => ctx.fillText(line, ax, ay + 36 + idx * 58));

          if (qs.authorTitle) {
            ctx.fillStyle = qs.authorTitleColor || '#475569';
            ctx.font = `500 23px ${font.family}`;
            ctx.fillText(qs.authorTitle, ax, ay + 42 + nameLines.length * 58, W * 0.34);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = '#334155';
          ctx.font = `700 23px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.095, H * 0.948, W * 0.78);
          ctx.restore();
        });
      }

      return done({ x: W * 0.87, y: H * 0.04, maxWidth: 96, maxHeight: 74, align: 'right', surfaceIsDark: false });
    }

    case 'quote-press-halftone': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        drawHalftoneDots(ctx, 18, 18, W - 36, H - 90, 26, 5.2, '#94a3b8', 0.12);
        ctx.save();
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(W * 0.98, H * 0.66, W * 0.45, Math.PI * 0.6, Math.PI * 1.55);
        ctx.lineTo(W, H * 0.92);
        ctx.lineTo(W * 0.56, H * 0.92);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 30,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.94, H * 0.065, 42, palette.badgeBg, palette.badgeText, 21, 'right', 20);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.115, H * 0.19, 86 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.085;
          const ay = H * 0.71;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#111827';
          ctx.font = `800 34px ${font.family}`;
          ctx.fillText(`- ${qs.authorName}`, ax, ay, W * 0.42);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#374151';
            ctx.font = `500 25px ${font.family}`;
            ctx.fillText(subLine, ax + 18, ay + 42, W * 0.42);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, H - 96, W, 14);
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 82, W, 82);
        const combined = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (combined) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = palette.footerText;
            ctx.font = `600 26px ${font.family}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(combined, W / 2, H - 41, W - 80);
            ctx.restore();
          });
        }
      }

      return done({ x: W * 0.055, y: H * 0.036, maxWidth: 260, maxHeight: 74, align: 'left', surfaceIsDark: false });
    }

    case 'quote-qa-split': {
      const topH = Math.round(H * 0.468);
      const footerH = hideFooter ? 0 : 62;

      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, topH);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.035)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(W * 0.72, topH * 0.45, 290, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f1f5f9';
        drawRoundedRect(ctx, 56, 95, W * 0.36, topH - 130, 36);
        ctx.fill();

        ctx.fillStyle = palette.bgSecondary;
        ctx.font = `800 130px ${font.family}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 56 + W * 0.18, 95 + (topH - 130) / 2);
        ctx.restore();
      }

      const qX = W * 0.72;
      const qMaxW = W * 0.46;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#111827';
      const qText = qs.questionText || 'আপনার প্রশ্ন এখানে লিখুন';
      let qFont = 50;
      let qLines: string[] = [];

      for (; qFont >= 26; qFont -= 3) {
        ctx.font = `800 ${qFont}px ${font.family}`;
        qLines = wrapLines(ctx, qText, qMaxW);
        if (qLines.length <= 4 && qLines.length * (qFont * 1.24) <= topH * 0.42) break;
      }

      const qLineH = Math.round(qFont * 1.24);
      const qStartY = Math.max(96, topH * 0.26);
      qLines.slice(0, 4).forEach((line, idx) => ctx.fillText(line, qX, qStartY + idx * qLineH));

      const afterQ = qStartY + Math.max(1, qLines.slice(0, 4).length) * qLineH + 20;
      if (qs.questionAuthor) {
        ctx.fillStyle = '#111827';
        ctx.font = `800 30px ${font.family}`;
        ctx.fillText(`- ${qs.questionAuthor}`, qX, afterQ, qMaxW);
      }
      if (qs.questionMeta) {
        ctx.fillStyle = '#475569';
        ctx.font = `600 18px ${font.family}`;
        ctx.fillText(qs.questionMeta, qX, afterQ + 46, qMaxW);
      }
      ctx.restore();

      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, topH, W, 22);

      const bottomY = topH + 22;
      const bottomH = H - bottomY - footerH;
      ctx.fillStyle = qs.cardSurfaceColor || palette.bgSecondary;
      ctx.fillRect(0, bottomY, W, bottomH);

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgSecondary,
          clipBounds: { x: 0, y: bottomY, width: W, height: bottomH },
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.955, 36, 40, palette.badgeBg, palette.badgeText, 20, 'right', 19);
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `800 34px ${font.family}`;
          ctx.fillText(`- ${qs.authorName}`, W * 0.06, H - footerH - 135, W * 0.48);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#fde68a';
            ctx.font = `500 22px ${font.family}`;
            ctx.fillText(subLine, W * 0.075, H - footerH - 92, W * 0.48);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - footerH, W, footerH);
        const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (footerMeta) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = palette.footerText;
            ctx.font = `600 22px ${font.family}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(footerMeta, W / 2, H - footerH / 2, W - 96);
            ctx.restore();
          });
        }
      }

      return done({ x: W * 0.04, y: 20, maxWidth: 160, maxHeight: 60, align: 'left', surfaceIsDark: false });
    }

    case 'quote-executive-box': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      const bx = W * 0.075;
      const by = H * 0.255;
      const bw = W * 0.485;
      const bh = H * 0.42;

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 36,
          photoDeleted,
        });
      }

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || palette.bgSecondary;
      ctx.shadowColor = 'rgba(0,0,0,0.14)';
      ctx.shadowBlur = 24;
      drawRoundedRect(ctx, bx, by, bw, bh, 42);
      ctx.fill();
      ctx.restore();

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.92, H * 0.074, 42, palette.badgeBg, palette.badgeText, 21, 'right', 20);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, bx + 65, by - 10, 134 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.11;
          const ay = by + bh + 44;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 50px ${font.family}`;
          const nameLines = wrapLines(ctx, qs.authorName, W * 0.36).slice(0, 2);
          nameLines.forEach((line, idx) => ctx.fillText(line, ax, ay + idx * 56));

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#1f2937';
            ctx.font = `500 25px ${font.family}`;
            ctx.fillText(subLine, ax, ay + Math.max(1, nameLines.length) * 56 + 12, W * 0.38);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = '#334155';
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.92, H * 0.945, W * 0.56);
          ctx.restore();
        });
      }

      return done({ x: W * 0.08, y: H * 0.05, maxWidth: 220, maxHeight: 74, align: 'left', surfaceIsDark: false });
    }

    case 'quote-chamfer-political': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = 'rgba(15,23,42,0.08)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(W * 0.54, H * 0.52, W * 0.37, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(W * 0.54, H * 0.52, W * 0.51, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = qs.cardSurfaceColor || palette.bgSecondary;
        drawChamferedRect(ctx, W * 0.475, H * 0.055, W * 0.475, H * 0.45, 58, 0, 0, 0, 145);
        ctx.fill();
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 36,
          photoDeleted,
        });
      }

      const bx = W * 0.038;
      const by = H * 0.28;
      const bw = W * 0.58;
      const bh = H * 0.605;

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || palette.bgSecondary;
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 32;
      drawChamferedRect(ctx, bx, by, bw, bh, 66, 0, 260, 0, 0);
      ctx.fill();
      ctx.restore();

      if (showQuotes) {
        ctx.save();
        const qx = bx + 115;
        const qy = by + 72;
        const size = 100 * quoteScale;
        ctx.fillStyle = qs.quoteMarkColor || palette.accent;
        drawChamferedRect(ctx, qx, qy, size, size, 16, 18, 0, 24, 0);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.font = `900 ${Math.round(54 * quoteScale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↘', qx + size * 0.5, qy + size * 0.52);
        ctx.restore();
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.05, H * 0.165, 42, palette.badgeBg, palette.badgeText, 21, 'left', 20);
        });
      }

      const barY = by + bh - 145;
      if (!hideAuthor) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.accent;
          ctx.fillRect(bx + 48, barY, bw - 96, 8);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `800 28px ${font.family}`;
          const authorLabel = [qs.authorName, qs.authorTitle, trimmedSource].filter(Boolean).join(' - ');
          ctx.fillText(authorLabel, bx + 48, barY + 22, bw - 96);
          ctx.restore();
        });
      }

      if (!hideFooter) {
        if (qs.showSocialIcons) {
          drawSocialIcons(ctx, W * 0.055, H * 0.915, 34, '#111827', '#ffffff');
        }
        const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (footerMeta) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = '#0f172a';
            ctx.font = `700 24px ${font.family}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(footerMeta, qs.showSocialIcons ? W * 0.25 : W * 0.055, H * 0.932, W * 0.68);
            ctx.restore();
          });
        }
      }

      return done({ x: W * 0.05, y: H * 0.05, maxWidth: 200, maxHeight: 74, align: 'left', surfaceIsDark: false });
    }

    case 'quote-corporate-overlap': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, '#f8fafc');
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 26,
          photoDeleted,
        });
      }

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(W * 0.8, H * 0.56, W * 0.195, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = palette.footerBg;
        ctx.lineWidth = 42;
        ctx.beginPath();
        ctx.arc(W * 0.78, H * 0.56, W * 0.31, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.055, H * 0.068, 42, palette.badgeBg, palette.badgeText, 21, 'left', 20);
        });
      }

      const bx = W * 0.382;
      const by = H * 0.38;
      const bw = W * 0.535;
      const bh = H * 0.305;

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#910955';
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 28;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(bx, by + bh, bw * 0.42, 24);
      ctx.restore();

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, bx + 130, by - 25, 130 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.625;
          const ay = H * 0.835;
          ctx.save();
          ctx.fillStyle = qs.cardSurfaceColor || '#910955';
          ctx.fillRect(ax - 22, ay, 12, 66);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, ax, ay - 2, W * 0.34);

          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#334155';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, ax, ay + 42, W * 0.34);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = '#334155';
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.055, H * 0.942, W * 0.52);
          ctx.restore();
        });
      }

      return done({ x: W * 0.82, y: H * 0.035, maxWidth: 160, maxHeight: 90, align: 'right', surfaceIsDark: false });
    }

    case 'quote-warm-bubble': {
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgPrimary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          ctx.save();
          const bx = W * 0.082;
          const by = H * 0.14;
          const bw = W * 0.31;

          ctx.fillStyle = palette.borderColor;
          ctx.beginPath();
          ctx.moveTo(bx + 18, by - 14);
          ctx.lineTo(bx + bw + 18, by - 26);
          ctx.lineTo(bx + bw + 18, by + 114);
          ctx.lineTo(bx + 18, by + 122);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
          ctx.beginPath();
          ctx.moveTo(bx, by + 16);
          ctx.lineTo(bx + bw, by - 14);
          ctx.lineTo(bx + bw, by + 122);
          ctx.lineTo(bx + bw * 0.62, by + 128);
          ctx.lineTo(bx + bw * 0.48, by + 166);
          ctx.lineTo(bx + bw * 0.5, by + 130);
          ctx.lineTo(bx, by + 134);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = palette.badgeText;
          ctx.font = `900 46px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(categoryLabel, bx + bw / 2, by + 63, bw - 30);
          ctx.restore();
        });
      }

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = '#fde68a';
          ctx.font = `600 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, W * 0.92, H * 0.065);
          ctx.restore();
        });
      }

      if (!hideAuthor && (trimmedSource || qs.authorName || qs.authorTitle)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedSource) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `800 44px ${font.family}`;
            ctx.fillText(trimmedSource, W * 0.082, H * 0.74, W * 0.48);
          }
          if (qs.authorName) {
            ctx.fillStyle = qs.authorNameColor || '#ffffff';
            ctx.font = `800 32px ${font.family}`;
            ctx.fillText(qs.authorName, W * 0.082, H * 0.895, W * 0.42);
          }
          if (qs.authorTitle) {
            ctx.fillStyle = qs.authorTitleColor || '#d6d3d1';
            ctx.font = `500 22px ${font.family}`;
            ctx.fillText(qs.authorTitle, W * 0.082, H * 0.928, W * 0.42);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W * 0.92, H * 0.955, W * 0.48);
          ctx.restore();
        });
      }

      return done({ x: W * 0.082, y: H * 0.04, maxWidth: 200, maxHeight: 74, align: 'left', surfaceIsDark: true });
    }

    case 'top-band-white-footer': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const box = template.photoBox;
      ctx.fillStyle = palette.footerBg;
      ctx.fillRect(0, box.y + box.height - 60, W, H - (box.y + box.height - 60));

      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      const cta = hideFooter ? '' : trimmedCta;
      if (cta) {
        runFooterGroup(() => {
          const pillX = (W - 340) / 2;
          const pillY = box.y + box.height + 36;
          ctx.fillStyle = palette.accent;
          drawRoundedRect(ctx, pillX, pillY, 340, 64, 32);
          ctx.fill();
          for (const dir of [-1, 1]) {
            for (let i = 1; i <= 3; i++) {
              ctx.beginPath();
              ctx.arc(W / 2 + dir * (188 + i * 22), pillY + 32, 7 + (3 - i), 0, Math.PI * 2);
              ctx.fillStyle = palette.accent;
              ctx.fill();
            }
          }
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 30px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cta, W / 2, pillY + 34, 310);
        });
      }

      const dText = hideDateBadge ? '' : trimmedDate;
      const kText = hideDateBadge ? '' : categoryLabel;
      const urlText = hideFooter ? '' : trimmedUrl;
      const meta = [kText, dText, urlText].filter(Boolean).join('  •  ');
      if (meta) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.footerText;
          ctx.font = `600 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(meta, 54, H - 52, W - 360);
        });
      }

      return done({ x: 880, y: H - 98, maxWidth: 266, maxHeight: 76, align: 'right', surfaceIsDark: isDarkColor(palette.footerBg) });
    }

    case 'full-bleed-gradient': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (shouldDrawPhoto) {
        drawNewsPhoto(template.photoBox);
      }

      const grad = ctx.createLinearGradient(0, H * 0.58, 0, H - 85);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.55, 'rgba(9,13,22,0.48)');
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.58, W, H - H * 0.58);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 48, 44, 56, palette.badgeBg, palette.badgeText, 8, 'left', 26);
        });
      }

      ctx.fillStyle = palette.footerBg;
      ctx.fillRect(0, H - 90, W, 90);

      const footerMeta = [hideDateBadge ? '' : trimmedDate, hideFooter ? '' : trimmedCta, hideFooter ? '' : trimmedUrl]
        .filter(Boolean)
        .join('  •  ');
      if (footerMeta) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 28px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W / 2, H - 44, W - 96);
        });
      }

      return done({ x: 880, y: 36, maxWidth: 272, maxHeight: 72, align: 'right', surfaceIsDark: true });
    }

    case 'broadcast-ticker': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, W, 92);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 52, 20, 52, palette.badgeBg, palette.badgeText, 6, 'left', 26);
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 5;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      ctx.fillStyle = palette.footerBg;
      ctx.fillRect(0, H - 78, W, 78);

      const footerMeta = [hideDateBadge ? '' : trimmedDate, hideFooter ? '' : trimmedCta, hideFooter ? '' : trimmedUrl]
        .filter(Boolean)
        .join('  •  ');
      if (footerMeta) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 26px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W / 2, H - 38, W - 96);
        });
      }

      return done({ x: 880, y: 14, maxWidth: 268, maxHeight: 64, align: 'right', surfaceIsDark: true });
    }

    case 'editorial-broadsheet': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(32, 32, W - 64, H - 64);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(64, 58, W - 128, 6);

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            ctx.fillStyle = palette.accent;
            ctx.font = `700 26px ${font.family}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(categoryLabel, 64, 88, W * 0.48);
          }
          if (trimmedDate) {
            ctx.fillStyle = '#334155';
            ctx.font = `500 23px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedDate, W - 64, 88);
          }
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      ctx.fillStyle = palette.footerBg;
      ctx.fillRect(64, H - 134, W - 128, 82);

      const edFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && edFooter) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(edFooter, 96, H - 93, W - 390);
        });
      }

      return done({ x: 860, y: H - 127, maxWidth: 250, maxHeight: 68, align: 'right', surfaceIsDark: isDarkColor(palette.footerBg) });
    }

    case 'framed-bottom-box': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 42, W - 72, H - 84);

      const box = template.photoBox;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(box.x - 8, box.y - 8, box.width + 16, box.height + 16);

      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            drawPillBadge(ctx, categoryLabel, box.x + 20, box.y + 20, 44, palette.badgeBg, palette.badgeText, 8, 'left', 24);
          }
          if (trimmedDate) {
            drawPillBadge(ctx, trimmedDate, box.x + box.width - 20, box.y + 20, 40, 'rgba(15,23,42,0.78)', '#ffffff', 8, 'right', 20);
          }
        });
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(box.x - 8, box.y + box.height + 14, box.width + 16, 336);

      const fbFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && fbFooter) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.bgPrimary;
          ctx.fillRect(W / 2 - 260, H - 68, 520, 52);
          ctx.fillStyle = palette.accent;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fbFooter, W / 2, H - 42, 490);
        });
      }

      return done({ x: W / 2 - 150, y: 14, maxWidth: 300, maxHeight: 62, align: 'center', surfaceIsDark: true });
    }

    case 'quote-spotlight': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 20);
      ctx.stroke();

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      ctx.fillStyle = palette.badgeBg;
      ctx.beginPath();
      ctx.arc(W / 2, box.y + box.height, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.badgeText;
      ctx.font = '700 56px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('“', W / 2, box.y + box.height + 10);

      const meta = [
        hideDateBadge ? '' : categoryLabel,
        hideDateBadge ? '' : trimmedDate,
        hideFooter ? '' : trimmedCta,
        hideFooter ? '' : trimmedUrl,
      ]
        .filter(Boolean)
        .join('  •  ');
      if (meta) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.accent;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(meta, W / 2, H - 68, W - 140);
        });
      }

      return done({ x: W / 2 - 150, y: 12, maxWidth: 300, maxHeight: 66, align: 'center', surfaceIsDark: true });
    }

    case 'split-header-badge': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, W, 14);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2, 34, 46, palette.badgeBg, palette.badgeText, 23, 'center', 24);
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      ctx.fillStyle = palette.footerBg;
      ctx.fillRect(0, H - 108, W, 108);

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.globalAlpha = ctx.globalAlpha * 0.82;
          ctx.font = `600 22px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, 54, H - 54, 290);
          ctx.restore();
        });
      }

      const shFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && shFooter) {
        runFooterGroup(() => {
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(shFooter, W / 2 + 25, H - 54, 470);
        });
      }

      return done({ x: 880, y: H - 92, maxWidth: 266, maxHeight: 74, align: 'right', surfaceIsDark: isDarkColor(palette.footerBg) });
    }

    case 'quote-royal-gold': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, palette.bgSecondary);
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        const glow = ctx.createRadialGradient(W * 0.72, H * 0.56, 40, W * 0.72, H * 0.56, W * 0.48);
        glow.addColorStop(0, `${palette.accent}44`);
        glow.addColorStop(0.6, `${palette.accent}12`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgPrimary,
          clipBounds: { x: 44, y: 44, width: W - 88, height: H - 88 },
          photoDeleted,
        });
      }

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = `${palette.borderColor}88`;
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 28);
        ctx.stroke();

        ctx.strokeStyle = `${palette.borderColor}40`;
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 20);
        ctx.stroke();
        ctx.restore();
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W * 0.075, H * 0.068, 48, palette.badgeBg, palette.badgeText, 24, 'left', 23);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W * 0.125, H * 0.195, 92 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = W * 0.085;
          const ay = H * 0.795;
          ctx.save();
          ctx.fillStyle = palette.accent;
          ctx.fillRect(ax - 18, ay + 4, 8, 92);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 42px ${font.family}`;
          ctx.fillText(qs.authorName, ax, ay, W * 0.45);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#d1fae5';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, ax, ay + 54, W * 0.45);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        if (qs.showSocialIcons) {
          drawSocialIcons(ctx, W * 0.075, H * 0.908, 34, palette.accent, palette.bgPrimary);
        }
        const rgFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (rgFooter) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = palette.footerText;
            ctx.font = `700 24px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(rgFooter, W * 0.925, H * 0.925, W * 0.56);
            ctx.restore();
          });
        }
      }

      return done({ x: W * 0.88, y: H * 0.055, maxWidth: 120, maxHeight: 74, align: 'right', surfaceIsDark: true });
    }

    case 'quote-minimal-magazine': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, 26, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = palette.bgSecondary;
        drawRoundedRect(ctx, 635, 165, 490, 570, [245, 245, 36, 36]);
        ctx.fill();

        ctx.strokeStyle = palette.borderColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(85, H * 0.115);
        ctx.lineTo(W - 75, H * 0.115);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(85, H * 0.525);
        ctx.lineTo(W - 75, H * 0.525);
        ctx.stroke();
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: [235, 235, 28, 28],
          borderWidth: 6,
          borderColor: palette.accent,
          backdropColor: '#f1f5f9',
          backdropSecondary: '#e2e8f0',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 85, 58, 48, palette.badgeBg, palette.badgeText, 8, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 132, 275, 118 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          const ax = 85;
          const ay = 400;
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 46px ${font.family}`;
          const nameLines = wrapLines(ctx, qs.authorName, 490).slice(0, 2);
          nameLines.forEach((line, idx) => ctx.fillText(line, ax, ay + idx * 54));

          if (qs.authorTitle) {
            ctx.fillStyle = qs.authorTitleColor || '#475569';
            ctx.font = `500 25px ${font.family}`;
            wrapLines(ctx, qs.authorTitle, 490)
              .slice(0, 2)
              .forEach((line, idx) => ctx.fillText(line, ax, ay + Math.max(1, nameLines.length) * 54 + 10 + idx * 32));
          }

          if (trimmedSource) {
            ctx.fillStyle = palette.accent;
            ctx.font = `700 22px ${font.family}`;
            ctx.fillText(trimmedSource, ax, 690, 490);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(26, H - 104, W - 26, 104);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) {
            ctx.fillText(trimmedCta, 85, H - 52);
          }
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 64, H - 52);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 220, y: 50, maxWidth: 160, maxHeight: 74, align: 'right', surfaceIsDark: false });
    }

    case 'news-breaking-red': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.62, '#450a0a');
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = `${palette.borderColor}44`;
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            drawPillBadge(ctx, categoryLabel, 64, 44, 52, palette.badgeBg, palette.badgeText, 10, 'left', 26);
          }
          if (trimmedDate) {
            ctx.save();
            ctx.fillStyle = '#fecaca';
            ctx.font = `600 24px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedDate, W - 64, 70);
            ctx.restore();
          }
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 5;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(box.x, box.y + box.height - 8, 220, 8);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 86, W, 86);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(0, H - 86, W, 5);
        const meta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        if (meta) {
          runFooterGroup(() => {
            ctx.save();
            ctx.fillStyle = palette.footerText;
            ctx.font = `700 26px ${font.family}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(meta, W / 2, H - 41, W - 96);
            ctx.restore();
          });
        }
      }

      return done({ x: W / 2 - 110, y: 34, maxWidth: 220, maxHeight: 68, align: 'center', surfaceIsDark: true });
    }

    case 'tech-cyber-spotlight': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = `${palette.accent}18`;
        ctx.lineWidth = 1.5;
        for (let x = 0; x <= W; x += 60) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += 60) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }

        const aura = ctx.createRadialGradient(W * 0.5, H * 0.34, 40, W * 0.5, H * 0.34, W * 0.45);
        aura.addColorStop(0, `${palette.accent}55`);
        aura.addColorStop(0.55, '#4f46e522');
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgPrimary,
          photoDeleted,
        });
      }

      const gx = 72;
      const gy = 740;
      const gw = W - 144;
      const gh = 610;

      ctx.save();
      ctx.fillStyle = `${qs.cardSurfaceColor || '#0f172a'}e6`;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 36;
      drawRoundedRect(ctx, gx, gy, gw, gh, 36);
      ctx.fill();
      ctx.strokeStyle = `${palette.borderColor}66`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, gy - 25, 50, palette.badgeBg, palette.badgeText, 25, 'center', 22);
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 32px ${font.family}`;
          const label = [qs.authorName, qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          ctx.fillText(label, W / 2, gy + gh - 58, gw - 80);
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        const footerMeta = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(footerMeta, W / 2, H - 68, W - 120);
          ctx.restore();
        });
      }

      return done({ x: 64, y: 42, maxWidth: 180, maxHeight: 70, align: 'left', surfaceIsDark: true });
    }

    case 'sports-matchday-bold': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = palette.bgSecondary;
        ctx.beginPath();
        ctx.moveTo(W * 0.48, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H);
        ctx.lineTo(W * 0.3, H);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `${palette.accent}24`;
        ctx.beginPath();
        ctx.moveTo(W * 0.56, 0);
        ctx.lineTo(W * 0.72, 0);
        ctx.lineTo(W * 0.52, H);
        ctx.lineTo(W * 0.36, H);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.accent;
        ctx.fillRect(58, 130, 12, 68);
        ctx.restore();
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgPrimary,
          clipBounds: { x: 0, y: 0, width: W, height: hideFooter ? H : H - 94 },
          photoDeleted,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 86, 138, 52, palette.badgeBg, palette.badgeText, 8, 'left', 25);
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 94, W, 94);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `800 27px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const leftMeta = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  •  ');
          if (leftMeta) ctx.fillText(leftMeta, 58, H - 47, W - 440);

          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 58, H - 47, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 58, y: 40, maxWidth: 200, maxHeight: 68, align: 'left', surfaceIsDark: true });
    }

    case 'quote-sunset-polaroid': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, palette.accent);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const fx = 84;
      const fy = 110;
      const fw = W - 168;
      const fh = H - 220;

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      drawRoundedRect(ctx, fx, fy, fw, fh, 36);
      ctx.fill();
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 26,
          backdropColor: '#ffedd5',
          backdropSecondary: '#fed7aa',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, pBox.x + 24, pBox.y + 24, 46, palette.badgeBg, palette.badgeText, 23, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, pBox.y + pBox.height + 6, 76 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, fy + fh - 122, fw - 120);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#64748b';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, fy + fh - 74, fw - 120);
          }
          ctx.restore();
        });
      }

      const spFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && spFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spFooter, W / 2, H - 54, W - 120);
          ctx.restore();
        });
      }

      return done({ x: fx + 12, y: 26, maxWidth: 180, maxHeight: 68, align: 'left', surfaceIsDark: true });
    }

    case 'quote-auroral-glass': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, '#1e1b4b');
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        const orb1 = ctx.createRadialGradient(W * 0.18, H * 0.22, 10, W * 0.18, H * 0.22, W * 0.42);
        orb1.addColorStop(0, `${palette.accent}66`);
        orb1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, W, H);

        const orb2 = ctx.createRadialGradient(W * 0.85, H * 0.68, 10, W * 0.85, H * 0.68, W * 0.48);
        orb2.addColorStop(0, `${palette.borderColor}44`);
        orb2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, W, H);
      }

      const cx = 74;
      const cy = 545;
      const cw = W - 148;
      const ch = 820;
      ctx.save();
      ctx.fillStyle = `${qs.cardSurfaceColor || '#0f172a'}cc`;
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 42;
      drawRoundedRect(ctx, cx, cy, cw, ch, 42);
      ctx.fill();
      ctx.strokeStyle = `${palette.borderColor}66`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'circle',
          borderWidth: 8,
          borderColor: palette.borderColor,
          backdropColor: '#1e1b4b',
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 48, 46, palette.badgeBg, palette.badgeText, 23, 'center', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, cy + 160, 74 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.borderColor;
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, cy + ch - 175, cw - 120);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, cy + ch - 125, cw - 120);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, W / 2 - 115, cy + ch - 72, 42, `${palette.accent}33`, '#ffffff');
      }

      const agFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && agFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(agFooter, W / 2, H - 56, W - 120);
          ctx.restore();
        });
      }

      return done({ x: 74, y: 42, maxWidth: 165, maxHeight: 68, align: 'left', surfaceIsDark: true });
    }

    case 'quote-duotone-ribbon': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = palette.bgSecondary;
        ctx.beginPath();
        ctx.moveTo(W * 0.56, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H);
        ctx.lineTo(W * 0.42, H);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.moveTo(W * 0.54, 0);
        ctx.lineTo(W * 0.585, 0);
        ctx.lineTo(W * 0.445, H);
        ctx.lineTo(W * 0.40, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const pBox = template.photoBox;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, pBox.x - 10, pBox.y - 10, pBox.width + 20, pBox.height + 20, 34);
      ctx.fill();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 28,
          backdropColor: '#312e81',
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 78, 128, 48, palette.badgeBg, palette.badgeText, 10, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 118, 232, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.accent;
          ctx.fillRect(78, 790, 84, 6);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, 78, 814, 460);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#475569';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, 78, 864, 460);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 96, W, 96);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 78, H - 48, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 78, H - 48, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 78, y: 38, maxWidth: 180, maxHeight: 64, align: 'left', surfaceIsDark: false });
    }

    case 'quote-eid-islamic-gold': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Golden outer and inner arch frame
      ctx.save();
      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, 38, 38, W - 76, H - 76, 36);
      ctx.stroke();

      ctx.strokeStyle = `${palette.borderColor}66`;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 28);
      ctx.stroke();

      if (qs.showDecorShapes) {
        // Subtle crescent moon top-right & hanging lantern left
        ctx.fillStyle = palette.borderColor;
        ctx.beginPath();
        ctx.arc(W - 150, 145, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.bgPrimary;
        ctx.beginPath();
        ctx.arc(W - 134, 136, 29, 0, Math.PI * 2);
        ctx.fill();

        // Lantern on left
        ctx.strokeStyle = `${palette.borderColor}aa`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(150, 56);
        ctx.lineTo(150, 130);
        ctx.stroke();
        ctx.fillStyle = palette.accent;
        drawRoundedRect(ctx, 128, 130, 44, 62, 14);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(150, 161, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'circle',
          borderWidth: 8,
          borderColor: palette.borderColor,
          backdropColor: palette.bgPrimary,
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 106, 50, palette.badgeBg, palette.badgeText, 25, 'center', 24);
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.strokeStyle = `${palette.borderColor}55`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(W * 0.25, H - 275);
          ctx.lineTo(W * 0.75, H - 275);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.borderColor;
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 252, W - 220);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#a7f3d0';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, H - 202, W - 220);
          }
          ctx.restore();
        });
      }

      const eigFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && eigFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(eigFooter, W / 2, H - 102, W - 180);
          ctx.restore();
        });
      }

      return done({ x: W / 2 - 90, y: 745, maxWidth: 180, maxHeight: 54, align: 'center', surfaceIsDark: true });
    }

    case 'quote-ramadan-lantern-night': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = `${palette.borderColor}77`;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 28);
      ctx.stroke();

      if (qs.showDecorShapes) {
        const starPositions = [
          [180, 120, 8],
          [980, 140, 10],
          [1060, 320, 6],
          [940, 910, 7],
          [160, 890, 9],
        ];
        ctx.fillStyle = `${palette.accent}aa`;
        for (const [sx, sy, sr] of starPositions) {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'circle',
          borderWidth: 8,
          borderColor: palette.accent,
          backdropColor: palette.bgSecondary,
          backdropSecondary: palette.bgPrimary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 575, 195, 50, palette.badgeBg, palette.badgeText, 25, 'left', 24);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 610, 295, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, pBox.x + pBox.width / 2, pBox.y + pBox.height + 34, pBox.width + 40);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, pBox.x + pBox.width / 2, pBox.y + pBox.height + 82, pBox.width + 40);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(34, H - 110, W - 68, 76);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 74, H - 72, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 74, H - 72, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 245, y: 66, maxWidth: 185, maxHeight: 68, align: 'right', surfaceIsDark: true });
    }

    case 'news-magazine-vogue': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.fillRect(68, 52, W - 136, 4);
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 48px 'Playfair Display', ${font.family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NISHAT MAGAZINE', W / 2, 108);
      ctx.fillStyle = `${palette.accent}bb`;
      ctx.fillRect(68, 152, W - 136, 2);
      ctx.restore();

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      const fade = ctx.createLinearGradient(0, box.y + box.height - 220, 0, H);
      fade.addColorStop(0, 'rgba(3,7,18,0)');
      fade.addColorStop(0.38, `${palette.bgSecondary}ee`);
      fade.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = fade;
      ctx.fillRect(0, box.y + box.height - 220, W, H - (box.y + box.height - 220));

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2, box.y + box.height - 40, 48, palette.badgeBg, palette.badgeText, 8, 'center', 24);
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 84, W, 84);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(68, H - 84, W - 136, 2);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `600 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const leftTxt = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  |  ');
          if (leftTxt) ctx.fillText(leftTxt, 68, H - 40, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 68, H - 40, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 68, y: 74, maxWidth: 165, maxHeight: 62, align: 'left', surfaceIsDark: true });
    }

    case 'news-live-bulletin': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = palette.bgSecondary;
      ctx.fillRect(0, 0, W, 120);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 116, W, 5);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          ctx.save();
          ctx.font = `800 24px ${font.family}`;
          const pillW = Math.min(540, Math.max(210, ctx.measureText(categoryLabel).width + 82));
          ctx.fillStyle = palette.badgeBg;
          drawRoundedRect(ctx, 56, 32, pillW, 52, 10);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(84, 58, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(categoryLabel, 106, 59, pillW - 64);
          ctx.restore();
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = `${palette.borderColor}88`;
      ctx.lineWidth = 4;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 88, W, 88);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const leftMeta = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  •  ');
          if (leftMeta) ctx.fillText(leftMeta, 56, H - 44, W - 440);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 56, H - 44, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 220, y: 26, maxWidth: 170, maxHeight: 66, align: 'right', surfaceIsDark: true });
    }

    case 'quote-collage-polaroid': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = `${palette.borderColor}26`;
        ctx.lineWidth = 1.5;
        for (let x = 0; x <= W; x += 60) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += 60) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      drawRoundedRect(ctx, 118, 124, W - 236, 770, 32);
      ctx.fill();
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 22,
          backdropColor: '#e0e7ff',
          backdropSecondary: '#c7d2fe',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 102, 46, palette.badgeBg, palette.badgeText, 23, 'center', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, 916, 74 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#0f172a';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 210, W - 220);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#64748b';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, H - 162, W - 220);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, W / 2 - 115, H - 114, 40, palette.accent, '#ffffff');
      }

      const cpFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && cpFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = '#475569';
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cpFooter, W / 2, H - 42, W - 120);
          ctx.restore();
        });
      }

      return done({ x: 64, y: 36, maxWidth: 165, maxHeight: 62, align: 'left', surfaceIsDark: false });
    }

    case 'quote-geometric-prism': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = `${palette.accent}24`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W * 0.45, 0);
        ctx.lineTo(0, H * 0.45);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `${palette.badgeBg}20`;
        ctx.beginPath();
        ctx.moveTo(W, H);
        ctx.lineTo(W * 0.55, H);
        ctx.lineTo(W, H * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const pBox = template.photoBox;
      ctx.save();
      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, pBox.x - 8, pBox.y - 8, pBox.width + 16, pBox.height + 16, 28);
      ctx.stroke();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 24,
          backdropColor: '#1e1b4b',
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 575, 165, 48, palette.badgeBg, palette.badgeText, 12, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 615, 275, 70 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.badgeBg;
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, 575, 845, 550);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, 575, 895, 550);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 88, W, 88);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(0, H - 88, W, 3);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 64, H - 44, W - 440);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 64, H - 44, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 235, y: 42, maxWidth: 175, maxHeight: 66, align: 'right', surfaceIsDark: true });
    }

    case 'sports-champion-gold': {
      const grad = ctx.createRadialGradient(W / 2, 260, 40, W / 2, 460, W * 0.9);
      grad.addColorStop(0, palette.bgSecondary);
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = `${palette.accent}18`;
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W * 0.12, H);
        ctx.lineTo(W * 0.35, H);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W * 0.65, H);
        ctx.lineTo(W * 0.88, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = `${palette.borderColor}66`;
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, W - 56, H - 56);

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          fadeColor: palette.bgPrimary,
          clipBounds: { x: 28, y: 28, width: W - 56, height: 918 },
          photoDeleted,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2, 92, 54, palette.badgeBg, palette.badgeText, 12, 'center', 26);
        });
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(W / 2 - 140, 950, 280, 7);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(28, H - 102, W - 56, 74);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `800 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const leftTxt = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  •  ');
          if (leftTxt) ctx.fillText(leftTxt, 68, H - 65, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 68, H - 65, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 56, y: 48, maxWidth: 185, maxHeight: 66, align: 'left', surfaceIsDark: true });
    }

    case 'quote-minimal-signature': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 42, W - 84, H - 84);

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 28,
          borderWidth: 3,
          borderColor: palette.borderColor,
          backdropColor: '#e4e4e7',
          backdropSecondary: '#f4f4f5',
          photoDeleted,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 480, 130, 46, palette.badgeBg, palette.badgeText, 8, 'left', 21);
        });
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#18181b';
          ctx.font = `800 42px ${font.family}`;
          ctx.fillText(qs.authorName, 480, 215, 600);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#71717a';
            ctx.font = `500 26px ${font.family}`;
            ctx.fillText(subLine, 480, 275, 600);
          }
          ctx.fillStyle = palette.accent;
          ctx.fillRect(480, 336, 96, 6);
          ctx.restore();
        });
      }

      ctx.strokeStyle = `${palette.borderColor}`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(100, 505);
      ctx.lineTo(W - 100, 505);
      ctx.stroke();

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 132, 570, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(42, H - 118, W - 84, 76);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `600 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const msLeft = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  •  ');
          if (msLeft) ctx.fillText(msLeft, 86, H - 80, W - 480);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 86, H - 80, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 245, y: 74, maxWidth: 170, maxHeight: 66, align: 'right', surfaceIsDark: false });
    }

    case 'news-economy-slate': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, W, 24);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(64, 152, W - 128, 3);

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            drawPillBadge(ctx, categoryLabel, 64, 74, 48, palette.badgeBg, palette.badgeText, 8, 'left', 24);
          }
          if (trimmedDate) {
            ctx.save();
            ctx.fillStyle = '#4b5563';
            ctx.font = `600 24px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedDate, W - 64, 98);
            ctx.restore();
          }
        });
      }

      const box = template.photoBox;
      ctx.save();
      ctx.fillStyle = palette.bgSecondary;
      drawRoundedRect(ctx, box.x - 14, box.y - 14, box.width + 28, box.height + 28, 18);
      ctx.fill();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rounded',
          radius: 12,
          backdropPrimary: '#fef3c7',
          borderWidth: 2,
          borderColor: palette.accent,
        });
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(64, 210, 96, 8);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 96, W, 96);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 64, H - 48, W - 440);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 64, H - 48, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W / 2 - 90, y: 54, maxWidth: 180, maxHeight: 68, align: 'center', surfaceIsDark: false });
    }

    case 'tech-ai-neon-mesh': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        const mesh1 = ctx.createRadialGradient(W * 0.25, H * 0.28, 20, W * 0.25, H * 0.28, W * 0.55);
        mesh1.addColorStop(0, `${palette.accent}44`);
        mesh1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mesh1;
        ctx.fillRect(0, 0, W, H);

        const mesh2 = ctx.createRadialGradient(W * 0.78, H * 0.72, 20, W * 0.78, H * 0.72, W * 0.52);
        mesh2.addColorStop(0, `${palette.borderColor}44`);
        mesh2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mesh2;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = `${palette.accent}aa`;
        ctx.lineWidth = 4;
        const b = 44;
        const len = 64;
        ctx.beginPath();
        ctx.moveTo(b, b + len);
        ctx.lineTo(b, b);
        ctx.lineTo(b + len, b);
        ctx.moveTo(W - b - len, b);
        ctx.lineTo(W - b, b);
        ctx.lineTo(W - b, b + len);
        ctx.moveTo(b, H - b - len);
        ctx.lineTo(b, H - b);
        ctx.lineTo(b + len, H - b);
        ctx.moveTo(W - b - len, H - b);
        ctx.lineTo(W - b, H - b);
        ctx.lineTo(W - b, H - b - len);
        ctx.stroke();
      }

      const pBox = template.photoBox;
      ctx.save();
      ctx.strokeStyle = `${palette.accent}88`;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, pBox.x - 8, pBox.y - 8, pBox.width + 16, pBox.height + 16, 36);
      ctx.stroke();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 30,
          backdropColor: '#090d16',
          backdropSecondary: '#1e1b4b',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 74, 46, palette.badgeBg, palette.badgeText, 23, 'center', 22);
        });
      }

      ctx.save();
      ctx.fillStyle = `${qs.cardSurfaceColor || '#0f172a'}d9`;
      drawRoundedRect(ctx, 84, 838, W - 168, 520, 32);
      ctx.fill();
      ctx.strokeStyle = `${palette.borderColor}55`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, 855, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, 1215, W - 260);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, 1265, W - 260);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, W / 2 - 115, 1308, 38, `${palette.accent}33`, '#ffffff');
      }

      const tnFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && tnFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tnFooter, W / 2, H - 62, W - 160);
          ctx.restore();
        });
      }

      return done({ x: 84, y: 66, maxWidth: 165, maxHeight: 64, align: 'left', surfaceIsDark: true });
    }

    case 'quote-islamic-arch-dome': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, palette.bgSecondary);
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 30);
      ctx.stroke();

      ctx.strokeStyle = `${palette.borderColor}44`;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 54, 54, W - 108, H - 108, 22);
      ctx.stroke();

      if (qs.showDecorShapes) {
        drawHalftoneDots(ctx, 72, 72, W - 144, 240, 34, 2.2, palette.borderColor, 0.14);
        for (const sx of [145, W - 145]) {
          ctx.save();
          ctx.translate(sx, 145);
          ctx.strokeStyle = `${palette.borderColor}88`;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(-22, -22, 44, 44);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-22, -22, 44, 44);
          ctx.restore();
        }
      }
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'arch',
          borderWidth: 8,
          borderColor: palette.borderColor,
          backdropColor: '#022c22',
          backdropSecondary: '#065f46',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 86, 48, palette.badgeBg, palette.badgeText, 24, 'center', 23);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, pBox.y + pBox.height + 54, 70 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.strokeStyle = `${palette.borderColor}55`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(W * 0.24, H - 256);
          ctx.lineTo(W * 0.76, H - 256);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.borderColor;
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 234, W - 220);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#a7f3d0';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, H - 184, W - 220);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(36, H - 112, W - 72, 76);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 84, H - 74, W - 480);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 84, H - 74, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 84, y: 74, maxWidth: 160, maxHeight: 60, align: 'left', surfaceIsDark: true });
    }

    case 'quote-cinema-film-frame': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 104, H);
        ctx.fillRect(W - 104, 0, 104, H);

        ctx.fillStyle = `${palette.accent}55`;
        for (let y = 38; y < H - 40; y += 78) {
          drawRoundedRect(ctx, 28, y, 48, 36, 8);
          ctx.fill();
          drawRoundedRect(ctx, W - 76, y, 48, 36, 8);
          ctx.fill();
        }
        ctx.restore();
      }

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 18,
          borderWidth: 5,
          borderColor: palette.borderColor,
          backdropColor: '#27272a',
          backdropSecondary: '#09090b',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 92, 46, palette.badgeBg, palette.badgeText, 8, 'center', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, pBox.y + pBox.height + 58, 72 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.borderColor;
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 238, W - 260);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#d4d4d8';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, H - 188, W - 260);
          }
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(104, H - 104, W - 208, 104);
        ctx.fillStyle = `${palette.accent}77`;
        ctx.fillRect(104, H - 104, W - 208, 3);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 144, H - 52, W - 560);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 144, H - 52, 340);
          }
          ctx.restore();
        });
      }

      return done({ x: 140, y: 74, maxWidth: 165, maxHeight: 64, align: 'left', surfaceIsDark: true });
    }

    case 'quote-emerald-leaf-botanical': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = `${palette.borderColor}24`;
        ctx.beginPath();
        ctx.arc(W * 0.92, H * 0.14, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(W * 0.08, H * 0.86, 175, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `${palette.accent}33`;
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 32);
        ctx.stroke();
        ctx.restore();
      }

      const pBox = template.photoBox;
      ctx.save();
      ctx.strokeStyle = `${palette.accent}55`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pBox.x + pBox.width / 2, pBox.y + pBox.height / 2, Math.min(pBox.width, pBox.height) / 2 + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'circle',
          borderWidth: 10,
          borderColor: palette.accent,
          backdropColor: '#ecfccb',
          backdropSecondary: '#bbf7d0',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 575, 195, 48, palette.badgeBg, palette.badgeText, 24, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 615, 295, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#14532d';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, pBox.x + pBox.width / 2, pBox.y + pBox.height + 36, pBox.width + 40);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#4d7c0f';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, pBox.x + pBox.width / 2, pBox.y + pBox.height + 84, pBox.width + 40);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, pBox.x + pBox.width / 2 - 95, pBox.y + pBox.height + 132, 36, palette.accent, '#ffffff');
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 94, W, 94);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 72, H - 47, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 72, H - 47, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 245, y: 66, maxWidth: 175, maxHeight: 64, align: 'right', surfaceIsDark: false });
    }

    case 'news-retro-newspaper-front': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      ctx.save();
      ctx.fillStyle = '#1c1917';
      ctx.font = `900 56px 'Playfair Display', ${font.family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('THE NISHAT CHRONICLE', W / 2, 114);

      ctx.fillRect(68, 162, W - 136, 5);
      ctx.fillRect(68, 173, W - 136, 2);

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          ctx.fillStyle = '#44403c';
          ctx.font = `700 22px ${font.family}`;
          if (categoryLabel) {
            ctx.textAlign = 'left';
            ctx.fillText(categoryLabel, 68, 206, 480);
          }
          if (trimmedDate) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedDate, W - 68, 206, 480);
          }
        });
      }
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(68, 234, W - 136, 3);
      ctx.restore();

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rect',
          backdropPrimary: '#dfd5be',
          borderWidth: 4,
          borderColor: palette.borderColor,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 84, 290, 48, palette.badgeBg, palette.badgeText, 4, 'left', 23);
        });
      }

      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(615, 295, 2, 740);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(84, 1085, W - 168, 6);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(36, H - 122, W - 72, 86);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 78, H - 79, W - 480);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 78, H - 79, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: 68, y: 74, maxWidth: 140, maxHeight: 68, align: 'left', surfaceIsDark: false });
    }

    case 'quote-midnight-gold-luxury': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.5, palette.bgSecondary);
      grad.addColorStop(1, palette.bgPrimary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        const glow = ctx.createRadialGradient(W / 2, 460, 40, W / 2, 460, 520);
        glow.addColorStop(0, `${palette.accent}33`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = `${palette.borderColor}88`;
        ctx.lineWidth = 3;
        drawChamferedRect(ctx, 36, 36, W - 72, H - 72, 0, 42, 42, 42, 42);
        ctx.stroke();
        ctx.restore();
      }

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'chamfer',
          chamfers: [68, 68, 68, 68],
          borderWidth: 6,
          borderColor: palette.borderColor,
          backdropColor: '#18181b',
          backdropSecondary: '#09090b',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, W / 2, 82, 46, palette.badgeBg, palette.badgeText, 4, 'center', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, pBox.y + pBox.height + 54, 72 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.accent;
          ctx.fillRect(W / 2 - 64, H - 256, 128, 4);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || palette.borderColor;
          ctx.font = `800 38px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 234, W - 220);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#a1a1aa';
            ctx.font = `500 24px ${font.family}`;
            ctx.fillText(subLine, W / 2, H - 184, W - 220);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, W / 2 - 110, H - 134, 38, `${palette.accent}28`, palette.borderColor);
      }

      const mglFooter = [trimmedCta, trimmedUrl].filter(Boolean).join('  •  ');
      if (!hideFooter && mglFooter) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(mglFooter, W / 2, H - 56, W - 180);
          ctx.restore();
        });
      }

      return done({ x: 84, y: 74, maxWidth: 165, maxHeight: 64, align: 'left', surfaceIsDark: true });
    }

    case 'sports-cricket-stadium-card': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = `${palette.accent}18`;
        ctx.beginPath();
        ctx.moveTo(W * 0.4, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H * 0.65);
        ctx.lineTo(W * 0.68, H);
        ctx.lineTo(W * 0.25, H);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `${palette.accent}44`;
        ctx.lineWidth = 4;
        ctx.strokeRect(28, 28, W - 56, H - 56);
        ctx.restore();
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'chamfer',
          chamfers: [48, 0, 48, 0],
          backdropPrimary: '#064e3b',
          borderWidth: 6,
          borderColor: palette.accent,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 575, 195, 50, palette.badgeBg, palette.badgeText, 8, 'left', 24);
        });
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(575, 266, 92, 7);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 102, W, 102);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `800 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const leftMeta = [trimmedCta, hideDateBadge ? '' : trimmedDate].filter(Boolean).join('  •  ');
          if (leftMeta) ctx.fillText(leftMeta, 64, H - 51, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 64, H - 51, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 245, y: 54, maxWidth: 185, maxHeight: 68, align: 'right', surfaceIsDark: true });
    }

    case 'quote-gradient-duotone-split': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(0.55, '#4338ca');
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        drawHalftoneDots(ctx, 24, 24, W - 48, H - 48, 28, 3, '#ffffff', 0.08);
      }

      const qx = 460;
      const qy = 185;
      const qw = 675;
      const qh = 680;
      ctx.save();
      ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.32)';
      ctx.shadowBlur = 38;
      drawRoundedRect(ctx, qx, qy, qw, qh, 38);
      ctx.fill();
      ctx.restore();

      const pBox = template.photoBox;
      if (shouldDrawPhoto) {
        drawQuotePhoto(pBox, {
          shape: 'rounded',
          radius: 40,
          borderWidth: 8,
          borderColor: palette.accent,
          backdropColor: '#1e1b4b',
          backdropSecondary: '#312e81',
          photoDeleted,
        });
      }

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          const topMeta = [categoryLabel, trimmedDate].filter(Boolean).join('  •  ');
          drawPillBadge(ctx, topMeta, 555, 224, 46, palette.badgeBg, palette.badgeText, 23, 'left', 22);
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, 595, 315, 68 * quoteScale, qs.quoteMarkColor);
      }

      if (!hideAuthor && (qs.authorName || qs.authorTitle || trimmedSource)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `800 36px ${font.family}`;
          ctx.fillText(qs.authorName, 74, 790, 360);
          const subLine = [qs.authorTitle, trimmedSource].filter(Boolean).join(' · ');
          if (subLine) {
            ctx.fillStyle = qs.authorTitleColor || '#cbd5e1';
            ctx.font = `500 23px ${font.family}`;
            ctx.fillText(subLine, 74, 840, 360);
          }
          ctx.restore();
        });
      }

      if (qs.showSocialIcons) {
        drawSocialIcons(ctx, 74, 915, 38, palette.accent, '#0f172a');
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 94, W, 94);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 74, H - 47, W - 460);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 74, H - 47, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 245, y: 54, maxWidth: 175, maxHeight: 66, align: 'right', surfaceIsDark: true });
    }

    case 'news-field-reporter-live': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle camera HUD border & corner brackets
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, W - 56, H - 56);

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rounded',
          radius: 18,
          backdropPrimary: '#111827',
          borderWidth: 4,
          borderColor: palette.borderColor,
        });
      }

      // Viewfinder corner brackets inside photo edges
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 5;
      const bLen = 40;
      const pad = 16;
      const x1 = box.x + pad;
      const y1 = box.y + pad;
      const x2 = box.x + box.width - pad;
      const y2 = box.y + box.height - pad;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + bLen);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1 + bLen, y1);
      ctx.moveTo(x2 - bLen, y1);
      ctx.lineTo(x2, y1);
      ctx.lineTo(x2, y1 + bLen);
      ctx.moveTo(x1, y2 - bLen);
      ctx.lineTo(x1, y2);
      ctx.lineTo(x1 + bLen, y2);
      ctx.moveTo(x2 - bLen, y2);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 - bLen);
      ctx.stroke();
      ctx.restore();

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            ctx.save();
            ctx.font = `800 24px ${font.family}`;
            const pillW = Math.min(480, Math.max(200, ctx.measureText(categoryLabel).width + 82));
            ctx.fillStyle = palette.badgeBg;
            drawRoundedRect(ctx, 76, 56, pillW, 50, 10);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(104, 81, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(categoryLabel, 126, 82, pillW - 60);
            ctx.restore();
          }
          if (trimmedDate) {
            ctx.save();
            ctx.fillStyle = '#cbd5e1';
            ctx.font = `600 23px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedDate, W - 76, 81, 340);
            ctx.restore();
          }
        });
      }

      // Chyron accent bar above headline
      ctx.fillStyle = palette.accent;
      ctx.fillRect(W / 2 - 90, 868, 180, 6);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 96, W, 96);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `800 26px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 76, H - 48, W - 470);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 76, H - 48, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W / 2 - 80, y: 46, maxWidth: 160, maxHeight: 68, align: 'center', surfaceIsDark: true });
    }

    case 'news-investigative-dossier': {
      ctx.fillStyle = palette.bgSecondary;
      ctx.fillRect(0, 0, W, H);

      // Dark upper dossier header block
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, 520);

      // Top crimson strip
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, W, 14);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 84, 58, 50, palette.badgeBg, palette.badgeText, 8, 'left', 24);
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rect',
          backdropPrimary: '#27272a',
          borderWidth: 6,
          borderColor: '#ffffff',
        });
      }

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      // Crimson lead bar + right-aligned date strip just below photo
      ctx.fillStyle = palette.accent;
      ctx.fillRect(84, box.y + box.height + 36, 96, 8);

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = '#475569';
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, W - 84, box.y + box.height + 40, 460);
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 94, W, 94);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(0, H - 94, W, 4);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 84, H - 47, W - 470);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 84, H - 47, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 260, y: 46, maxWidth: 176, maxHeight: 72, align: 'right', surfaceIsDark: true });
    }

    case 'news-tv-lower-third-anchor': {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.strokeStyle = `${palette.borderColor}44`;
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.restore();

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 96, 48, 50, palette.badgeBg, palette.badgeText, 8, 'left', 24);
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'chamfer',
          chamfers: [0, 36, 0, 36],
          backdropPrimary: '#0a1931',
          borderWidth: 5,
          borderColor: palette.borderColor,
        });
      }

      // Lower-third broadcast divider strip + date
      ctx.fillStyle = palette.accent;
      ctx.fillRect(96, box.y + box.height + 28, 120, 6);
      ctx.fillStyle = `${palette.borderColor}55`;
      ctx.fillRect(226, box.y + box.height + 30, W - 322, 2);

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = '#bae6fd';
          ctx.font = `700 23px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, W - 96, box.y + box.height + 56, 440);
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 90, W, 90);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(0, H - 90, W, 4);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 96, H - 45, W - 480);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 96, H - 45, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 266, y: 40, maxWidth: 170, maxHeight: 68, align: 'right', surfaceIsDark: true });
    }

    case 'news-special-correspondent': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      // Deep teal upper header backdrop
      ctx.fillStyle = palette.bgSecondary;
      ctx.fillRect(0, 0, W, 310);

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = '#ccfbf1';
          ctx.font = `700 24px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, 84, 78, 440);
          ctx.restore();
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rounded',
          radius: 24,
          backdropPrimary: '#134e4a',
          borderWidth: 6,
          borderColor: '#ffffff',
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2, box.y + box.height - 25, 50, palette.badgeBg, palette.badgeText, 25, 'center', 24);
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 94, W, 94);
        ctx.fillStyle = palette.accent;
        ctx.fillRect(0, H - 94, W, 5);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 84, H - 47, W - 470);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 84, H - 47, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 260, y: 42, maxWidth: 176, maxHeight: 70, align: 'right', surfaceIsDark: true });
    }

    case 'news-urgent-alert-crimson': {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = `${palette.accent}55`;
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, 96, 48, 50, palette.badgeBg, palette.badgeText, 8, 'left', 25);
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'chamfer',
          chamfers: [28, 0, 28, 0],
          backdropPrimary: '#450a0a',
          borderWidth: 5,
          borderColor: palette.accent,
        });
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(96, box.y + box.height + 26, 110, 6);

      if (!hideDateBadge && trimmedDate) {
        runDateGroup(() => {
          ctx.save();
          ctx.fillStyle = '#fde047';
          ctx.font = `700 23px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimmedDate, W - 96, box.y + box.height + 30, 440);
          ctx.restore();
        });
      }

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(0, H - 88, W, 88);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `800 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 96, H - 44, W - 480);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 96, H - 44, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W - 266, y: 40, maxWidth: 170, maxHeight: 68, align: 'right', surfaceIsDark: true });
    }

    case 'news-national-desk-report': {
      ctx.fillStyle = palette.bgPrimary;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = palette.bgSecondary;
      ctx.fillRect(0, 0, W, 16);

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, W - 60, H - 60);

      if (!hideDateBadge && (categoryLabel || trimmedDate)) {
        runDateGroup(() => {
          if (categoryLabel) {
            drawPillBadge(ctx, categoryLabel, 84, 60, 48, palette.badgeBg, palette.badgeText, 8, 'left', 23);
          }
          if (trimmedDate) {
            ctx.save();
            ctx.fillStyle = '#064e3b';
            ctx.font = `700 23px ${font.family}`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(trimmedDate, W - 84, 84, 340);
            ctx.restore();
          }
        });
      }

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box, {
          shape: 'rounded',
          radius: 14,
          backdropPrimary: '#ecfdf5',
          borderWidth: 4,
          borderColor: palette.bgSecondary,
        });
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(W / 2 - 70, box.y + box.height + 34, 140, 6);

      if (!hideFooter) {
        ctx.fillStyle = palette.footerBg;
        ctx.fillRect(30, H - 116, W - 60, 86);
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText;
          ctx.font = `700 25px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (trimmedCta) ctx.fillText(trimmedCta, 84, H - 73, W - 490);
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 84, H - 73, 360);
          }
          ctx.restore();
        });
      }

      return done({ x: W / 2 - 90, y: 50, maxWidth: 180, maxHeight: 68, align: 'center', surfaceIsDark: false });
    }

    case 'tiktok-chalkboard-quote': {
      const vKey = template.variantKey;
      const topChalkH = vKey === 'abbu' ? Math.round(H * 0.068) : 0;
      const splitY = vKey === 'physics' ? Math.round(H * 0.405) : Math.round(H * 0.448);
      const authorTextTrim = qs.authorName.trim();
      const rightFooterText = [trimmedUrl, trimmedCta].filter(Boolean).join('  •  ');
      const hasFooterBar = (!hideAuthor && authorTextTrim.length > 0) || (!hideFooter && rightFooterText.length > 0);
      const footerH = hasFooterBar ? 86 : 0;

      // Top dark chalk sliver for abbu variant
      if (topChalkH > 0) {
        ctx.fillStyle = '#07080b';
        ctx.fillRect(0, 0, W, topChalkH);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 2.4;
        // Beaker left
        ctx.beginPath();
        ctx.moveTo(W * 0.03, 18);
        ctx.lineTo(W * 0.11, 18);
        ctx.lineTo(W * 0.09, topChalkH - 12);
        ctx.quadraticCurveTo(W * 0.07, topChalkH - 4, W * 0.05, topChalkH - 12);
        ctx.closePath();
        ctx.stroke();
        // Top formula chalk doodles
        ctx.font = `italic 600 ${Math.round(W * 0.028)}px Georgia, serif`;
        ctx.fillText('H - C - H', W * 0.16, topChalkH * 0.45);
        ctx.fillText('F = 1 / r · mon⁻² t', W * 0.35, topChalkH * 0.52);
        ctx.strokeStyle = '#ea580c';
        ctx.strokeRect(W * 0.65, 22, W * 0.065, topChalkH - 30);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        for (let b = 0; b < 4; b++) {
          ctx.beginPath();
          ctx.moveTo(W * 0.87, 18 + b * 16);
          ctx.lineTo(W * 0.97, 18 + b * 16);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Upper headline panel (white or user gradient override)
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, topChalkH, W, splitY - topChalkH, bgGradient)
        : qs.cardSurfaceColor || '#ffffff';
      ctx.fillRect(0, topChalkH, W, splitY - topChalkH);

      // Decorative vectors in header zone
      if (qs.showDecorShapes) {
        const accentRed = palette.accent === '#ffffff' ? '#ef4444' : palette.accent || '#ef4444';
        if (vKey === 'meyeder-baba' || vKey === 'sompod' || vKey === 'chalk-social') {
          ctx.save();
          ctx.fillStyle = accentRed;
          const burstAngles = [-0.42, 0.04, 0.48];
          for (const ang of burstAngles) {
            // Left bursts
            ctx.save();
            ctx.translate(W * 0.088, topChalkH + 86);
            ctx.rotate(ang);
            drawRoundedRect(ctx, -58, -9, 44, 15, 7);
            ctx.fill();
            ctx.restore();
            // Right bursts
            ctx.save();
            ctx.translate(W * 0.912, topChalkH + 86);
            ctx.rotate(-ang);
            drawRoundedRect(ctx, 14, -9, 44, 15, 7);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();

          // Curved red underline divider above chalkboard
          ctx.save();
          ctx.strokeStyle = accentRed;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(W * 0.14, splitY - 6);
          ctx.quadraticCurveTo(W * 0.5, splitY - 40, W * 0.86, splitY - 6);
          ctx.stroke();
          ctx.restore();
        }

        if (vKey === 'sompod') {
          // Warning triangle badge at top center
          const wx = W / 2;
          const wy = topChalkH + 46;
          ctx.save();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W * 0.24, wy + 8);
          ctx.lineTo(wx - 48, wy + 8);
          ctx.moveTo(wx + 48, wy + 8);
          ctx.lineTo(W * 0.76, wy + 8);
          ctx.stroke();

          ctx.strokeStyle = '#dc2626';
          ctx.fillStyle = '#ffffff';
          ctx.lineWidth = 6;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(wx, wy - 26);
          ctx.lineTo(wx + 32, wy + 26);
          ctx.lineTo(wx - 32, wy + 26);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.font = '900 32px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', wx, wy + 8);
          ctx.restore();
        }

        if (vKey === 'meyeder-baba') {
          // Top-right white dove + heart accents
          ctx.save();
          ctx.font = '74px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🕊️', W - 82, topChalkH + 74);
          ctx.font = '68px sans-serif';
          ctx.fillText('❤️', W - 76, splitY - 62);
          ctx.restore();
        }
      }

      // Lower chalkboard science/math zone
      drawChalkboardScienceBackdrop(
        ctx,
        0,
        splitY,
        W,
        H - splitY - footerH,
        vKey,
        qs.sourceText || '',
        palette.accent,
        font.family,
      );

      // Sticker cutout portrait
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          stickerOutlineWidth: 11,
          stickerOutlineColor: '#ffffff',
          photoDeleted,
        });
      }

      if (footerH > 0) {
        drawTikTokSocialFooter(
          ctx,
          W,
          H - footerH,
          footerH,
          authorTextTrim,
          rightFooterText,
          palette.footerBg || '#050608',
          palette.footerText || '#ffffff',
          font.family,
          {
            hideAuthor,
            hideFooter,
            runAuthor: runAuthorGroup,
            runFooter: runFooterGroup,
          },
        );
      }

      return done({ x: W - 184, y: topChalkH + 20, maxWidth: 150, maxHeight: 54, align: 'right', surfaceIsDark: false });
    }

    case 'tiktok-torn-paper-sad': {
      const vKey = template.variantKey;
      const splitY = Math.round(H * (vKey === 'beige' ? 0.445 : 0.46));
      const seed = vKey === 'beige' ? 29 : 17;

      // Top dark backdrop & full-bleed upper photo
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, splitY + 90);
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          photoDeleted,
        });
      }

      // White/cream torn fiber rim edge
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = -5;
      drawTornPaperEdgePath(ctx, W, splitY - 8, H, seed);
      ctx.fillStyle = vKey === 'beige' ? '#f8ebd2' : '#fde8c3';
      ctx.fill();
      ctx.restore();

      // Main torn kraft / parchment paper
      ctx.save();
      drawTornPaperEdgePath(ctx, W, splitY, H, seed);
      ctx.clip();

      const paintKraftBody = (targetCtx: CanvasRenderingContext2D, cw: number, ch: number) => {
        const paperGrad = targetCtx.createRadialGradient(
          cw * 0.5,
          splitY + (ch - splitY) * 0.45,
          60,
          cw * 0.5,
          splitY + (ch - splitY) * 0.45,
          cw * 0.72,
        );
        paperGrad.addColorStop(0, palette.bgPrimary);
        paperGrad.addColorStop(1, palette.bgSecondary);
        targetCtx.fillStyle = paperGrad;
        targetCtx.fillRect(0, splitY - 50, cw, ch - splitY + 50);

        if (vKey !== 'beige') {
          const vig = targetCtx.createRadialGradient(
            cw * 0.5,
            splitY + (ch - splitY) * 0.48,
            cw * 0.25,
            cw * 0.5,
            splitY + (ch - splitY) * 0.5,
            cw * 0.68,
          );
          vig.addColorStop(0, 'rgba(120, 53, 15, 0)');
          vig.addColorStop(0.75, 'rgba(120, 53, 15, 0.18)');
          vig.addColorStop(1, 'rgba(69, 26, 3, 0.52)');
          targetCtx.fillStyle = vig;
          targetCtx.fillRect(0, splitY - 50, cw, ch - splitY + 50);
        }

        targetCtx.fillStyle = 'rgba(69, 26, 3, 0.08)';
        for (let i = 0; i < 160; i++) {
          const gx = ((i * 197 + 43) % 1000) * (cw / 1000);
          const gy = splitY + ((i * 263 + 17) % 1000) * ((ch - splitY) / 1000);
          targetCtx.fillRect(gx, gy, (i % 3) + 1.5, (i % 2) + 1.5);
        }
      };

      if (bgGradient?.enabled) {
        ctx.fillStyle = createBackgroundGradientFill(ctx, 0, splitY - 40, W, H - splitY + 40, bgGradient);
        ctx.fillRect(0, splitY - 50, W, H - splitY + 50);
        ctx.fillStyle = 'rgba(69, 26, 3, 0.08)';
        for (let i = 0; i < 160; i++) {
          const gx = ((i * 197 + 43) % 1000) * (W / 1000);
          const gy = splitY + ((i * 263 + 17) % 1000) * ((H - splitY) / 1000);
          ctx.fillRect(gx, gy, (i % 3) + 1.5, (i % 2) + 1.5);
        }
      } else {
        const cachedKraft = getCachedBackdrop(
          `kraft:${vKey || ''}:${splitY}:${palette.bgPrimary}:${palette.bgSecondary}`,
          W,
          H,
          paintKraftBody,
        );
        if (cachedKraft) {
          ctx.drawImage(cachedKraft, 0, 0, W, H);
        } else {
          paintKraftBody(ctx, W, H);
        }
      }
      ctx.restore();

      // Bottom-left author signature (mini framed photo next to it is rendered by the custom logo layer)
      const authorTxt = qs.authorName.trim();
      const authorTitleTxt = qs.authorTitle.trim();
      if (!hideAuthor && (authorTxt || authorTitleTxt)) {
        const avX = 32;
        const avY = H - 102;
        const avS = 72;

        runAuthorGroup(() => {
          ctx.save();
          const sigX = avX + avS + 20;
          const sigY = avY + 26;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';

          if (authorTxt) {
            ctx.fillStyle = qs.authorNameColor || '#111827';
            ctx.font = `900 32px ${font.family}`;
            ctx.fillText(authorTxt, sigX, sigY, 300);

            const nameW = Math.min(260, ctx.measureText(authorTxt).width);
            ctx.fillStyle = qs.authorNameColor || '#111827';
            ctx.fillRect(sigX, sigY + 18, nameW + 58, 3);
            ctx.font = '24px sans-serif';
            ctx.fillText('✒️', sigX + nameW + 14, sigY - 2);
          }

          if (authorTitleTxt) {
            ctx.fillStyle = qs.authorTitleColor || '#44403c';
            ctx.font = `600 22px Georgia, serif`;
            ctx.fillText(authorTitleTxt, sigX, authorTxt ? sigY + 36 : sigY + 12, 360);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedUrl || trimmedCta)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = '#1c1917';
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W - 36, H - 46, W * 0.44);
          ctx.restore();
        });
      }

      return done({ x: 32, y: H - 102, maxWidth: 72, maxHeight: 72, align: 'center', surfaceIsDark: false, variant: 'author-square' });
    }

    case 'tiktok-soft-fade-sidebar': {
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H, bgGradient)
        : (() => {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, 0, W, H);

      const fadeCol = bgGradient?.enabled ? (bgGradient.colors?.[0] || palette.bgPrimary) : palette.bgPrimary;
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          featherLeft: true,
          fadeColor: fadeCol,
          photoDeleted,
        });
      }

      // Soft ambient left mist vignette so right portrait blends seamlessly
      ctx.save();
      const mist = ctx.createLinearGradient(0, 0, W * 0.56, 0);
      mist.addColorStop(0, fadeCol);
      mist.addColorStop(0.55, `${fadeCol}d8`);
      mist.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W * 0.58, H);
      ctx.restore();

      // Top-left hanging crimson-bordered bookmark quote tab
      if (showQuotes) {
        const tabX = Math.round(W * 0.038);
        const tabW = Math.round(W * 0.105);
        const tabH = Math.round(H * 0.155);
        ctx.save();
        ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
        ctx.strokeStyle = qs.quoteMarkColor || palette.accent;
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, tabX, -4, tabW, tabH + 4, [0, 0, 18, 18]);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = qs.quoteMarkColor || palette.accent;
        ctx.font = `900 ${Math.round(92 * quoteScale)}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('”', tabX + tabW / 2, tabH * 0.68);
        ctx.restore();
      }

      // Bottom-right feather quill + author signature
      const sfAuthorTxt = qs.authorName.trim();
      const sfTitleTxt = qs.authorTitle.trim();
      if (!hideAuthor && (sfAuthorTxt || sfTitleTxt)) {
        ctx.save();
        const sigFade = ctx.createLinearGradient(0, H - 195, 0, H);
        sigFade.addColorStop(0, 'rgba(255,255,255,0)');
        sigFade.addColorStop(0.55, `${fadeCol}dc`);
        sigFade.addColorStop(1, fadeCol);
        ctx.fillStyle = sigFade;
        ctx.fillRect(W * 0.32, H - 195, W * 0.68, 195);
        ctx.restore();

        runAuthorGroup(() => {
          const sx = W * 0.58;
          const sy = H - 72;
          ctx.save();
          // Stylized quill feather icon
          ctx.translate(sx - 38, sy + 2);
          ctx.rotate(-0.45);
          ctx.fillStyle = qs.quoteMarkColor || palette.accent;
          ctx.beginPath();
          ctx.moveTo(-26, 12);
          ctx.quadraticCurveTo(0, -16, 30, -8);
          ctx.quadraticCurveTo(8, 12, -26, 12);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-28, 13);
          ctx.lineTo(26, -6);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (sfAuthorTxt) {
            ctx.fillStyle = qs.authorNameColor || '#111827';
            ctx.font = `800 30px ${font.family}`;
            ctx.fillText(sfAuthorTxt, sx, sfTitleTxt ? sy - 10 : sy + 2, 390);
          }
          if (sfTitleTxt) {
            ctx.fillStyle = qs.authorTitleColor || palette.accent;
            ctx.font = `700 26px ${font.family}`;
            ctx.fillText(sfTitleTxt, sx, sfAuthorTxt ? sy + 22 : sy + 2, 390);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedUrl || trimmedCta)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = isDarkColor(fadeCol) ? '#e2e8f0' : palette.accent;
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W * 0.055, H - 54, W * 0.44);
          ctx.restore();
        });
      }

      return done({ x: W - 184, y: 28, maxWidth: 150, maxHeight: 54, align: 'right', surfaceIsDark: isDarkColor(palette.bgPrimary) });
    }

    case 'tiktok-cream-arch-quote': {
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H, bgGradient)
        : (() => {
            const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 80, W * 0.5, H * 0.5, W * 0.85);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, 0, W, H);

      // Bottom-right olive/brown curved quarter-circle arc
      if (qs.showDecorShapes) {
        ctx.save();
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(W * 1.05, H * 1.04, W * 0.54, Math.PI * 0.96, Math.PI * 1.56);
        ctx.lineTo(W * 1.05, H * 1.04);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Top-center hanging rounded-bottom pill tab with white quote mark
      if (showQuotes) {
        const pillW = 136;
        const pillH = 112;
        const pillX = (W - pillW) / 2;
        ctx.save();
        ctx.fillStyle = qs.quoteMarkColor || palette.accent;
        drawRoundedRect(ctx, pillX, -6, pillW, pillH + 6, [0, 0, 26, 26]);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(92 * quoteScale)}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('”', W / 2, pillH * 0.64);
        ctx.restore();
      }

      // Bottom-left portrait cutout
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          photoDeleted,
        });
      }

      // Right-middle vertical accent bar + author signature
      const archAuthorTxt = qs.authorName.trim();
      const archTitleTxt = qs.authorTitle.trim();
      if (!hideAuthor && (archAuthorTxt || archTitleTxt)) {
        runAuthorGroup(() => {
          const barX = W * 0.915;
          const barY = H * 0.535;
          ctx.save();
          ctx.fillStyle = palette.accent;
          drawRoundedRect(ctx, barX, barY, 15, 108, 8);
          ctx.fill();

          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          if (archAuthorTxt) {
            ctx.fillStyle = qs.authorNameColor || palette.accent;
            ctx.font = `800 32px ${font.family}`;
            ctx.fillText(archAuthorTxt, barX - 20, archTitleTxt ? barY + 34 : barY + 54, 420);
          }
          if (archTitleTxt) {
            ctx.fillStyle = qs.authorTitleColor || palette.borderColor;
            ctx.font = `700 28px ${font.family}`;
            ctx.fillText(archTitleTxt, barX - 20, archAuthorTxt ? barY + 74 : barY + 54, 420);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedUrl || trimmedCta)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = isDarkColor(palette.accent) ? '#ffffff' : '#111827';
          ctx.font = `700 22px ${font.family}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W - 42, H - 44, W * 0.42);
          ctx.restore();
        });
      }

      return done({ x: 36, y: 30, maxWidth: 145, maxHeight: 54, align: 'left', surfaceIsDark: isDarkColor(palette.bgPrimary) });
    }

    case 'tiktok-crimson-fabric-bold': {
      const topStripH = Math.round(H * 0.042);
      const midBottom = Math.round(H * 0.478);

      // Top crimson textured strip
      drawCrimsonFabricTexture(ctx, 0, 0, W, topStripH, palette.bgPrimary, palette.bgSecondary);

      // Clean white quote box (or gradient if customized)
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, topStripH, W, midBottom - topStripH, bgGradient)
        : qs.cardSurfaceColor || '#ffffff';
      ctx.fillRect(0, topStripH, W, midBottom - topStripH);

      // Bottom crimson textured fabric
      drawCrimsonFabricTexture(ctx, 0, midBottom, W, H - midBottom, palette.bgPrimary, palette.bgSecondary);

      // Author handle on left side of crimson fabric
      if (!hideAuthor && qs.authorName) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = qs.authorNameColor || 'rgba(255,255,255,0.94)';
          ctx.font = `700 28px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(qs.authorName, W * 0.048, H * 0.585, 215);
          ctx.restore();
        });
      }

      // Sticker cutout portrait with white outline
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          stickerOutlineWidth: 12,
          stickerOutlineColor: '#ffffff',
          photoDeleted,
        });
      }

      if (!hideFooter && (trimmedUrl || trimmedCta)) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 10, 12, 0.78)';
        ctx.fillRect(0, H - 62, W, 62);
        ctx.restore();
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 23px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W / 2, H - 31, W * 0.88);
          ctx.restore();
        });
      }

      return done({ x: 36, y: topStripH + 20, maxWidth: 150, maxHeight: 54, align: 'left', surfaceIsDark: false });
    }

    case 'tiktok-circle-aura-collage': {
      const hasAuraFooter = Boolean(trimmedCta || trimmedUrl);
      const footerH = !hideFooter && hasAuraFooter ? 48 : 0;
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H - footerH, bgGradient)
        : palette.bgPrimary || '#ffffff';
      ctx.fillRect(0, 0, W, H - footerH);

      if (qs.showDecorShapes) {
        // Subtle warm accent mist bottom-left
        ctx.save();
        const mist = ctx.createRadialGradient(W * 0.24, H * 0.82, 20, W * 0.24, H * 0.82, W * 0.34);
        mist.addColorStop(0, `${palette.accent}38`);
        mist.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = mist;
        ctx.fillRect(0, H * 0.5, W * 0.65, H * 0.5 - footerH);

        // Top-right 3 red speed lines
        ctx.fillStyle = palette.accent;
        for (let i = 0; i < 3; i++) {
          const lw = W * (0.18 - i * 0.042);
          drawRoundedRect(ctx, W - lw - 24, H * (0.048 + i * 0.02), lw, 7, 4);
          ctx.fill();
        }

        // Large vibrant circle aura behind portrait
        const circleR = W * 0.3;
        const circleCx = W * 0.76;
        const circleCy = H * 0.54;
        const cGrad = ctx.createRadialGradient(
          circleCx - circleR * 0.2,
          circleCy - circleR * 0.2,
          20,
          circleCx,
          circleCy,
          circleR,
        );
        cGrad.addColorStop(0, palette.accent);
        cGrad.addColorStop(1, palette.borderColor || palette.accent);
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(circleCx, circleCy, circleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Portrait cutout overlapping the red circle
      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          photoDeleted,
        });
      }

      // Hand-drawn curved underline below left headline + author signature
      if (qs.showDecorShapes) {
        ctx.save();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(W * 0.055, H * 0.648);
        ctx.quadraticCurveTo(W * 0.24, H * 0.632, W * 0.445, H * 0.65);
        ctx.stroke();
        ctx.restore();
      }

      if (!hideAuthor && qs.authorName) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = qs.authorNameColor || '#111827';
          ctx.font = `700 30px ${font.family}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(qs.authorName, W * 0.06, H * 0.72, 420);
          ctx.restore();
        });
      }

      if (footerH > 0) {
        ctx.save();
        ctx.fillStyle = palette.footerBg || '#eab308';
        ctx.fillRect(0, H - footerH, W, footerH);
        ctx.restore();

        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText || '#111827';
          ctx.font = `900 25px ${font.family}`;
          ctx.textBaseline = 'middle';
          if (trimmedCta) {
            ctx.textAlign = 'left';
            ctx.fillText(trimmedCta, 26, H - footerH / 2 + 1, trimmedUrl ? W * 0.44 : W * 0.9);
          }
          if (trimmedUrl) {
            ctx.textAlign = 'right';
            ctx.fillText(trimmedUrl, W - 26, H - footerH / 2 + 1, trimmedCta ? W * 0.48 : W * 0.9);
          }
          ctx.restore();
        });
      }

      return done({ x: 38, y: 30, maxWidth: 150, maxHeight: 54, align: 'left', surfaceIsDark: false });
    }

    case 'tiktok-neon-dark-lyric': {
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H, bgGradient)
        : (() => {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        const glow = ctx.createRadialGradient(W * 0.5, H * 0.28, 30, W * 0.5, H * 0.28, W * 0.46);
        glow.addColorStop(0, `${palette.accent}44`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        // Minimal audio equalizer bars bottom-center
        const eqY = H - 154;
        const eqHeights = [14, 28, 18, 36, 22, 32, 16, 26, 12];
        ctx.fillStyle = palette.accent;
        eqHeights.forEach((eh, idx) => {
          const ex = W / 2 - (eqHeights.length * 14) / 2 + idx * 14;
          drawRoundedRect(ctx, ex, eqY - eh / 2, 7, eh, 4);
          ctx.fill();
        });
        ctx.restore();
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2 - 140, 44, 44, palette.badgeBg, palette.badgeText, 22, 'center', 21);
        });
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'rounded',
          radius: 34,
          borderWidth: 6,
          borderColor: palette.borderColor,
          backdropColor: palette.bgPrimary,
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        const qy = template.photoBox.y + template.photoBox.height + 52;
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, qy, 58 * quoteScale, qs.quoteMarkColor || palette.accent, false);
      }

      if (!hideAuthor && qs.authorName) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.fillStyle = qs.authorNameColor || '#ffffff';
          ctx.font = `700 28px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(qs.authorName, W / 2, H - 102, W * 0.8);
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.fillStyle = palette.footerText || '#cbd5e1';
          ctx.font = `600 22px ${font.family}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W / 2, H - 56, W * 0.86);
          ctx.restore();
        });
      }

      return done({ x: 44, y: 38, maxWidth: 150, maxHeight: 54, align: 'left', surfaceIsDark: true });
    }

    case 'tiktok-gradient-glass-reel': {
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H, bgGradient)
        : (() => {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, 0, W, H);

      if (qs.showDecorShapes) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(W * 0.14, H * 0.2, W * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.borderColor;
        ctx.beginPath();
        ctx.arc(W * 0.88, H * 0.82, W * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Frosted glass card
      const cardX = 72;
      const cardY = 295;
      const cardW = W - 144;
      const cardH = H - 395;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.34)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = qs.cardSurfaceColor || 'rgba(15, 23, 42, 0.56)';
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 42);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 42);
      ctx.stroke();
      ctx.restore();

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'circle',
          borderWidth: 8,
          borderColor: palette.borderColor,
          backdropColor: palette.bgPrimary,
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2 - 145, 526, 44, palette.badgeBg, palette.badgeText, 22, 'center', 21);
        });
      }

      const glassAuthorTxt = qs.authorName.trim();
      const glassTitleTxt = qs.authorTitle.trim();
      if (!hideAuthor && (glassAuthorTxt || glassTitleTxt)) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (glassAuthorTxt) {
            ctx.fillStyle = qs.authorNameColor || '#ffffff';
            ctx.font = `800 30px ${font.family}`;
            ctx.fillText(glassAuthorTxt, W / 2, glassTitleTxt ? H - 220 : H - 200, cardW - 80);
          }
          if (glassTitleTxt) {
            ctx.fillStyle = qs.authorTitleColor || palette.borderColor;
            ctx.font = `600 24px ${font.family}`;
            ctx.fillText(glassTitleTxt, W / 2, glassAuthorTxt ? H - 180 : H - 200, cardW - 80);
          }
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.font = `600 22px ${font.family}`;
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W / 2, H - 54, W * 0.86);
          ctx.restore();
        });
      }

      return done({ x: 46, y: 38, maxWidth: 150, maxHeight: 54, align: 'left', surfaceIsDark: isDarkColor(palette.bgPrimary) });
    }

    case 'tiktok-split-meme-duo': {
      const topBandH = 72;
      const splitY = Math.round(H * 0.45);
      const splitAuthorTxt = qs.authorName.trim();
      const splitRightFooterTxt = [trimmedUrl, trimmedCta].filter(Boolean).join('  •  ');
      const hasSplitFooter = (!hideAuthor && splitAuthorTxt.length > 0) || (!hideFooter && splitRightFooterTxt.length > 0);
      const footerH = hasSplitFooter ? 86 : 0;

      // Upper header bar
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, topBandH, bgGradient)
        : palette.bgPrimary;
      ctx.fillRect(0, 0, W, topBandH);

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2 - 150, 14, 44, palette.badgeBg, palette.badgeText, 22, 'center', 22);
        });
      }

      // Crisp middle quote panel
      ctx.fillStyle = qs.cardSurfaceColor || '#ffffff';
      ctx.fillRect(0, topBandH, W, splitY - topBandH);

      // Lower rich gradient backdrop
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, splitY, W, H - splitY - footerH, bgGradient)
        : (() => {
            const g = ctx.createLinearGradient(0, splitY, W, H);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, splitY, W, H - splitY - footerH);

      // Accent divider
      ctx.fillStyle = palette.borderColor || palette.accent;
      ctx.fillRect(0, splitY - 6, W, 6);

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'soft-blend',
          stickerOutlineWidth: 10,
          stickerOutlineColor: '#ffffff',
          photoDeleted,
        });
      }

      if (footerH > 0) {
        drawTikTokSocialFooter(
          ctx,
          W,
          H - footerH,
          footerH,
          splitAuthorTxt,
          splitRightFooterTxt,
          palette.footerBg || '#111827',
          palette.footerText || '#ffffff',
          font.family,
          {
            hideAuthor,
            hideFooter,
            runAuthor: runAuthorGroup,
            runFooter: runFooterGroup,
          },
        );
      }

      return done({ x: 34, y: 10, maxWidth: 140, maxHeight: 50, align: 'left', surfaceIsDark: true });
    }

    case 'tiktok-poetry-minimal-glow': {
      ctx.fillStyle = bgGradient?.enabled
        ? createBackgroundGradientFill(ctx, 0, 0, W, H, bgGradient)
        : (() => {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, palette.bgPrimary);
            g.addColorStop(1, palette.bgSecondary);
            return g;
          })();
      ctx.fillRect(0, 0, W, H);

      // Aesthetic double inset hairline borders
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = palette.borderColor || palette.accent;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 32, 32, W - 64, H - 64, 28);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 22);
      ctx.stroke();
      ctx.restore();

      if (!hideDateBadge && categoryLabel) {
        runDateGroup(() => {
          drawPillBadge(ctx, categoryLabel, W / 2 - 140, 74, 44, palette.badgeBg, palette.badgeText, 22, 'center', 21);
        });
      }

      if (shouldDrawPhoto) {
        drawQuotePhoto(template.photoBox, {
          shape: 'arch',
          borderWidth: 6,
          borderColor: palette.borderColor,
          backdropColor: palette.bgPrimary,
          backdropSecondary: palette.bgSecondary,
          photoDeleted,
        });
      }

      if (showQuotes) {
        drawQuoteMark(ctx, qs.quoteMarkStyle, W / 2, template.photoBox.y + template.photoBox.height + 46, 52 * quoteScale, qs.quoteMarkColor || palette.accent, false);
      }

      if ((!hideAuthor && qs.authorName) || (!hideFooter && (trimmedCta || trimmedUrl))) {
        ctx.save();
        ctx.strokeStyle = `${palette.accent}55`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W * 0.34, H - 142);
        ctx.lineTo(W * 0.66, H - 142);
        ctx.stroke();
        ctx.restore();
      }

      if (!hideAuthor && qs.authorName) {
        runAuthorGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = qs.authorNameColor || palette.accent;
          ctx.font = `800 30px ${font.family}`;
          ctx.fillText(qs.authorName, W / 2, H - 104, W * 0.72);
          ctx.restore();
        });
      }

      if (!hideFooter && (trimmedCta || trimmedUrl)) {
        runFooterGroup(() => {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = qs.authorTitleColor || palette.accent;
          ctx.font = `600 22px ${font.family}`;
          ctx.fillText([trimmedCta, trimmedUrl].filter(Boolean).join('  •  '), W / 2, H - 66, W * 0.8);
          ctx.restore();
        });
      }

      return done({ x: 56, y: 52, maxWidth: 150, maxHeight: 54, align: 'left', surfaceIsDark: isDarkColor(palette.bgPrimary) });
    }

    default: {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, palette.bgPrimary);
      grad.addColorStop(1, palette.bgSecondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const box = template.photoBox;
      if (shouldDrawPhoto) {
        drawNewsPhoto(box);
      }

      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      return done({ x: 64, y: 42, maxWidth: 180, maxHeight: 68, align: 'left', surfaceIsDark: isDarkColor(palette.bgPrimary) });
    }
  }
}

function getTemplatePhotoFrameOptions(
  template: CardTemplate,
  palette: TemplatePalette,
  qs: QuoteSettings,
  photoDeleted: boolean,
): PhotoFrameOptions {
  switch (template.styleType) {
    case 'quote-dark-glass-rating':
      return {
        shape: 'circle',
        borderWidth: 8,
        borderColor: '#ffffff',
        backdropColor: palette.bgSecondary,
        backdropSecondary: palette.bgPrimary,
        photoDeleted,
      };
    case 'quote-violet-lime-card':
      return {
        shape: 'circle',
        borderWidth: 10,
        borderColor: '#ffffff',
        backdropColor: palette.bgPrimary,
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'quote-wave-testimonial':
      return {
        shape: 'circle',
        borderWidth: 14,
        borderColor: palette.accent,
        backdropColor: '#f5f3ff',
        backdropSecondary: '#e9d5ff',
        photoDeleted,
      };
    case 'quote-neon-duotone':
      return {
        shape: 'rounded',
        radius: 46,
        borderWidth: qs.photoStyle === 'rim-glow' ? 7 : 0,
        borderColor: qs.photoRimColor,
        photoDeleted,
      };
    case 'quote-book-crimson-mark':
      return { shape: 'rounded', radius: 36, photoDeleted };
    case 'quote-press-halftone':
      return { shape: 'rounded', radius: 30, photoDeleted };
    case 'quote-qa-split':
      return { shape: 'soft-blend', fadeColor: palette.bgSecondary, photoDeleted };
    case 'quote-executive-box':
    case 'quote-chamfer-political':
      return { shape: 'rounded', radius: 36, photoDeleted };
    case 'quote-corporate-overlap':
      return { shape: 'rounded', radius: 26, photoDeleted };
    case 'quote-minimal-magazine':
      return {
        shape: 'rounded',
        radius: [235, 235, 28, 28],
        borderWidth: 6,
        borderColor: palette.accent,
        backdropColor: '#f1f5f9',
        backdropSecondary: '#e2e8f0',
        photoDeleted,
      };
    case 'quote-sunset-polaroid':
      return {
        shape: 'rounded',
        radius: 26,
        backdropColor: '#ffedd5',
        backdropSecondary: '#fed7aa',
        photoDeleted,
      };
    case 'quote-auroral-glass':
      return {
        shape: 'circle',
        borderWidth: 8,
        borderColor: palette.borderColor,
        backdropColor: '#1e1b4b',
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'quote-duotone-ribbon':
      return {
        shape: 'rounded',
        radius: 28,
        backdropColor: '#312e81',
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'quote-eid-islamic-gold':
      return {
        shape: 'circle',
        borderWidth: 8,
        borderColor: palette.borderColor,
        backdropColor: palette.bgPrimary,
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'quote-ramadan-lantern-night':
      return {
        shape: 'circle',
        borderWidth: 8,
        borderColor: palette.accent,
        backdropColor: palette.bgSecondary,
        backdropSecondary: palette.bgPrimary,
        photoDeleted,
      };
    case 'quote-collage-polaroid':
      return {
        shape: 'rounded',
        radius: 22,
        backdropColor: '#e0e7ff',
        backdropSecondary: '#c7d2fe',
        photoDeleted,
      };
    case 'quote-geometric-prism':
      return {
        shape: 'rounded',
        radius: 24,
        backdropColor: '#1e1b4b',
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'quote-minimal-signature':
      return {
        shape: 'rounded',
        radius: 28,
        borderWidth: 3,
        borderColor: palette.borderColor,
        backdropColor: '#e4e4e7',
        backdropSecondary: '#f4f4f5',
        photoDeleted,
      };
    case 'tech-ai-neon-mesh':
      return {
        shape: 'rounded',
        radius: 30,
        backdropColor: '#090d16',
        backdropSecondary: '#1e1b4b',
        photoDeleted,
      };
    case 'quote-islamic-arch-dome':
      return {
        shape: 'arch',
        borderWidth: 8,
        borderColor: palette.borderColor,
        backdropColor: '#022c22',
        backdropSecondary: '#065f46',
        photoDeleted,
      };
    case 'quote-cinema-film-frame':
      return {
        shape: 'rounded',
        radius: 18,
        borderWidth: 5,
        borderColor: palette.borderColor,
        backdropColor: '#27272a',
        backdropSecondary: '#09090b',
        photoDeleted,
      };
    case 'quote-emerald-leaf-botanical':
      return {
        shape: 'circle',
        borderWidth: 10,
        borderColor: palette.accent,
        backdropColor: '#ecfccb',
        backdropSecondary: '#bbf7d0',
        photoDeleted,
      };
    case 'quote-midnight-gold-luxury':
      return {
        shape: 'chamfer',
        chamfers: [68, 68, 68, 68],
        borderWidth: 6,
        borderColor: palette.borderColor,
        backdropColor: '#18181b',
        backdropSecondary: '#09090b',
        photoDeleted,
      };
    case 'quote-gradient-duotone-split':
      return {
        shape: 'rounded',
        radius: 40,
        borderWidth: 8,
        borderColor: palette.accent,
        backdropColor: '#1e1b4b',
        backdropSecondary: '#312e81',
        photoDeleted,
      };
    case 'quote-royal-gold':
      return {
        shape: 'soft-blend',
        fadeColor: palette.bgPrimary,
        clipBounds: { x: 44, y: 44, width: template.canvasWidth - 88, height: template.canvasHeight - 88 },
        photoDeleted,
      };
    case 'sports-matchday-bold':
      return {
        shape: 'soft-blend',
        fadeColor: palette.bgPrimary,
        clipBounds: { x: 0, y: 0, width: template.canvasWidth, height: template.canvasHeight - 94 },
        photoDeleted,
      };
    case 'tiktok-chalkboard-quote':
    case 'tiktok-crimson-fabric-bold':
    case 'tiktok-split-meme-duo':
      return {
        shape: 'soft-blend',
        stickerOutlineWidth: 11,
        stickerOutlineColor: '#ffffff',
        photoDeleted,
      };
    case 'tiktok-soft-fade-sidebar':
      return {
        shape: 'soft-blend',
        featherLeft: true,
        fadeColor: palette.bgPrimary,
        photoDeleted,
      };
    case 'tiktok-torn-paper-sad':
    case 'tiktok-cream-arch-quote':
    case 'tiktok-circle-aura-collage':
      return {
        shape: 'soft-blend',
        photoDeleted,
      };
    case 'tiktok-neon-dark-lyric':
      return {
        shape: 'rounded',
        radius: 34,
        borderWidth: 6,
        borderColor: palette.borderColor,
        backdropColor: palette.bgPrimary,
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'tiktok-gradient-glass-reel':
      return {
        shape: 'circle',
        borderWidth: 8,
        borderColor: palette.borderColor,
        backdropColor: palette.bgPrimary,
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    case 'tiktok-poetry-minimal-glow':
      return {
        shape: 'arch',
        borderWidth: 6,
        borderColor: palette.borderColor,
        backdropColor: palette.bgPrimary,
        backdropSecondary: palette.bgSecondary,
        photoDeleted,
      };
    default:
      return {
        shape: 'soft-blend',
        fadeColor: palette.bgSecondary,
        photoDeleted,
      };
  }
}

function drawDecorShape(
  ctx: CanvasRenderingContext2D,
  shape: DecorShapeItem,
  W: number,
  H: number,
  isSelected: boolean,
): RectBox {
  const w = (Math.max(3, Math.min(95, shape.widthPercent)) / 100) * W;
  const h = shape.type === 'line'
    ? Math.max(4, (shape.heightPercent / 100) * H)
    : shape.type === 'circle' || shape.type === 'star' || shape.type === 'ring' || shape.type === 'diamond'
    ? w
    : (Math.max(3, Math.min(95, shape.heightPercent)) / 100) * H;

  const cx = Math.max(0.03, Math.min(0.97, shape.x)) * W;
  const cy = Math.max(0.03, Math.min(0.97, shape.y)) * H;

  ctx.save();
  ctx.globalAlpha *= Math.max(0.05, Math.min(1, shape.opacity / 100));
  ctx.translate(cx, cy);
  if (shape.rotation) {
    ctx.rotate((shape.rotation * Math.PI) / 180);
  }

  ctx.fillStyle = shape.fillColor;
  ctx.strokeStyle = shape.strokeColor;
  ctx.lineWidth = Math.max(0, shape.strokeWidth);

  if (shape.type === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
    if (shape.strokeWidth > 0) ctx.stroke();
  } else if (shape.type === 'ring') {
    ctx.lineWidth = Math.max(6, shape.strokeWidth || 12);
    ctx.strokeStyle = shape.fillColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(8, w / 2 - ctx.lineWidth / 2), 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape.type === 'rect') {
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, Math.round(Math.min(w, h) * 0.14));
    ctx.fill();
    if (shape.strokeWidth > 0) ctx.stroke();
  } else if (shape.type === 'pill') {
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, Math.round(Math.min(w, h) / 2));
    ctx.fill();
    if (shape.strokeWidth > 0) ctx.stroke();
  } else if (shape.type === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
    ctx.fill();
    if (shape.strokeWidth > 0) ctx.stroke();
  } else if (shape.type === 'line') {
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, Math.round(h / 2));
    ctx.fill();
  } else if (shape.type === 'star') {
    const spikes = 5;
    const outerR = w / 2;
    const innerR = outerR * 0.44;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (Math.PI / spikes) * i - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (shape.strokeWidth > 0) ctx.stroke();
  }

  if (isSelected) {
    ctx.strokeStyle = '#4F46E5';
    ctx.lineWidth = Math.max(3, Math.round(W * 0.003));
    ctx.setLineDash([Math.round(W * 0.01), Math.round(W * 0.007)]);
    ctx.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
  }

  ctx.restore();

  return {
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
  };
}

function drawSocialPlatformGlyph(
  ctx: CanvasRenderingContext2D,
  platform: SocialPlatform,
  cx: number,
  cy: number,
  size: number,
  glyphColor: string,
  useDualTikTok: boolean,
): void {
  const s = size * 0.56;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = glyphColor;
  ctx.strokeStyle = glyphColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (platform === 'facebook') {
    ctx.font = `900 ${Math.round(size * 0.72)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('f', 0, size * 0.05);
  } else if (platform === 'tiktok') {
    ctx.font = `900 ${Math.round(size * 0.64)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (useDualTikTok) {
      ctx.fillStyle = '#25f4ee';
      ctx.fillText('♪', -size * 0.035, 0);
      ctx.fillStyle = '#fe2c55';
      ctx.fillText('♪', size * 0.035, size * 0.03);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('♪', 0, size * 0.015);
    } else {
      ctx.fillText('♪', 0, size * 0.02);
    }
  } else if (platform === 'youtube') {
    const rw = s * 1.18;
    const rh = s * 0.82;
    drawRoundedRect(ctx, -rw / 2, -rh / 2, rw, rh, rh * 0.28);
    ctx.fill();
    ctx.fillStyle = useDualTikTok ? '#dc2626' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.2);
    ctx.lineTo(s * 0.24, 0);
    ctx.lineTo(-s * 0.14, s * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (platform === 'instagram') {
    ctx.lineWidth = Math.max(2, size * 0.08);
    drawRoundedRect(ctx, -s * 0.5, -s * 0.5, s, s, s * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.28, -s * 0.28, Math.max(1.8, size * 0.045), 0, Math.PI * 2);
    ctx.fill();
  } else if (platform === 'whatsapp') {
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.beginPath();
    ctx.arc(0, -size * 0.02, s * 0.46, Math.PI * 0.72, Math.PI * 2.52);
    ctx.lineTo(-s * 0.44, s * 0.44);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.24, Math.PI * 0.2, Math.PI * 1.25);
    ctx.stroke();
  } else {
    // X (Twitter)
    ctx.lineWidth = Math.max(2.2, size * 0.095);
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.38);
    ctx.lineTo(s * 0.36, s * 0.38);
    ctx.moveTo(s * 0.36, -s * 0.38);
    ctx.lineTo(-s * 0.36, s * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSocialIconItem(
  ctx: CanvasRenderingContext2D,
  item: SocialIconItem,
  W: number,
  H: number,
  fontFamily: string,
  isSelected: boolean,
): RectBox {
  const size = (Math.max(4, Math.min(24, item.sizePercent)) / 100) * Math.min(W, H);
  const cx = Math.max(0.03, Math.min(0.97, item.x)) * W;
  const cy = Math.max(0.03, Math.min(0.97, item.y)) * H;
  const labelText = item.label.trim();
  const fontSize = Math.max(14, Math.round(size * 0.56));
  const gap = labelText ? Math.max(10, Math.round(size * 0.26)) : 0;

  ctx.save();
  ctx.globalAlpha *= Math.max(0.05, Math.min(1, item.opacity / 100));
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  const labelW = labelText ? Math.min(W * 0.7, ctx.measureText(labelText).width) : 0;

  const pillPadX = item.badgeStyle === 'mono' ? Math.max(12, Math.round(size * 0.28)) : 0;
  const pillPadY = item.badgeStyle === 'mono' ? Math.max(8, Math.round(size * 0.18)) : 0;
  const totalW = size + gap + labelW + pillPadX * 2;
  const totalH = size + pillPadY * 2;
  const boxX = cx - totalW / 2;
  const boxY = cy - totalH / 2;
  const iconCx = boxX + pillPadX + size / 2;
  const iconCy = cy;

  if (item.badgeStyle === 'mono') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = Math.max(8, Math.round(size * 0.2));
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = item.bgColor || '#0f172a';
    drawRoundedRect(ctx, boxX, boxY, totalW, totalH, Math.round(totalH / 2));
    ctx.fill();
    ctx.restore();

    drawSocialPlatformGlyph(
      ctx,
      item.platform,
      iconCx,
      iconCy,
      size * 0.92,
      item.iconColor || '#ffffff',
      false,
    );
  } else if (item.badgeStyle === 'outline') {
    ctx.save();
    ctx.strokeStyle = item.bgColor || '#1877f2';
    ctx.lineWidth = Math.max(2.5, Math.round(size * 0.08));
    if (item.platform === 'facebook' || item.platform === 'whatsapp') {
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, size / 2 - ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      drawRoundedRect(
        ctx,
        iconCx - size / 2 + ctx.lineWidth / 2,
        iconCy - size / 2 + ctx.lineWidth / 2,
        size - ctx.lineWidth,
        size - ctx.lineWidth,
        Math.round(size * 0.26),
      );
      ctx.stroke();
    }
    ctx.restore();

    drawSocialPlatformGlyph(
      ctx,
      item.platform,
      iconCx,
      iconCy,
      size * 0.88,
      item.iconColor || item.bgColor || '#ffffff',
      false,
    );
  } else {
    // 'brand' style badge
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.24)';
    ctx.shadowBlur = Math.max(6, Math.round(size * 0.16));
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = item.bgColor || '#1877f2';
    if (item.platform === 'facebook' || item.platform === 'whatsapp') {
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRoundedRect(ctx, iconCx - size / 2, iconCy - size / 2, size, size, Math.round(size * 0.26));
      ctx.fill();
    }
    ctx.restore();

    drawSocialPlatformGlyph(
      ctx,
      item.platform,
      iconCx,
      iconCy,
      size,
      '#ffffff',
      item.platform === 'tiktok' || item.platform === 'youtube',
    );
  }

  if (labelText) {
    ctx.save();
    ctx.fillStyle = item.iconColor || '#ffffff';
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (item.badgeStyle !== 'mono') {
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
    }
    ctx.fillText(labelText, boxX + pillPadX + size + gap, cy + 1, W * 0.7);
    ctx.restore();
  }

  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = '#4F46E5';
    ctx.lineWidth = Math.max(3, Math.round(W * 0.003));
    ctx.setLineDash([Math.round(W * 0.01), Math.round(W * 0.007)]);
    drawRoundedRect(ctx, boxX - 8, boxY - 8, totalW + 16, totalH + 16, 12);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  return {
    x: boxX,
    y: boxY,
    width: Math.max(36, totalW),
    height: Math.max(36, totalH),
  };
}

export function resolveLayerOrder(
  layerOrder: LayerId[] | undefined,
  customTexts: CustomTextItem[],
  extraImages: ExtraImageItem[],
  decorShapes: DecorShapeItem[] = [],
  socialIcons: SocialIconItem[] = [],
): LayerId[] {
  const validIds = new Set<LayerId>([
    ...BASE_LAYER_ORDER,
    ...customTexts.map((t) => `text:${t.id}`),
    ...extraImages.map((img) => `image:${img.id}`),
    ...decorShapes.map((s) => `shape:${s.id}`),
    ...socialIcons.map((s) => `social:${s.id}`),
  ]);

  const resolved = (layerOrder && layerOrder.length > 0 ? layerOrder : BASE_LAYER_ORDER).filter((id) =>
    validIds.has(id),
  );

  for (const id of validIds) {
    if (!resolved.includes(id)) resolved.push(id);
  }
  return resolved;
}

export interface RenderCardOptions {
  ctx: CanvasRenderingContext2D;
  template: CardTemplate;
  palette: TemplatePalette;
  websiteUrl: string;
  dateText: string;
  kickerText: string;
  footerCtaText: string;
  photoImg: HTMLImageElement | null;
  logoImg: HTMLImageElement | null;
  backgroundImg?: HTMLImageElement | null;
  backgroundColorOverride?: string;
  backgroundGradient?: BackgroundGradient;
  headline: string;
  highlights: TextHighlight[];
  lineMode: LineMode;
  fontSizePercent: number;
  lineGapPercent: number;
  font: FontPreset;
  allFonts?: FontPreset[];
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
  photoZoom: number;
  photoPanX: number;
  photoPanY: number;
  photoRotation?: number;
  photoCrop?: PhotoCrop | null;
  photoBrightness?: number;
  photoContrast?: number;
  photoSaturation?: number;
  photoBorderWidth?: number;
  photoBorderColor?: string;
  photoCornerRadius?: number;
  photoDeleted: boolean;
  quoteSettings: QuoteSettings;
  subheading: SubheadingSettings;
  logoSettings: LogoSettings;
  watermark?: WatermarkSettings;
  customTexts: CustomTextItem[];
  activeCustomTextId: string | null;
  extraImages: ExtraImageItem[];
  extraImageEls: Record<string, HTMLImageElement>;
  activeExtraImageId: string | null;
  decorShapes?: DecorShapeItem[];
  activeDecorShapeId?: string | null;
  socialIcons?: SocialIconItem[];
  activeSocialIconId?: string | null;
  layerOrder: LayerId[];
  layerVisibility: Record<string, boolean>;
  layerOpacity: Record<string, number>;
  isExport?: boolean;
  snapState?: SnapState;
  outlineLayerId?: LayerId | null;
  selectedLayerId?: LayerId | null;
}

function drawCoverBackgroundImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!nw || !nh) return;
  const scale = Math.max(w / nw, h / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function drawWatermarkOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  watermark: WatermarkSettings | undefined,
  fontFamily: string,
): void {
  if (!watermark || !watermark.enabled) return;
  const text = (watermark.text || '').trim();
  if (!text) return;

  const alpha = Math.max(0.05, Math.min(0.85, (watermark.opacity ?? 24) / 100));
  const size = Math.max(14, Math.min(96, Math.round((watermark.fontSize || 26) * (W / 1080))));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = watermark.color || '#ffffff';
  ctx.font = `700 ${size}px ${fontFamily}`;

  if (watermark.position === 'tiled') {
    const stepX = Math.max(220, size * 8);
    const stepY = Math.max(160, size * 5.5);
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = -H; y <= H; y += stepY) {
      for (let x = -W; x <= W; x += stepX) {
        ctx.fillText(text, x, y);
      }
    }
    ctx.restore();
    return;
  }

  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 4;
  if (watermark.position === 'center') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H / 2, W * 0.85);
  } else if (watermark.position === 'top-right') {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(text, W - 36, 30, W * 0.6);
  } else if (watermark.position === 'bottom-left') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, 36, H - 28, W * 0.6);
  } else {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, W - 36, H - 28, W * 0.6);
  }
  ctx.restore();
}

export function renderCardToContext(opts: RenderCardOptions): RenderResult {
  const {
    ctx,
    template,
    palette,
    websiteUrl,
    dateText,
    kickerText,
    footerCtaText,
    photoImg,
    logoImg,
    backgroundImg = null,
    backgroundColorOverride = '',
    backgroundGradient,
    headline,
    highlights,
    lineMode,
    fontSizePercent,
    lineGapPercent,
    font,
    allFonts = BUILTIN_FONTS,
    textOffsetX,
    textOffsetY,
    authorOffsetX = 0,
    authorOffsetY = 0,
    dateOffsetX = 0,
    dateOffsetY = 0,
    footerOffsetX = 0,
    footerOffsetY = 0,
    textShadow,
    textColor,
    highlightColor,
    headlineAlign,
    headlineBold,
    headlineItalic,
    headlineStrokeWidth = 0,
    headlineStrokeColor = '#000000',
    photoZoom,
    photoPanX,
    photoPanY,
    photoRotation = 0,
    photoCrop = null,
    photoBrightness = 100,
    photoContrast = 100,
    photoSaturation = 100,
    photoBorderWidth = 0,
    photoBorderColor = '#ffffff',
    photoCornerRadius = 0,
    photoDeleted,
    quoteSettings,
    subheading,
    logoSettings,
    watermark,
    customTexts,
    activeCustomTextId,
    extraImages,
    extraImageEls,
    activeExtraImageId,
    decorShapes = [],
    activeDecorShapeId = null,
    socialIcons = [],
    activeSocialIconId = null,
    layerOrder,
    layerVisibility,
    layerOpacity,
    isExport = false,
    snapState,
    outlineLayerId,
    selectedLayerId = null,
  } = opts;

  currentRenderIsExport = isExport;

  const effectivePalette: TemplatePalette = backgroundColorOverride?.trim()
    ? {
        ...palette,
        bgPrimary: backgroundColorOverride.trim(),
        bgSecondary: backgroundColorOverride.trim(),
      }
    : palette;

  const photoAdj: PhotoAdjustments = {
    brightness: photoBrightness,
    contrast: photoContrast,
    saturation: photoSaturation,
    borderWidth: photoBorderWidth,
    borderColor: photoBorderColor,
    cornerRadius: photoCornerRadius,
  };

  const W = template.canvasWidth;
  const H = template.canvasHeight;
  ctx.clearRect(0, 0, W, H);

  const isVisible = (id: string) => layerVisibility[id] !== false;
  const getOpacity = (id: string) => Math.max(0, Math.min(100, layerOpacity[id] ?? 100)) / 100;

  const order = resolveLayerOrder(layerOrder, customTexts, extraImages, decorShapes, socialIcons);
  const customTextMap = new Map(customTexts.map((t) => [t.id, t]));
  const extraImageMap = new Map(extraImages.map((img) => [img.id, img]));
  const decorShapeMap = new Map(decorShapes.map((s) => [s.id, s]));
  const socialIconMap = new Map(socialIcons.map((s) => [s.id, s]));

  const hasCustomLogo = !!(logoSettings.dataUrl && logoImg && logoImg.naturalWidth > 0);
  const frameIndex = order.indexOf('frame');
  const photoIndex = order.indexOf('photo');
  const mergePhotoWithFrame =
    isVisible('frame') &&
    isVisible('photo') &&
    getOpacity('frame') === 1 &&
    getOpacity('photo') === 1 &&
    photoIndex === frameIndex + 1;

  const hb = template.headlineBox;
  const trimmedHeadline = headline.trim();
  const centerX = hb.centerX + textOffsetX * W;
  const centerY = hb.centerY + textOffsetY * H;
  const alignLeft = headlineAlign === 'left';
  const alignRight = headlineAlign === 'right';
  const leftEdge = hb.centerX - hb.maxWidth / 2 + textOffsetX * W;
  const rightEdge = hb.centerX + hb.maxWidth / 2 + textOffsetX * W;
  const anchorX = alignLeft ? leftEdge : alignRight ? rightEdge : centerX;

  let textHitBox: RectBox = {
    x: hb.centerX - hb.maxWidth * 0.4,
    y: hb.centerY - hb.maxHeight * 0.35,
    width: hb.maxWidth * 0.8,
    height: hb.maxHeight * 0.7,
  };
  let subheadingAnchorY = centerY + hb.maxHeight * 0.25;
  let wrappedTokens: WordToken[][] = [];
  let finalFontSize = hb.baseFontSize;
  let finalLineHeight = hb.baseFontSize * 1.3;
  let spaceWidth = 8;

  const fontWeight = headlineBold === true ? 900 : headlineBold === false ? 400 : (font.weight ?? 700);
  const fontItalic = (headlineItalic !== undefined ? headlineItalic : font.italic) ? 'italic ' : '';
  const setHeadlineFont = (size: number) => {
    ctx.font = `${fontItalic}${fontWeight} ${size.toFixed(1)}px ${font.family}`;
  };

  if (trimmedHeadline.length > 0 && isVisible('headline')) {
    const mask = buildHighlightMask(headline, highlights);
    const gapFactor = Math.max(0.5, lineGapPercent / 100);
    const lineScale = 1.3;
    let baseSize = lineMode === 'one' ? hb.singleLineFontSize : hb.baseFontSize;
    let lines: WordToken[][] = [];
    const quoteTpl = isQuoteTemplate(template.styleType);

    if (lineMode === 'one') {
      const tokens = tokenizeLine(headline.replace(/\r?\n/g, ' '), 0, mask);
      setHeadlineFont(baseSize);
      const totalWidth = measureWordLine(ctx, tokens, ctx.measureText(' ').width);
      if (totalWidth > hb.maxWidth && totalWidth > 0) {
        baseSize = Math.max(16, baseSize * (hb.maxWidth / totalWidth) * 0.98);
      }
      lines = [tokens];
    } else if (lineMode === 'two') {
      const tokens = tokenizeLine(headline.replace(/\r?\n/g, ' '), 0, mask);
      for (let attempt = 0; attempt < 36; attempt++) {
        setHeadlineFont(baseSize);
        const sp = ctx.measureText(' ').width;
        const split = splitIntoTwoBalancedLines(ctx, tokens, sp);
        const widest = Math.max(...split.map((l) => measureWordLine(ctx, l, sp)), 0);
        const totalH = split.length * baseSize * lineScale * gapFactor;
        if (widest <= hb.maxWidth && totalH <= hb.maxHeight) {
          lines = split;
          break;
        }
        const scaleX = widest > hb.maxWidth ? hb.maxWidth / widest : 1;
        const scaleY = totalH > hb.maxHeight ? hb.maxHeight / totalH : 1;
        baseSize = Math.max(16, baseSize * Math.min(scaleX, scaleY, 0.95));
        lines = split;
        if (baseSize <= 16) break;
      }
    } else {
      const rawLines = headline.split(/\r?\n/);
      const minSize = quoteTpl ? 14 : Math.max(18, hb.baseFontSize * 0.44);
      const step = Math.max(1.5, hb.baseFontSize * 0.03);

      for (let candidate = hb.baseFontSize; candidate >= minSize; candidate -= step) {
        baseSize = candidate;
        setHeadlineFont(baseSize);
        const sp = ctx.measureText(' ').width;
        const collected: WordToken[][] = [];
        let cursor = 0;
        let maxWordW = 0;

        for (const rawLine of rawLines) {
          const lineTokens = tokenizeLine(rawLine, cursor, mask);
          for (const tk of lineTokens) {
            maxWordW = Math.max(maxWordW, ctx.measureText(tk.raw).width);
          }
          collected.push(...wrapWordTokens(ctx, lineTokens, hb.maxWidth, sp));
          cursor += rawLine.length + 1;
        }

        const totalH = collected.length * baseSize * lineScale * gapFactor;
        const maxLines = quoteTpl ? 12 : rawLines.length > 1 ? Math.max(4, rawLines.length + 1) : 4;
        lines = collected;
        if (maxWordW <= hb.maxWidth && totalH <= hb.maxHeight && collected.length <= maxLines) {
          break;
        }
      }
    }

    finalFontSize = Math.max(12, (fontSizePercent / 100) * baseSize);
    setHeadlineFont(finalFontSize);
    spaceWidth = ctx.measureText(' ').width;
    finalLineHeight = finalFontSize * lineScale * gapFactor;

    if (lineMode === 'auto') {
      const rewrap = (size: number) => {
        setHeadlineFont(size);
        const sp = ctx.measureText(' ').width;
        const rawLines = headline.split(/\r?\n/);
        const rewrapped: WordToken[][] = [];
        let cursor = 0;
        for (const rl of rawLines) {
          const tks = tokenizeLine(rl, cursor, mask);
          rewrapped.push(...wrapWordTokens(ctx, tks, hb.maxWidth, sp));
          cursor += rl.length + 1;
        }
        return { rewrapped, spW: sp };
      };

      let { rewrapped, spW } = rewrap(finalFontSize);
      while (finalFontSize > 14 && rewrapped.length * (finalFontSize * lineScale * gapFactor) > hb.maxHeight) {
        finalFontSize = Math.max(14, finalFontSize - 1.5);
        ({ rewrapped, spW } = rewrap(finalFontSize));
        if (finalFontSize <= 14) break;
      }

      if (rewrapped.length > 0) {
        lines = rewrapped;
        spaceWidth = spW;
        finalLineHeight = finalFontSize * lineScale * gapFactor;
      }
    }

    wrappedTokens = lines;
    const blockH = wrappedTokens.length * finalLineHeight;
    let widestLine = 0;
    for (const line of wrappedTokens) {
      widestLine = Math.max(widestLine, measureWordLine(ctx, line, spaceWidth));
    }

    const padX = Math.max(24, finalFontSize * 0.35);
    const padY = Math.max(18, finalFontSize * 0.25);
    textHitBox = {
      x: alignLeft ? leftEdge - padX : alignRight ? rightEdge - widestLine - padX : centerX - widestLine / 2 - padX,
      y: centerY - blockH / 2 - padY,
      width: Math.max(120, widestLine + padX * 2),
      height: Math.max(60, blockH + padY * 2),
    };
    subheadingAnchorY = centerY + blockH / 2;
  }

  let logoSlot: LogoSlot = {
    x: W * 0.085,
    y: H * 0.055,
    maxWidth: 110,
    maxHeight: 90,
    align: 'left',
    surfaceIsDark: false,
  };
  let photoHitBox: RectBox = template.photoBox;
  let logoHitBox: RectBox | null = null;
  let subheadingHitBox: RectBox | null = null;
  let authorHitBoxes: RectBox[] = [];
  let dateHitBoxes: RectBox[] = [];
  let footerHitBoxes: RectBox[] = [];
  const customTextHitBoxes: Array<{ id: string; box: RectBox }> = [];
  const extraImageHitBoxes: Array<{ id: string; box: RectBox }> = [];
  const decorShapeHitBoxes: Array<{ id: string; box: RectBox }> = [];
  const socialIconHitBoxes: Array<{ id: string; box: RectBox }> = [];
  let photoDrawnInFrame = false;

  for (const layerId of order) {
    if (!isVisible(layerId)) continue;
    const opacity = getOpacity(layerId);
    if (opacity <= 0) continue;

    if (layerId === 'frame') {
      ctx.save();
      ctx.globalAlpha = opacity;
      photoDrawnInFrame = mergePhotoWithFrame;

      const origFillRect = ctx.fillRect.bind(ctx);
      let bgInjected = false;
      const isCustomGradientFrame = template.styleType.startsWith('tiktok-');
      if (backgroundImg && backgroundImg.naturalWidth > 0) {
        ctx.fillRect = ((rx: number, ry: number, rw: number, rh: number) => {
          origFillRect(rx, ry, rw, rh);
          if (!bgInjected && rx === 0 && ry === 0 && rw >= W * 0.95 && rh >= H * 0.45) {
            bgInjected = true;
            drawCoverBackgroundImage(ctx, backgroundImg, rx, ry, rw, rh);
            ctx.fillRect = origFillRect;
          }
        }) as typeof ctx.fillRect;
      } else if (backgroundGradient?.enabled && !backgroundColorOverride?.trim() && !isCustomGradientFrame) {
        ctx.fillRect = ((rx: number, ry: number, rw: number, rh: number) => {
          if (!bgInjected && rx === 0 && ry === 0 && rw >= W * 0.95 && rh >= H * 0.45) {
            bgInjected = true;
            ctx.save();
            ctx.fillStyle = createBackgroundGradientFill(ctx, rx, ry, rw, rh, backgroundGradient);
            origFillRect(rx, ry, rw, rh);
            ctx.restore();
            ctx.fillRect = origFillRect;
            return;
          }
          origFillRect(rx, ry, rw, rh);
        }) as typeof ctx.fillRect;
      }

      let frameRes: {
        logoSlot: LogoSlot;
        photoHitBox: RectBox;
        authorHitBoxes: RectBox[];
        dateHitBoxes: RectBox[];
        footerHitBoxes: RectBox[];
      };
      try {
        frameRes = drawTemplateFrame(
          ctx,
          template,
          effectivePalette,
          quoteSettings,
          font,
          photoImg,
          photoZoom,
          photoPanX,
          photoPanY,
          photoDeleted,
          photoRotation,
          photoCrop,
          mergePhotoWithFrame,
          websiteUrl,
          dateText,
          kickerText,
          footerCtaText,
          !isVisible('date-badge'),
          !isVisible('footer'),
          photoAdj,
          backgroundGradient,
          {
            hideAuthor: !isVisible('author') || getOpacity('author') <= 0,
            authorOffsetX,
            authorOffsetY,
            dateOffsetX,
            dateOffsetY,
            footerOffsetX,
            footerOffsetY,
            authorOpacity: getOpacity('author'),
            dateOpacity: isVisible('date-badge') ? getOpacity('date-badge') : 0,
            footerOpacity: isVisible('footer') ? getOpacity('footer') : 0,
          },
        );
      } finally {
        ctx.fillRect = origFillRect;
      }
      logoSlot = frameRes.logoSlot;
      authorHitBoxes = frameRes.authorHitBoxes;
      dateHitBoxes = frameRes.dateHitBoxes;
      footerHitBoxes = frameRes.footerHitBoxes;
      if (photoDrawnInFrame) {
        photoHitBox = frameRes.photoHitBox;
      }
      ctx.restore();
    } else if (layerId === 'photo') {
      if (!photoDrawnInFrame && !photoDeleted) {
        ctx.save();
        ctx.globalAlpha = opacity;
        if (isQuoteTemplate(template.styleType)) {
          const framePhotoOpts = getTemplatePhotoFrameOptions(template, effectivePalette, quoteSettings, photoDeleted);
          photoHitBox = drawQuotePhotoBox(
            ctx,
            photoImg,
            template.photoBox,
            W,
            H,
            photoZoom,
            photoPanX,
            photoPanY,
            quoteSettings.photoStyle,
            quoteSettings.photoRimColor,
            photoRotation,
            photoCrop,
            framePhotoOpts,
            photoAdj,
          );
        } else {
          const newsOpts =
            template.styleType === 'news-economy-slate'
              ? {
                  shape: 'rounded' as const,
                  radius: 12,
                  backdropPrimary: '#fef3c7',
                  borderWidth: 2,
                  borderColor: effectivePalette.accent,
                }
              : template.styleType === 'news-retro-newspaper-front'
              ? {
                  shape: 'rect' as const,
                  backdropPrimary: '#dfd5be',
                  borderWidth: 4,
                  borderColor: effectivePalette.borderColor,
                }
              : template.styleType === 'sports-cricket-stadium-card'
              ? {
                  shape: 'chamfer' as const,
                  chamfers: [48, 0, 48, 0] as [number, number, number, number],
                  backdropPrimary: '#064e3b',
                  borderWidth: 6,
                  borderColor: effectivePalette.accent,
                }
              : template.styleType === 'news-field-reporter-live'
              ? {
                  shape: 'rounded' as const,
                  radius: 18,
                  backdropPrimary: '#111827',
                  borderWidth: 4,
                  borderColor: effectivePalette.borderColor,
                }
              : template.styleType === 'news-investigative-dossier'
              ? {
                  shape: 'rect' as const,
                  backdropPrimary: '#27272a',
                  borderWidth: 6,
                  borderColor: '#ffffff',
                }
              : template.styleType === 'news-tv-lower-third-anchor'
              ? {
                  shape: 'chamfer' as const,
                  chamfers: [0, 36, 0, 36] as [number, number, number, number],
                  backdropPrimary: '#0a1931',
                  borderWidth: 5,
                  borderColor: effectivePalette.borderColor,
                }
              : template.styleType === 'news-special-correspondent'
              ? {
                  shape: 'rounded' as const,
                  radius: 24,
                  backdropPrimary: '#134e4a',
                  borderWidth: 6,
                  borderColor: '#ffffff',
                }
              : template.styleType === 'news-urgent-alert-crimson'
              ? {
                  shape: 'chamfer' as const,
                  chamfers: [28, 0, 28, 0] as [number, number, number, number],
                  backdropPrimary: '#450a0a',
                  borderWidth: 5,
                  borderColor: effectivePalette.accent,
                }
              : template.styleType === 'news-national-desk-report'
              ? {
                  shape: 'rounded' as const,
                  radius: 14,
                  backdropPrimary: '#ecfdf5',
                  borderWidth: 4,
                  borderColor: effectivePalette.bgSecondary,
                }
              : undefined;
          photoHitBox = drawNewsPhotoBox(
            ctx,
            photoImg,
            template.photoBox,
            W,
            H,
            photoZoom,
            photoPanX,
            photoPanY,
            quoteSettings.photoStyle,
            quoteSettings.photoRimColor,
            effectivePalette.bgSecondary,
            photoDeleted,
            photoRotation,
            photoCrop,
            newsOpts,
            photoAdj,
          );
        }
        ctx.restore();
      }
    } else if (layerId === 'headline') {
      if (!isExport && snapState?.isDragging && (snapState.snappedX || snapState.snappedY)) {
        ctx.save();
        ctx.strokeStyle = '#faab3f';
        ctx.lineWidth = Math.max(2, Math.round(W * 0.002));
        ctx.setLineDash([Math.round(W * 0.008), Math.round(W * 0.006)]);
        if (snapState.snappedX) {
          ctx.beginPath();
          ctx.moveTo(hb.centerX, Math.max(0, hb.centerY - hb.maxHeight * 0.65));
          ctx.lineTo(hb.centerX, Math.min(H, hb.centerY + hb.maxHeight * 0.65));
          ctx.stroke();
        }
        if (snapState.snappedY) {
          ctx.beginPath();
          ctx.moveTo(Math.max(0, hb.centerX - hb.maxWidth * 0.52), hb.centerY);
          ctx.lineTo(Math.min(W, hb.centerX + hb.maxWidth * 0.52), hb.centerY);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (trimmedHeadline.length > 0 && wrappedTokens.length > 0) {
        ctx.save();
        ctx.globalAlpha = opacity;
        setHeadlineFont(finalFontSize);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        if (textShadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = Math.max(4, finalFontSize * 0.14);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = Math.max(2, finalFontSize * 0.05);
        }

        const hasOutline = (headlineStrokeWidth ?? 0) > 0;
        if (hasOutline) {
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.lineWidth = Math.max(1, headlineStrokeWidth * (W / 540));
          ctx.strokeStyle = headlineStrokeColor || '#000000';
        }

        const lineCount = wrappedTokens.length;
        const firstLineY = centerY - ((lineCount - 1) * finalLineHeight) / 2;

        for (let lineIdx = 0; lineIdx < lineCount; lineIdx++) {
          const tokens = wrappedTokens[lineIdx];
          const lineW = measureWordLine(ctx, tokens, spaceWidth);
          let cursorX = alignLeft ? leftEdge : alignRight ? rightEdge - lineW : centerX - lineW / 2;
          const lineY = firstLineY + lineIdx * finalLineHeight;

          interface BrushRun {
            key: string;
            x: number;
            width: number;
            bgColor: string;
            style: 'brush' | 'ribbon' | 'text';
          }
          const runs: BrushRun[] = [];
          let activeRun: BrushRun | null = null;
          let scanX = cursorX;
          for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
            const token = tokens[tIdx];
            for (const seg of token.segments) {
              const segW = ctx.measureText(seg.text).width;
              if (seg.bgColor && seg.style !== 'text') {
                const key = `${seg.bgColor}|${seg.style ?? 'brush'}`;
                if (activeRun && activeRun.key === key) {
                  activeRun.width = scanX + segW - activeRun.x;
                } else {
                  if (activeRun) runs.push(activeRun);
                  activeRun = { key, x: scanX, width: segW, bgColor: seg.bgColor, style: seg.style ?? 'brush' };
                }
              } else {
                if (activeRun) {
                  runs.push(activeRun);
                  activeRun = null;
                }
              }
              scanX += segW;
            }
            if (tIdx < tokens.length - 1) {
              const spaceHi = token.trailingSpaceHighlight;
              if (activeRun && spaceHi && spaceHi.bgColor && spaceHi.style !== 'text') {
                const spKey = `${spaceHi.bgColor}|${spaceHi.style ?? 'brush'}`;
                if (activeRun.key === spKey) {
                  activeRun.width += spaceWidth;
                } else {
                  runs.push(activeRun);
                  activeRun = null;
                }
              } else if (activeRun) {
                runs.push(activeRun);
                activeRun = null;
              }
              scanX += spaceWidth;
            }
          }
          if (activeRun) runs.push(activeRun);

          for (const run of runs) {
            drawBrushStrokeHighlight(ctx, run.x, lineY, run.width, finalFontSize, run.bgColor, run.style);
          }

          for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
            const token = tokens[tIdx];
            for (const seg of token.segments) {
              if (hasOutline) {
                ctx.strokeText(seg.text, cursorX, lineY);
              }
              ctx.fillStyle = seg.textColor ? seg.textColor : seg.highlighted ? highlightColor : textColor;
              ctx.fillText(seg.text, cursorX, lineY);
              cursorX += ctx.measureText(seg.text).width;
            }
            if (tIdx < tokens.length - 1) {
              cursorX += spaceWidth;
            }
          }
        }
        ctx.restore();
      }
    } else if (layerId === 'subheading') {
      const subText = subheading.text.trim();
      if (subText.length > 0) {
        const subScale = Math.max(0.6, Math.min(1.8, (subheading.fontSizePercent || 100) / 100));
        const subSize = Math.max(14, Math.round(hb.baseFontSize * 0.44 * subScale));
        const subLineH = subSize * 1.32;
        const maxSubW = hb.maxWidth * 0.94;

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.font = `500 ${subSize}px ${font.family}`;

        const subLines: string[] = [];
        for (const para of subText.split(/\r?\n/)) {
          const words = para.trim().split(/\s+/).filter(Boolean);
          if (words.length === 0) {
            subLines.push('');
            continue;
          }
          let cur = words[0];
          for (let i = 1; i < words.length; i++) {
            const next = `${cur} ${words[i]}`;
            if (ctx.measureText(next).width <= maxSubW) cur = next;
            else {
              subLines.push(cur);
              cur = words[i];
            }
          }
          subLines.push(cur);
        }

        const totalSubH = subLines.length * subLineH;
        const subCenterY =
          (trimmedHeadline.length > 0 && isVisible('headline') ? subheadingAnchorY + subSize * 0.72 : centerY) +
          subheading.offsetY * H;
        const subAnchorX = anchorX + subheading.offsetX * W;

        if (textShadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
          ctx.shadowBlur = Math.max(3, subSize * 0.14);
          ctx.shadowOffsetY = Math.max(1, subSize * 0.05);
        }

        ctx.fillStyle = subheading.color?.trim() ? subheading.color : textColor;
        ctx.textAlign = headlineAlign;
        ctx.textBaseline = 'middle';

        let widestSub = 0;
        const startY = subCenterY - ((subLines.length - 1) * subLineH) / 2;
        for (let i = 0; i < subLines.length; i++) {
          widestSub = Math.max(widestSub, ctx.measureText(subLines[i]).width);
          ctx.fillText(subLines[i], subAnchorX, startY + i * subLineH);
        }
        ctx.restore();

        const padX = Math.max(20, subSize * 0.45);
        const padY = Math.max(14, subSize * 0.35);
        subheadingHitBox = {
          x: (alignLeft ? subAnchorX : alignRight ? subAnchorX - widestSub : subAnchorX - widestSub / 2) - padX,
          y: subCenterY - totalSubH / 2 - padY,
          width: Math.max(90, widestSub + padX * 2),
          height: Math.max(40, totalSubH + padY * 2),
        };
      }
    } else if (layerId === 'logo') {
      ctx.save();
      ctx.globalAlpha = opacity;
      if (hasCustomLogo && logoImg) {
        logoHitBox = drawCustomLogo(ctx, W, H, logoSlot, logoImg, logoSettings);
      } else if (!logoSettings.hideDefaultBrand) {
        logoHitBox = drawDefaultBrandBadge(
          ctx,
          W,
          H,
          logoSlot,
          logoSettings,
          effectivePalette.accent,
          photoImg,
          photoDeleted,
        );
      }
      ctx.restore();
    } else if (layerId.startsWith('text:')) {
      const id = layerId.slice(5);
      const item = customTextMap.get(id);
      if (item && item.text.trim()) {
        const scaleFactor = W / 1080;
        const size = Math.max(12, Math.round((item.fontSize || 34) * scaleFactor));
        const lines = item.text.trim().split(/\r?\n/);
        const lineH = size * 1.28;
        const itemFont = (item.fontId ? allFonts.find((f) => f.id === item.fontId) : null) ?? font;
        const itemAlign = item.align ?? 'center';
        const itemWeight = item.bold === true ? 800 : item.bold === false ? 400 : (itemFont.weight ?? 700);
        const itemItalic = (item.italic !== undefined ? item.italic : itemFont.italic) ? 'italic ' : '';

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.font = `${itemItalic}${itemWeight} ${size}px ${itemFont.family}`;

        let widest = 0;
        for (const l of lines) widest = Math.max(widest, ctx.measureText(l).width);

        const cx = Math.max(0.03, Math.min(0.97, item.x)) * W;
        const cy = Math.max(0.03, Math.min(0.97, item.y)) * H;
        const padX = item.bgColor ? Math.max(12, Math.round(size * 0.45)) : Math.max(10, Math.round(size * 0.25));
        const padY = item.bgColor ? Math.max(7, Math.round(size * 0.24)) : Math.max(8, Math.round(size * 0.2));
        const boxW = Math.max(36, widest + padX * 2);
        const boxH = Math.max(24, lines.length * lineH + padY * 2);
        const boxX = cx - boxW / 2;
        const boxY = cy - boxH / 2;

        if (item.bgColor) {
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
          ctx.shadowBlur = Math.max(6, Math.round(size * 0.22));
          ctx.fillStyle = item.bgColor;
          drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.max(8, Math.round(size * 0.3)));
          ctx.fill();
          ctx.restore();
        }
        if (item.shadow === true || (item.shadow !== false && !item.bgColor)) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
          ctx.shadowBlur = Math.max(5, Math.round(size * 0.2));
          ctx.shadowOffsetY = Math.max(2, Math.round(size * 0.06));
        }

        ctx.fillStyle = item.color || '#0f172a';
        ctx.textAlign = itemAlign;
        ctx.textBaseline = 'middle';

        const hasItemStroke = (item.strokeWidth ?? 0) > 0;
        if (hasItemStroke) {
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.lineWidth = Math.max(1, (item.strokeWidth ?? 0) * (W / 540));
          ctx.strokeStyle = item.strokeColor || '#000000';
        }

        const textDrawX =
          itemAlign === 'left' ? boxX + padX : itemAlign === 'right' ? boxX + boxW - padX : cx;
        const firstY = cy - ((lines.length - 1) * lineH) / 2;
        for (let i = 0; i < lines.length; i++) {
          if (hasItemStroke) ctx.strokeText(lines[i], textDrawX, firstY + i * lineH);
          ctx.fillText(lines[i], textDrawX, firstY + i * lineH);
        }

        if (!isExport && activeCustomTextId === item.id) {
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#faab3f';
          ctx.lineWidth = Math.max(2, Math.round(W * 0.003));
          ctx.setLineDash([Math.round(W * 0.01), Math.round(W * 0.007)]);
          drawRoundedRect(
            ctx,
            boxX - 4 * scaleFactor,
            boxY - 4 * scaleFactor,
            boxW + 8 * scaleFactor,
            boxH + 8 * scaleFactor,
            Math.max(8, Math.round(size * 0.3)),
          );
          ctx.stroke();
        }
        ctx.restore();
        customTextHitBoxes.push({ id: item.id, box: { x: boxX, y: boxY, width: boxW, height: boxH } });
      }
    } else if (layerId.startsWith('image:')) {
      const id = layerId.slice(6);
      const item = extraImageMap.get(id);
      const el = extraImageEls[id];
      if (item && el && el.naturalWidth > 0) {
        const w = (Math.max(8, Math.min(100, item.widthPercent)) / 100) * W;
        const h = w * (el.naturalHeight / el.naturalWidth);
        const cx = Math.max(0.02, Math.min(0.98, item.x)) * W;
        const cy = Math.max(0.02, Math.min(0.98, item.y)) * H;
        const x = cx - w / 2;
        const y = cy - h / 2;

        ctx.save();
        ctx.globalAlpha = opacity * Math.max(0, Math.min(1, item.opacity / 100));
        if (item.borderRadius > 0) {
          drawRoundedRect(ctx, x, y, w, h, item.borderRadius);
          ctx.clip();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(el, x, y, w, h);
        ctx.restore();

        if ((item.borderWidth ?? 0) > 0) {
          ctx.save();
          ctx.globalAlpha = opacity * Math.max(0, Math.min(1, item.opacity / 100));
          drawRoundedRect(ctx, x, y, w, h, Math.max(0, item.borderRadius));
          ctx.lineWidth = Math.max(1, (item.borderWidth ?? 0) * (W / 540));
          ctx.strokeStyle = item.borderColor || '#ffffff';
          ctx.stroke();
          ctx.restore();
        }

        if (!isExport && activeExtraImageId === item.id) {
          ctx.save();
          ctx.strokeStyle = '#4F46E5';
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 6]);
          ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
          ctx.restore();
        }
        extraImageHitBoxes.push({ id: item.id, box: { x, y, width: w, height: h } });
      }
    } else if (layerId.startsWith('shape:')) {
      const id = layerId.slice(6);
      const shape = decorShapeMap.get(id);
      if (shape) {
        ctx.save();
        ctx.globalAlpha = opacity;
        const box = drawDecorShape(ctx, shape, W, H, !isExport && activeDecorShapeId === shape.id);
        ctx.restore();
        decorShapeHitBoxes.push({ id: shape.id, box });
      }
    } else if (layerId.startsWith('social:')) {
      const id = layerId.slice(7);
      const item = socialIconMap.get(id);
      if (item) {
        ctx.save();
        ctx.globalAlpha = opacity;
        const box = drawSocialIconItem(ctx, item, W, H, font.family, !isExport && activeSocialIconId === item.id);
        ctx.restore();
        socialIconHitBoxes.push({ id: item.id, box });
      }
    }
  }

  drawWatermarkOverlay(ctx, W, H, watermark, font.family);

  if (!isExport && selectedLayerId === 'photo' && !photoDeleted && isVisible('photo')) {
    const hx1 = Math.max(18, Math.min(W - 44, photoHitBox.x));
    const hy1 = Math.max(18, Math.min(H - 44, photoHitBox.y));
    const hx2 = Math.max(44, Math.min(W - 18, photoHitBox.x + photoHitBox.width));
    const hy2 = Math.max(44, Math.min(H - 18, photoHitBox.y + photoHitBox.height));
    const boxW = Math.max(26, hx2 - hx1);
    const boxH = Math.max(26, hy2 - hy1);

    ctx.save();
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.72)';
    ctx.lineWidth = Math.max(2.5, Math.round(W * 0.0026));
    ctx.setLineDash([Math.round(W * 0.01), Math.round(W * 0.007)]);
    drawRoundedRect(ctx, hx1, hy1, boxW, boxH, Math.round(W * 0.01));
    ctx.stroke();

    ctx.setLineDash([]);
    const handleR = Math.max(11, Math.round(W * 0.013));
    const corners: Array<[number, number]> = [
      [hx1, hy1],
      [hx2, hy1],
      [hx2, hy2],
      [hx1, hy2],
    ];
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
      ctx.shadowBlur = Math.round(W * 0.008);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = Math.max(3.5, Math.round(W * 0.0036));
      ctx.beginPath();
      ctx.arc(cx, cy, handleR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const mergeBoxes = (boxes: RectBox[]): RectBox | null => {
    if (!boxes || boxes.length === 0) return null;
    let minX = boxes[0].x;
    let minY = boxes[0].y;
    let maxX = boxes[0].x + boxes[0].width;
    let maxY = boxes[0].y + boxes[0].height;
    for (let i = 1; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.width > maxX) maxX = b.x + b.width;
      if (b.y + b.height > maxY) maxY = b.y + b.height;
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(20, maxX - minX),
      height: Math.max(20, maxY - minY),
    };
  };

  if (!isExport && snapState?.isDragging && (snapState.snappedX || snapState.snappedY) && selectedLayerId && selectedLayerId !== 'headline') {
    const snapBox =
      selectedLayerId === 'subheading'
        ? subheadingHitBox
        : selectedLayerId === 'author'
        ? mergeBoxes(authorHitBoxes)
        : selectedLayerId === 'date-badge'
        ? mergeBoxes(dateHitBoxes)
        : selectedLayerId === 'footer'
        ? mergeBoxes(footerHitBoxes)
        : null;
    if (snapBox) {
      const gx = snapBox.x + snapBox.width / 2;
      const gy = snapBox.y + snapBox.height / 2;
      ctx.save();
      ctx.strokeStyle = '#faab3f';
      ctx.lineWidth = Math.max(2, Math.round(W * 0.002));
      ctx.setLineDash([Math.round(W * 0.008), Math.round(W * 0.006)]);
      if (snapState.snappedX) {
        ctx.beginPath();
        ctx.moveTo(gx, Math.max(0, gy - 140));
        ctx.lineTo(gx, Math.min(H, gy + 140));
        ctx.stroke();
      }
      if (snapState.snappedY) {
        ctx.beginPath();
        ctx.moveTo(Math.max(0, gx - 240), gy);
        ctx.lineTo(Math.min(W, gx + 240), gy);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (!isExport && outlineLayerId) {
    let targetBox: RectBox | null = null;
    if (outlineLayerId === 'headline' && trimmedHeadline.length > 0) targetBox = textHitBox;
    else if (outlineLayerId === 'photo') targetBox = photoHitBox;
    else if (outlineLayerId === 'logo') targetBox = logoHitBox;
    else if (outlineLayerId === 'subheading') targetBox = subheadingHitBox;
    else if (outlineLayerId === 'author') targetBox = mergeBoxes(authorHitBoxes);
    else if (outlineLayerId === 'frame') targetBox = { x: 8, y: 8, width: W - 16, height: H - 16 };
    else if (outlineLayerId === 'footer') {
      targetBox =
        mergeBoxes(footerHitBoxes) ?? {
          x: Math.round(W * 0.06),
          y: Math.round(H * 0.88),
          width: Math.round(W * 0.88),
          height: Math.round(H * 0.1),
        };
    } else if (outlineLayerId === 'date-badge') {
      targetBox =
        mergeBoxes(dateHitBoxes) ?? {
          x: Math.round(W * 0.04),
          y: Math.round(H * 0.03),
          width: Math.round(W * 0.44),
          height: Math.round(H * 0.08),
        };
    } else if (outlineLayerId.startsWith('text:')) {
      targetBox = customTextHitBoxes.find((b) => b.id === outlineLayerId.slice(5))?.box ?? null;
    } else if (outlineLayerId.startsWith('image:')) {
      targetBox = extraImageHitBoxes.find((b) => b.id === outlineLayerId.slice(6))?.box ?? null;
    } else if (outlineLayerId.startsWith('shape:')) {
      targetBox = decorShapeHitBoxes.find((b) => b.id === outlineLayerId.slice(6))?.box ?? null;
    } else if (outlineLayerId.startsWith('social:')) {
      targetBox = socialIconHitBoxes.find((b) => b.id === outlineLayerId.slice(7))?.box ?? null;
    }

    if (targetBox) {
      const pad = Math.round(W * 0.008);
      ctx.save();
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = Math.max(4, Math.round(W * 0.005));
      ctx.shadowColor = 'rgba(79, 70, 229, 0.35)';
      ctx.shadowBlur = Math.round(W * 0.014);
      drawRoundedRect(
        ctx,
        Math.max(4, targetBox.x - pad),
        Math.max(4, targetBox.y - pad),
        Math.min(W - 8, targetBox.width + pad * 2),
        Math.min(H - 8, targetBox.height + pad * 2),
        Math.round(W * 0.012),
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  currentRenderIsExport = false;

  return {
    canvasWidth: W,
    canvasHeight: H,
    textHitBox,
    photoHitBox,
    logoHitBox,
    subheadingHitBox,
    authorHitBoxes,
    dateHitBoxes,
    footerHitBoxes,
    customTextHitBoxes,
    extraImageHitBoxes,
    decorShapeHitBoxes,
    socialIconHitBoxes,
  };
}

export function renderTemplateThumbnail(
  canvas: HTMLCanvasElement,
  template: CardTemplate,
  snapshot: CardSnapshot,
  photoImg: HTMLImageElement | null,
  maxEdge = 420,
  backgroundImg: HTMLImageElement | null = null,
): void {
  const scale = maxEdge / Math.max(template.canvasWidth, template.canvasHeight);
  const targetW = Math.max(160, Math.round(template.canvasWidth * scale));
  const targetH = Math.max(160, Math.round(template.canvasHeight * scale));

  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const font = BUILTIN_FONTS.find((f) => f.id === snapshot.fontId) ?? BUILTIN_FONTS[0];
  ctx.save();
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.scale(targetW / template.canvasWidth, targetH / template.canvasHeight);

  renderCardToContext({
    ctx,
    template,
    palette: snapshot.palette,
    websiteUrl: snapshot.websiteUrl,
    dateText: snapshot.dateText,
    kickerText: snapshot.kickerText,
    footerCtaText: snapshot.footerCtaText,
    photoImg,
    logoImg: null,
    backgroundImg,
    backgroundColorOverride: snapshot.backgroundColorOverride,
    backgroundGradient: snapshot.backgroundGradient,
    headline: snapshot.headline,
    highlights: snapshot.highlights,
    lineMode: snapshot.lineMode,
    fontSizePercent: snapshot.fontSizePercent,
    lineGapPercent: snapshot.lineGapPercent,
    font,
    allFonts: BUILTIN_FONTS,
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
    photoRotation: snapshot.photoRotation ?? 0,
    photoCrop: snapshot.photoCrop ?? null,
    photoBrightness: snapshot.photoBrightness ?? 100,
    photoContrast: snapshot.photoContrast ?? 100,
    photoSaturation: snapshot.photoSaturation ?? 100,
    photoBorderWidth: snapshot.photoBorderWidth ?? 0,
    photoBorderColor: snapshot.photoBorderColor ?? '#ffffff',
    photoCornerRadius: snapshot.photoCornerRadius ?? 0,
    photoDeleted: snapshot.photoDeleted,
    quoteSettings: snapshot.quoteSettings,
    subheading: snapshot.subheading,
    logoSettings: snapshot.logoSettings,
    watermark: snapshot.watermark,
    customTexts: snapshot.customTexts,
    activeCustomTextId: null,
    extraImages: [],
    extraImageEls: {},
    activeExtraImageId: null,
    decorShapes: snapshot.decorShapes ?? [],
    activeDecorShapeId: null,
    socialIcons: snapshot.socialIcons ?? [],
    activeSocialIconId: null,
    layerOrder: snapshot.layerOrder,
    layerVisibility: snapshot.layerVisibility,
    layerOpacity: snapshot.layerOpacity,
    isExport: true,
  });

  ctx.restore();
}

export async function waitForImageReady(img: HTMLImageElement | null): Promise<void> {
  if (!img) return;
  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      // Ignore decode error if image already loaded cleanly
    }
  }
}

export async function exportCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), mimeType, quality);
  });

  if (blob) return blob;

  // Fallback via DataURL if toBlob returns null on older Android WebViews
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const res = await fetch(dataUrl);
  return res.blob();
}

export function triggerAndroidSafeDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Extended revoke timeout for Android Chrome / mobile download managers
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 15000);
}
