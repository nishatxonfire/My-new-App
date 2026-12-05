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
  eager?: boolean;
}

export function TemplatePreviewCanvas({
  template,
  snapshot,
  defaultPhotoImg,
  maxEdge = 360,
  className = '',
  eager = false,
}: TemplatePreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [customPhotoImg, setCustomPhotoImg] = useState<HTMLImageElement | null>(null);
  const [customBgImg, setCustomBgImg] = useState<HTMLImageElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(eager);
  const [rendered, setRendered] = useState<boolean>(false);

  const effectiveSnapshot = useMemo(
    () => snapshot ?? createSnapshotFromTemplate(template),
    [snapshot, template],
  );

  useEffect(() => {
    if (eager) {
      setIsVisible(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  const needsCustomLoad =
    isVisible &&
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

  const bgSrc = effectiveSnapshot.backgroundImageSrc || '';
  useEffect(() => {
    if (!isVisible || !bgSrc) {
      setCustomBgImg((prev) => (prev === null ? prev : null));
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setCustomBgImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setCustomBgImg(null);
    };
    img.src = bgSrc;
    return () => {
      cancelled = true;
    };
  }, [isVisible, bgSrc]);

  const resolvedPhoto = needsCustomLoad ? customPhotoImg : defaultPhotoImg;

  useEffect(() => {
    if (!isVisible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const frameId = window.requestAnimationFrame(() => {
      renderTemplateThumbnail(canvas, template, effectiveSnapshot, resolvedPhoto, maxEdge, customBgImg);
      setRendered(true);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isVisible, template, effectiveSnapshot, resolvedPhoto, maxEdge, customBgImg]);

  return (
    <div ref={containerRef} className={`relative h-full w-full ${className}`}>
      {!rendered && (
        <div
          className="absolute inset-0 animate-pulse bg-slate-200/70 dark:bg-slate-800/70"
          aria-hidden="true"
        />
      )}
      <canvas
        ref={canvasRef}
        className={`block h-full w-full object-contain transition-opacity duration-300 ${
          rendered ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
