import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Layers, Sparkles, Upload, X } from 'lucide-react';
import { CARD_TEMPLATES, CATEGORY_LIST, createSnapshotFromTemplate, getCategoryLabel, toBengaliNumber } from '../data/templates';
import type { CardTemplate } from '../types';
import { sanitizeTextInput, validateAndReadImageFile } from '../utils/security';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';

interface CustomTemplateModalProps {
  open: boolean;
  defaultPhotoImg: HTMLImageElement | null;
  onSaveTemplate: (template: CardTemplate) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

const DIMENSION_PRESETS = [
  { id: 'square', label: '১:১ স্কয়ার (১২০০×১২০০)', w: 1200, h: 1200 },
  { id: 'portrait', label: '৪:৫ পোর্ট্রেট (১২০০×১৫০০)', w: 1200, h: 1500 },
  { id: 'wide', label: '১৬:৯ ওয়াইড (১৬০০×৯০০)', w: 1600, h: 900 },
];

const BASE_LAYOUT_CANDIDATES = CARD_TEMPLATES.slice(0, 14);

export function CustomTemplateModal({
  open,
  defaultPhotoImg,
  onSaveTemplate,
  onNotify,
  onClose,
}: CustomTemplateModalProps) {
  const [name, setName] = useState('আমার কাস্টম টেমপ্লেট');
  const [category, setCategory] = useState('Social Media Post');
  const [dimId, setDimId] = useState('square');
  const [baseId, setBaseId] = useState(BASE_LAYOUT_CANDIDATES[0]?.id || '');
  const [headline, setHeadline] = useState('আপনার ব্র্যান্ডের আকর্ষণীয় শিরোনাম এখানে লিখুন');
  const [kicker, setKicker] = useState('SPECIAL EDITION');
  const [bgColor, setBgColor] = useState('#1e1b4b');
  const [accentColor, setAccentColor] = useState('#f59e0b');
  const [textColor, setTextColor] = useState('#ffffff');
  const [bgImageSrc, setBgImageSrc] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');

  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const baseTpl = useMemo(
    () => BASE_LAYOUT_CANDIDATES.find((t) => t.id === baseId) ?? BASE_LAYOUT_CANDIDATES[0],
    [baseId],
  );
  const dimPreset = DIMENSION_PRESETS.find((d) => d.id === dimId) ?? DIMENSION_PRESETS[0];

  const draftTemplate = useMemo<CardTemplate>(() => {
    const ratioW = dimPreset.w / Math.max(1, baseTpl.canvasWidth);
    const ratioH = dimPreset.h / Math.max(1, baseTpl.canvasHeight);

    return {
      ...baseTpl,
      id: `custom-tpl-preview`,
      name: sanitizeTextInput(name, 80) || 'কাস্টম টেমপ্লেট',
      description: `${getCategoryLabel(category)} ক্যাটাগরিতে তৈরি নিজস্ব কাস্টম টেমপ্লেট।`,
      category,
      canvasWidth: dimPreset.w,
      canvasHeight: dimPreset.h,
      photoBox: {
        x: Math.round(baseTpl.photoBox.x * ratioW),
        y: Math.round(baseTpl.photoBox.y * ratioH),
        width: Math.round(baseTpl.photoBox.width * ratioW),
        height: Math.round(baseTpl.photoBox.height * ratioH),
      },
      headlineBox: {
        centerX: Math.round(baseTpl.headlineBox.centerX * ratioW),
        centerY: Math.round(baseTpl.headlineBox.centerY * ratioH),
        maxWidth: Math.round(baseTpl.headlineBox.maxWidth * ratioW),
        maxHeight: Math.round(baseTpl.headlineBox.maxHeight * ratioH),
        baseFontSize: Math.round(baseTpl.headlineBox.baseFontSize * Math.min(ratioW, ratioH)),
        singleLineFontSize: Math.round(baseTpl.headlineBox.singleLineFontSize * Math.min(ratioW, ratioH)),
      },
      defaultHeadline: sanitizeTextInput(headline, 260) || baseTpl.defaultHeadline,
      defaultHighlightText: '',
      kickerText: sanitizeTextInput(kicker, 48),
      defaultTextColor: textColor,
      defaultHighlightColor: accentColor,
      palette: {
        ...baseTpl.palette,
        bgPrimary: bgColor,
        bgSecondary: bgColor,
        accent: accentColor,
        borderColor: accentColor,
      },
      defaultBackgroundImageSrc: bgImageSrc,
      defaultLogoSettings: logoDataUrl ? { dataUrl: logoDataUrl, hideDefaultBrand: false } : undefined,
      isCustom: true,
      isNew: true,
      createdAt: Date.now(),
    };
  }, [baseTpl, dimPreset, name, category, headline, kicker, bgColor, accentColor, textColor, bgImageSrc, logoDataUrl]);

  const previewSnapshot = useMemo(
    () =>
      createSnapshotFromTemplate(draftTemplate, {
        backgroundImageSrc: bgImageSrc,
        backgroundColorOverride: bgColor,
      }),
    [draftTemplate, bgImageSrc, bgColor],
  );

  if (!open) return null;

  const handleUploadBg = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await validateAndReadImageFile(file);
    if (!res.ok || !res.dataUrl) {
      onNotify(res.error || 'ছবি লোড করা যায়নি', 'error');
      return;
    }
    setBgImageSrc(res.dataUrl);
    onNotify('কাস্টম ব্যাকগ্রাউন্ড যুক্ত হয়েছে ✓');
  };

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await validateAndReadImageFile(file);
    if (!res.ok || !res.dataUrl) {
      onNotify(res.error || 'লোগো লোড করা যায়নি', 'error');
      return;
    }
    setLogoDataUrl(res.dataUrl);
    onNotify('কাস্টম লোগো যুক্ত হয়েছে ✓');
  };

  const handleSave = () => {
    const finalTpl: CardTemplate = {
      ...draftTemplate,
      id: `custom-tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      popularityScore: 100,
      tags: ['Custom', category, draftTemplate.kickerText].filter(Boolean),
    };
    onSaveTemplate(finalTpl);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="কাস্টম টেমপ্লেট তৈরি করুন"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              নিজের কাস্টম টেমপ্লেট তৈরি করুন
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Form */}
          <div className="space-y-4 p-5 md:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  টেমপ্লেটের নাম
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  ক্যাটাগরি
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {CATEGORY_LIST.filter((c) => c.id !== 'সব').map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  কার্ডের সাইজ
                </label>
                <select
                  value={dimId}
                  onChange={(e) => setDimId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {DIMENSION_PRESETS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  বেস লেআউট স্টাইল
                </label>
                <select
                  value={baseId}
                  onChange={(e) => setBaseId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {BASE_LAYOUT_CANDIDATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                কাস্টম শিরোনাম (Default Text)
              </label>
              <textarea
                rows={2}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  ব্যাজ / কিকার টেক্সট
                </label>
                <input
                  type="text"
                  value={kicker}
                  onChange={(e) => setKicker(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  ব্যাকগ্রাউন্ড রং
                </label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  টেক্সট রং
                </label>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadBg}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bgInputRef.current?.click()}
                  className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{bgImageSrc ? 'ব্যাকগ্রাউন্ড পরিবর্তন করুন' : 'ব্যাকগ্রাউন্ড ছবি আপলোড'}</span>
                </button>
              </div>
              <div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                >
                  <Upload className="h-4 w-4" />
                  <span>{logoDataUrl ? 'লোগো পরিবর্তন করুন' : 'কাস্টম লোগো আপলোড'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="flex flex-col items-center justify-center border-t border-slate-200 bg-slate-50 p-5 md:col-span-5 md:border-t-0 md:border-l dark:border-slate-800 dark:bg-slate-950/60">
            <p className="mb-2 text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              লাইভ প্রিভিউ · {toBengaliNumber(dimPreset.w)}×{toBengaliNumber(dimPreset.h)} px
            </p>
            <div
              className="w-full max-w-[270px] overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-black/10 dark:ring-white/10"
              style={{ aspectRatio: `${dimPreset.w} / ${dimPreset.h}` }}
            >
              <TemplatePreviewCanvas
                template={draftTemplate}
                snapshot={previewSnapshot}
                defaultPhotoImg={defaultPhotoImg}
                maxEdge={420}
                eager
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-500"
          >
            <Sparkles className="h-4 w-4" />
            <span>টেমপ্লেট সেভ করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
