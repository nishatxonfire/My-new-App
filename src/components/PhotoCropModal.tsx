import { useEffect, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, X } from 'lucide-react';
import type { PhotoCrop } from '../types';

interface PhotoCropModalProps {
  open: boolean;
  photoSrc: string;
  initialCrop: PhotoCrop | null;
  onApply: (crop: PhotoCrop | null) => void;
  onClose: () => void;
}

type AspectPreset = 'free' | '1:1' | '4:5' | '3:4' | '16:9';
type DragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;

const ASPECT_RATIOS: Array<{ id: AspectPreset; label: string; ratio: number | null }> = [
  { id: 'free', label: 'ফ্রি', ratio: null },
  { id: '1:1', label: '১:১', ratio: 1 },
  { id: '4:5', label: '৪:৫', ratio: 4 / 5 },
  { id: '3:4', label: '৩:৪', ratio: 3 / 4 },
  { id: '16:9', label: '১৬:৯', ratio: 16 / 9 },
];

export function PhotoCropModal({
  open,
  photoSrc,
  initialCrop,
  onApply,
  onClose,
}: PhotoCropModalProps) {
  const [crop, setCrop] = useState<PhotoCrop>(
    initialCrop ?? { x: 0.05, y: 0.05, width: 0.9, height: 0.9 },
  );
  const [aspect, setAspect] = useState<AspectPreset>('free');
  const [imgRatio, setImgRatio] = useState(1);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    init: PhotoCrop;
  }>({
    handle: null,
    startX: 0,
    startY: 0,
    init: { x: 0.05, y: 0.05, width: 0.9, height: 0.9 },
  });

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setCrop(initialCrop ?? { x: 0.05, y: 0.05, width: 0.9, height: 0.9 });
      setAspect('free');
    }
    wasOpenRef.current = open;
  }, [open, initialCrop]);

  const applyAspect = (preset: AspectPreset) => {
    setAspect(preset);
    const target = ASPECT_RATIOS.find((r) => r.id === preset)?.ratio;
    if (!target) return;

    // Target ratio in normalized coordinates relative to image natural aspect
    const normTarget = target / Math.max(0.2, imgRatio);
    let w = crop.width;
    let h = w / normTarget;
    if (h > 0.96) {
      h = 0.96;
      w = h * normTarget;
    }
    if (w > 0.96) {
      w = 0.96;
      h = w / normTarget;
    }
    const cx = crop.x + crop.width / 2;
    const cy = crop.y + crop.height / 2;
    const x = Math.max(0, Math.min(1 - w, cx - w / 2));
    const y = Math.max(0, Math.min(1 - h, cy - h / 2));
    setCrop({ x, y, width: w, height: h });
  };

  useEffect(() => {
    if (!open) return;

    const handleMove = (clientX: number, clientY: number) => {
      const state = dragRef.current;
      if (!state.handle || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const dx = (clientX - state.startX) / Math.max(1, rect.width);
      const dy = (clientY - state.startY) / Math.max(1, rect.height);
      const { init } = state;
      const minSize = 0.12;

      if (state.handle === 'move') {
        const nx = Math.max(0, Math.min(1 - init.width, init.x + dx));
        const ny = Math.max(0, Math.min(1 - init.height, init.y + dy));
        setCrop({ x: nx, y: ny, width: init.width, height: init.height });
        return;
      }

      let x = init.x;
      let y = init.y;
      let w = init.width;
      let h = init.height;

      if (state.handle === 'se') {
        w = Math.max(minSize, Math.min(1 - init.x, init.width + dx));
        h = Math.max(minSize, Math.min(1 - init.y, init.height + dy));
      } else if (state.handle === 'sw') {
        const maxLeft = init.x + init.width - minSize;
        x = Math.max(0, Math.min(maxLeft, init.x + dx));
        w = init.x + init.width - x;
        h = Math.max(minSize, Math.min(1 - init.y, init.height + dy));
      } else if (state.handle === 'ne') {
        w = Math.max(minSize, Math.min(1 - init.x, init.width + dx));
        const maxTop = init.y + init.height - minSize;
        y = Math.max(0, Math.min(maxTop, init.y + dy));
        h = init.y + init.height - y;
      } else if (state.handle === 'nw') {
        const maxLeft = init.x + init.width - minSize;
        const maxTop = init.y + init.height - minSize;
        x = Math.max(0, Math.min(maxLeft, init.x + dx));
        y = Math.max(0, Math.min(maxTop, init.y + dy));
        w = init.x + init.width - x;
        h = init.y + init.height - y;
      }

      const target = ASPECT_RATIOS.find((r) => r.id === aspect)?.ratio;
      if (target) {
        const normTarget = target / Math.max(0.2, imgRatio);
        h = w / normTarget;
        if (y + h > 1) {
          h = 1 - y;
          w = h * normTarget;
        }
      }

      setCrop({ x, y, width: w, height: h });
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && dragRef.current.handle) {
        e.preventDefault();
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onUp = () => {
      dragRef.current.handle = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [open, aspect, imgRatio]);

  if (!open) return null;

  const startDrag = (handle: DragHandle, clientX: number, clientY: number) => {
    dragRef.current = {
      handle,
      startX: clientX,
      startY: clientY,
      init: { ...crop },
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl dark:border-[#1F2937] dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3 dark:border-[#1F2937]">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-[#0F172A] dark:text-white">
            <Crop className="h-4 w-4 text-[#4F46E5]" />
            <span>ছবি ক্রপ করুন</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-gray-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F7F8FA] px-4 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
          <div className="flex flex-wrap items-center gap-1.5">
            {ASPECT_RATIOS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyAspect(preset.id)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                  aspect === preset.id
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setAspect('free');
              setCrop({ x: 0, y: 0, width: 1, height: 1 });
            }}
            className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-slate-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>রিসেট</span>
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-hidden bg-slate-900/95 p-4">
          <div
            ref={stageRef}
            className="relative inline-block max-h-[52dvh] max-w-full select-none touch-none overflow-hidden rounded-lg"
          >
            <img
              src={photoSrc}
              alt="ক্রপ করার ছবি"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setImgRatio(img.naturalWidth / img.naturalHeight);
                }
              }}
              className="block max-h-[52dvh] max-w-full object-contain pointer-events-none"
            />

            {/* Darkened mask outside crop area */}
            <div
              className="pointer-events-none absolute inset-0 bg-black/55"
              style={{
                clipPath: `polygon(0% 0%, 0% 100%, ${crop.x * 100}% 100%, ${crop.x * 100}% ${crop.y * 100}%, ${(crop.x + crop.width) * 100}% ${crop.y * 100}%, ${(crop.x + crop.width) * 100}% ${(crop.y + crop.height) * 100}%, ${crop.x * 100}% ${(crop.y + crop.height) * 100}%, ${crop.x * 100}% 100%, 100% 100%, 100% 0%)`,
              }}
            />

            {/* Interactive crop box */}
            <div
              onMouseDown={(e) => {
                e.stopPropagation();
                startDrag('move', e.clientX, e.clientY);
              }}
              onTouchStart={(e) => {
                if (e.touches.length === 1) {
                  e.stopPropagation();
                  startDrag('move', e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.width * 100}%`,
                height: `${crop.height * 100}%`,
              }}
              className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgba(79,70,229,0.8)]"
            >
              {/* Rule-of-thirds guides */}
              <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/35" />
              <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/35" />
              <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/35" />
              <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/35" />

              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                const posClass =
                  corner === 'nw'
                    ? '-top-2.5 -left-2.5 cursor-nwse-resize'
                    : corner === 'ne'
                    ? '-top-2.5 -right-2.5 cursor-nesw-resize'
                    : corner === 'sw'
                    ? '-bottom-2.5 -left-2.5 cursor-nesw-resize'
                    : '-bottom-2.5 -right-2.5 cursor-nwse-resize';
                return (
                  <div
                    key={corner}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      startDrag(corner, e.clientX, e.clientY);
                    }}
                    onTouchStart={(e) => {
                      if (e.touches.length === 1) {
                        e.stopPropagation();
                        startDrag(corner, e.touches[0].clientX, e.touches[0].clientY);
                      }
                    }}
                    className={`absolute h-5 w-5 rounded-full border-2 border-[#4F46E5] bg-white shadow ${posClass}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#E5E7EB] px-4 py-3 dark:border-[#1F2937]">
          <button
            type="button"
            onClick={() => {
              onApply(null);
              onClose();
            }}
            className="h-10 cursor-pointer rounded-xl border border-[#E5E7EB] px-3 text-xs font-semibold text-[#475569] hover:bg-slate-50 dark:border-[#1F2937] dark:text-slate-300 dark:hover:bg-gray-800"
          >
            ক্রপ বাতিল করুন
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-xl border border-[#E5E7EB] px-3.5 text-xs font-semibold text-[#475569] hover:bg-slate-50 dark:border-[#1F2937] dark:text-slate-300 dark:hover:bg-gray-800"
            >
              বন্ধ
            </button>
            <button
              type="button"
              onClick={() => {
                const isFull =
                  crop.x <= 0.005 && crop.y <= 0.005 && crop.width >= 0.99 && crop.height >= 0.99;
                onApply(isFull ? null : crop);
                onClose();
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 text-xs font-semibold text-white hover:bg-[#4338CA]"
            >
              <Check className="h-4 w-4" />
              <span>ক্রপ প্রয়োগ করুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
