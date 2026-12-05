import { useState } from 'react';
import { ArrowRight, Download, Heart, Maximize2, RotateCcw, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CATEGORY_LIST, toBengaliNumber } from '../data/templates';
import type { CardTemplate } from '../types';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';

interface TemplatePreviewModalProps {
  template: CardTemplate | null;
  defaultPhotoImg: HTMLImageElement | null;
  isFavorite: boolean;
  downloadCount?: number;
  onToggleFavorite: (templateId: string) => void;
  onUseTemplate: (template: CardTemplate) => void;
  onClose: () => void;
}

export function TemplatePreviewModal({
  template,
  defaultPhotoImg,
  isFavorite,
  downloadCount = 0,
  onToggleFavorite,
  onUseTemplate,
  onClose,
}: TemplatePreviewModalProps) {
  const [zoom, setZoom] = useState(100);

  if (!template) return null;

  const catInfo = CATEGORY_LIST.find((c) => c.id === template.category);
  const categoryLabel = catInfo ? `${catInfo.label} · ${catInfo.bnLabel}` : template.category;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="টেমপ্লেট প্রিভিউ"
      className="fixed inset-0 z-[110] flex flex-col bg-slate-950/85 backdrop-blur-md"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <header
        className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-900/90 px-4 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-white sm:text-base">{template.name}</h2>
          <p className="truncate text-xs text-slate-400 tabular-nums">
            {categoryLabel} · {toBengaliNumber(template.canvasWidth)} × {toBengaliNumber(template.canvasHeight)} px
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 rounded-lg border border-white/15 bg-slate-800/80 px-1.5 py-1 sm:flex">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 20))}
              aria-label="জুম আউট"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[46px] text-center text-xs font-bold tabular-nums text-white">
              {toBengaliNumber(zoom)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 20))}
              aria-label="জুম ইন"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            {zoom !== 100 && (
              <button
                type="button"
                onClick={() => setZoom(100)}
                aria-label="রিসেট জুম"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-indigo-300 hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(template.id)}
            aria-label={isFavorite ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
            className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
              isFavorite
                ? 'border-rose-500/40 bg-rose-500/20 text-rose-200'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
            <span className="hidden sm:inline">{isFavorite ? 'সেভড' : 'ফেভারিট'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="প্রিভিউ বন্ধ করুন"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Preview + Details */}
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
          <div
            className="overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-white/20 transition-all duration-200"
            style={{
              width: `${Math.round(440 * (zoom / 100))}px`,
              maxWidth: zoom <= 100 ? '92vw' : 'none',
              aspectRatio: `${template.canvasWidth} / ${template.canvasHeight}`,
            }}
          >
            <TemplatePreviewCanvas
              template={template}
              defaultPhotoImg={defaultPhotoImg}
              maxEdge={760}
              eager
            />
          </div>
        </div>

        {/* Side Details Panel */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-t border-white/10 bg-slate-900/95 p-5 lg:w-88 lg:border-t-0 lg:border-l">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Maximize2 className="h-4 w-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">টেমপ্লেট বিবরণ</h3>
            </div>

            <p className="text-sm leading-relaxed text-slate-300">{template.description}</p>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
              <div>
                <dt className="text-slate-400">ক্যাটাগরি</dt>
                <dd className="mt-0.5 font-semibold text-white">{template.category}</dd>
              </div>
              <div>
                <dt className="text-slate-400">সাইজ (Dimensions)</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-white">
                  {toBengaliNumber(template.canvasWidth)} × {toBengaliNumber(template.canvasHeight)} px
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">ফন্ট</dt>
                <dd className="mt-0.5 font-semibold text-white">{template.defaultFontId}</dd>
              </div>
              <div>
                <dt className="text-slate-400">কিকার / ব্যাজ</dt>
                <dd className="mt-0.5 font-semibold text-white">{template.kickerText || '—'}</dd>
              </div>
              <div className="col-span-2 flex items-center justify-between border-t border-white/10 pt-2.5">
                <dt className="flex items-center gap-1.5 text-slate-300">
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                  <span>মোট ডাউনলোড</span>
                </dt>
                <dd className="font-bold tabular-nums text-emerald-300">
                  {toBengaliNumber(downloadCount)} বার
                </dd>
              </div>
            </dl>

            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(60, z - 20))}
                className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-white"
              >
                <ZoomOut className="h-4 w-4" />
                <span>ছোট</span>
              </button>
              <span className="min-w-[46px] text-center text-xs font-bold tabular-nums text-white">
                {toBengaliNumber(zoom)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(180, z + 20))}
                className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-white"
              >
                <ZoomIn className="h-4 w-4" />
                <span>বড়</span>
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                onUseTemplate(template);
              }}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500"
            >
              <Sparkles className="h-4 w-4" />
              <span>এই টেমপ্লেট ব্যবহার করুন</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10"
            >
              গ্যালারিতে ফিরে যান
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
