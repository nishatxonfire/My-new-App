import { useEffect, useMemo, useRef, useState } from 'react';
import { createSnapshotFromTemplate, DEFAULT_PHOTO_SRC } from '../data/templates';
import type { CardSnapshot, CardTemplate } from '../types';
import { renderTemplateThumbnail } from '../utils/canvasRenderer';

interface TemplatePreviewCanvasProps {
  template: CardTemplate;
  snapshot?: CardSnapshot;
  defaultPhotoImg: HTMLImageElement | null;
  maxEdge?: number;
  className?: string;
}

export function TemplatePreviewCanvas({
  template,
  snapshot,
  defaultPhotoImg,
  maxEdge = 360,
  className = '',
}: TemplatePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [customPhotoImg, setCustomPhotoImg] = useState<HTMLImageElement | null>(null);

  const effectiveSnapshot = useMemo(
    () => snapshot ?? createSnapshotFromTemplate(template),
    [snapshot, template],
  );

  const needsCustomLoad =
    !!effectiveSnapshot.photoSrc &&
    effectiveSnapshot.photoSrc !== DEFAULT_PHOTO_SRC &&
    !effectiveSnapshot.photoDeleted;

  useEffect(() => {
    if (!needsCustomLoad) {
      setCustomPhotoImg((prev) => (prev === null ? prev : null));
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setCustomPhotoImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setCustomPhotoImg(null);
    };
    img.src = effectiveSnapshot.photoSrc;

    return () => {
      cancelled = true;
    };
  }, [needsCustomLoad, effectiveSnapshot.photoSrc]);

  const resolvedPhoto = needsCustomLoad ? customPhotoImg : defaultPhotoImg;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderTemplateThumbnail(canvas, template, effectiveSnapshot, resolvedPhoto, maxEdge);
  }, [template, effectiveSnapshot, resolvedPhoto, maxEdge]);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full object-contain ${className}`}
    />
  );
}
