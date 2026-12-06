import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Heart,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { TemplatePreviewCanvas } from '../components/TemplatePreviewCanvas';
import { CARD_TEMPLATES, CATEGORY_LIST, getCategoryLabel, toBengaliNumber } from '../data/templates';
import type { CardTemplate, ViewMode } from '../types';

export type TemplateSortMode = 'default' | 'popular' | 'latest' | 'most-downloaded';

interface TemplatesPageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  onBack?: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  visitorCount?: number;
  totalVisits?: number;
  downloadCounts?: Record<string, number>;
  totalDownloads?: number;
  defaultPhotoImg: HTMLImageElement | null;
  customTemplates: CardTemplate[];
  favoriteTemplateIds: string[];
  selectedCategory?: string;
  onChangeCategory?: (category: string) => void;
  searchQuery?: string;
  onChangeSearchQuery?: (query: string) => void;
  sortBy?: TemplateSortMode;
  onChangeSortBy?: (sort: TemplateSortMode) => void;
  visibleCount?: number;
  onChangeVisibleCount?: (count: number) => void;
  initialCategory?: string;
  onUseTemplate: (template: CardTemplate) => void;
  onToggleFavoriteTemplate: (templateId: string) => void;
  onOpenCustomCreator: () => void;
  onDeleteCustomTemplate: (templateId: string) => void;
}

const PAGE_STEP = 24;

export function TemplatesPage({
  currentView,
  onNavigate,
  onBack,
  isDark,
  onToggleTheme,
  savedCount,
  visitorCount = 0,
  totalVisits = 0,
  downloadCounts = {},
  totalDownloads = 0,
  defaultPhotoImg,
  customTemplates,
  favoriteTemplateIds,
  selectedCategory: controlledCategory,
  onChangeCategory,
  searchQuery: controlledSearch,
  onChangeSearchQuery,
  sortBy: controlledSort,
  onChangeSortBy,
  visibleCount: controlledVisibleCount,
  onChangeVisibleCount,
  initialCategory,
  onUseTemplate,
  onToggleFavoriteTemplate,
  onOpenCustomCreator,
  onDeleteCustomTemplate,
}: TemplatesPageProps) {
  const [internalCategory, setInternalCategory] = useState(initialCategory || 'সব');
  const [internalSearch, setInternalSearch] = useState('');
  const [internalSort, setInternalSort] = useState<TemplateSortMode>('default');
  const [internalVisibleCount, setInternalVisibleCount] = useState(PAGE_STEP);

  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = onChangeCategory ?? setInternalCategory;
  const searchQuery = controlledSearch ?? internalSearch;
  const setSearchQuery = onChangeSearchQuery ?? setInternalSearch;
  const sortBy = controlledSort ?? internalSort;
  const setSortBy = onChangeSortBy ?? setInternalSort;
  const visibleCount = controlledVisibleCount ?? internalVisibleCount;
  const setVisibleCount = onChangeVisibleCount ?? setInternalVisibleCount;

  useEffect(() => {
    if (controlledCategory === undefined && initialCategory) {
      setInternalCategory(initialCategory);
      setInternalVisibleCount(PAGE_STEP);
    }
  }, [initialCategory, controlledCategory]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...CARD_TEMPLATES],
    [customTemplates],
  );

  const favoriteSet = useMemo(() => new Set(favoriteTemplateIds), [favoriteTemplateIds]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allTemplates.filter((t) => {
      if (selectedCategory === '__favorites__') {
        if (!favoriteSet.has(t.id)) return false;
      } else if (selectedCategory === '__custom__') {
        if (!t.isCustom) return false;
      } else if (selectedCategory !== 'সব' && t.category !== selectedCategory) {
        return false;
      }

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        getCategoryLabel(t.category).toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.kickerText || '').toLowerCase().includes(q) ||
        (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'most-downloaded') {
      return [...list].sort((a, b) => (downloadCounts[b.id] ?? 0) - (downloadCounts[a.id] ?? 0));
    }
    if (sortBy === 'popular') {
      return [...list].sort(
        (a, b) =>
          (downloadCounts[b.id] ?? 0) * 10 +
          (b.popularityScore ?? 50) -
          ((downloadCounts[a.id] ?? 0) * 10 + (a.popularityScore ?? 50)),
      );
    }
    if (sortBy === 'latest') {
      return [...list].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }
    return list;
  }, [allTemplates, selectedCategory, searchQuery, sortBy, favoriteSet, downloadCounts]);

  const displayed = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMore = visibleCount < filtered.length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#0F172A] transition-colors duration-300 dark:bg-[#0B0F19] dark:text-slate-100">
      <SiteHeader
        currentView={currentView}
        onNavigate={onNavigate}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        savedCount={savedCount}
        visitorCount={visitorCount}
        totalVisits={totalVisits}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (onBack ? onBack() : onNavigate('home'))}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100 dark:hover:bg-gray-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>ফিরে যান</span>
              </button>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F46E5] dark:text-indigo-400">
                <Layers className="h-3.5 w-3.5" />
                <span>{toBengaliNumber(CATEGORY_LIST.length - 1)}টি ক্যাটাগরি</span>
              </div>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
              টেমপ্লেট গ্যালারি
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              মোট {toBengaliNumber(allTemplates.length)}টি প্রফেশনাল বাংলা ও ইংরেজি ফটোকার্ড টেমপ্লেট —
              পছন্দের কার্ডে ক্লিক করে সরাসরি এডিট শুরু করুন।
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_STEP);
                }}
                placeholder="নাম, দিবস, পোস্টার বা টপিক..."
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pr-8 pl-9 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="সার্চ মুছুন"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TemplateSortMode)}
              aria-label="টেমপ্লেট সাজানোর ধরন"
              className="h-10 cursor-pointer rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
            >
              <option value="default">সাজান: ডিফল্ট</option>
              <option value="most-downloaded">সাজান: সর্বাধিক ডাউনলোড</option>
              <option value="popular">সাজান: জনপ্রিয়</option>
              <option value="latest">সাজান: সর্বশেষ</option>
            </select>

            <button
              type="button"
              onClick={onOpenCustomCreator}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>কাস্টম টেমপ্লেট বানান</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {CATEGORY_LIST.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setVisibleCount(PAGE_STEP);
              }}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-2xs'
                  : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-slate-300 hover:text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('__favorites__');
              setVisibleCount(PAGE_STEP);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === '__favorites__'
                ? 'border-rose-500 bg-rose-500 text-white shadow-2xs'
                : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-rose-300 hover:text-rose-600 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>ফেভারিট ({toBengaliNumber(favoriteTemplateIds.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('__custom__');
              setVisibleCount(PAGE_STEP);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === '__custom__'
                ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-2xs'
                : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-amber-300 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>আমার কাস্টম ({toBengaliNumber(customTemplates.length)})</span>
          </button>
        </div>

        {/* Result Count Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 text-xs text-[#64748B] dark:border-[#1F2937] dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium tabular-nums">
              ফলাফল: {toBengaliNumber(filtered.length)}টি টেমপ্লেট পাওয়া গেছে
              {filtered.length > displayed.length &&
                ` (${toBengaliNumber(displayed.length)}টি প্রদর্শিত)`}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Download className="h-3 w-3" />
              <span>মোট কার্ড ডাউনলোড: {toBengaliNumber(totalDownloads)} বার</span>
            </span>
          </div>
          {(selectedCategory !== 'সব' || searchQuery || sortBy !== 'default') && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('সব');
                setSearchQuery('');
                setSortBy('default');
                setVisibleCount(PAGE_STEP);
              }}
              className="cursor-pointer font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
            >
              সব ফিল্টার রিসেট করুন
            </button>
          )}
        </div>

        {displayed.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-16 text-center dark:border-[#1F2937] dark:bg-[#111827]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300">
              <Search className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#0F172A] dark:text-white">
              কোনো টেমপ্লেট পাওয়া যায়নি
            </h2>
            <p className="mt-1 max-w-md text-sm text-[#64748B] dark:text-slate-400">
              {selectedCategory === '__favorites__'
                ? 'আপনি এখনো কোনো টেমপ্লেট ফেভারিট করেননি। পছন্দের কার্ডে হার্ট আইকনে ক্লিক করে সংরক্ষণ করুন।'
                : selectedCategory === '__custom__'
                  ? 'আপনি এখনো নিজের কাস্টম টেমপ্লেট তৈরি করেননি। উপরে “কাস্টম টেমপ্লেট বানান” বাটনে ক্লিক করুন।'
                  : 'এই ক্যাটাগরি বা সার্চ অনুযায়ী কোনো টেমপ্লেট নেই।'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {selectedCategory === '__custom__' && (
                <button
                  type="button"
                  onClick={onOpenCustomCreator}
                  className="h-10 cursor-pointer rounded-xl bg-[#4F46E5] px-4 text-xs font-bold text-white hover:bg-[#4338CA]"
                >
                  নতুন কাস্টম টেমপ্লেট তৈরি করুন
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('সব');
                  setSearchQuery('');
                }}
                className="h-10 cursor-pointer rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200"
              >
                সব টেমপ্লেট দেখুন
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {displayed.map((tpl) => {
                const isFav = favoriteSet.has(tpl.id);
                return (
                  <motion.article
                    key={tpl.id}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#4F46E5]/50 hover:shadow-lg dark:border-[#1F2937] dark:bg-[#111827]"
                  >
                    <div className="relative flex aspect-[4/4.4] w-full items-center justify-center overflow-hidden bg-[#F1F5F9] p-3 dark:bg-[#0B0F19]">
                      <button
                        type="button"
                        onClick={() => onUseTemplate(tpl)}
                        aria-label={`${tpl.name} এডিট করুন`}
                        className="h-full w-full cursor-pointer overflow-hidden rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.02]"
                      >
                        <TemplatePreviewCanvas
                          template={tpl}
                          defaultPhotoImg={defaultPhotoImg}
                          maxEdge={360}
                        />
                      </button>

                      <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-1.5">
                        {tpl.isCustom && (
                          <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                            কাস্টম
                          </span>
                        )}
                        {tpl.isPopular && !tpl.isCustom && (
                          <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow">
                            জনপ্রিয়
                          </span>
                        )}
                        {tpl.isNew && !tpl.isCustom && (
                          <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                            নতুন
                          </span>
                        )}
                      </div>

                      <div className="absolute top-4 right-4 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteTemplate(tpl.id);
                          }}
                          title={isFav ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
                          aria-label={isFav ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-colors ${
                            isFav
                              ? 'border-rose-500/40 bg-rose-500 text-white'
                              : 'border-white/25 bg-slate-900/65 text-white hover:bg-slate-900/90'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-white' : ''}`} />
                        </button>

                        {tpl.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomTemplate(tpl.id);
                            }}
                            title="কাস্টম টেমপ্লেট মুছুন"
                            aria-label="কাস্টম টেমপ্লেট মুছুন"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-400/30 bg-rose-600/85 text-white backdrop-blur-md transition-colors hover:bg-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                          <span className="truncate font-semibold text-[#4F46E5] dark:text-indigo-400">
                            {getCategoryLabel(tpl.category)}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            <Download className="h-3 w-3" />
                            <span>{toBengaliNumber(downloadCounts[tpl.id] ?? 0)} ডাউনলোড</span>
                          </span>
                        </div>
                        <h2 className="mt-1 truncate text-[15px] font-bold text-[#0F172A] dark:text-white">
                          {tpl.name}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                          {tpl.description}
                        </p>
                        <div className="mt-1.5 text-[10.5px] tabular-nums text-[#94A3B8] dark:text-slate-500">
                          সাইজ: {toBengaliNumber(tpl.canvasWidth)} × {toBengaliNumber(tpl.canvasHeight)} px
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onUseTemplate(tpl)}
                        className="mt-4 inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#EEF2FF] text-xs font-bold text-[#4F46E5] transition-colors group-hover:bg-[#4F46E5] group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-300 dark:group-hover:bg-[#4F46E5] dark:group-hover:text-white"
                      >
                        <span>এই টেমপ্লেট ব্যবহার করুন</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount(visibleCount + PAGE_STEP)}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-6 text-sm font-bold text-[#0F172A] shadow-xs transition-all hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
                >
                  <span>
                    আরও টেমপ্লেট দেখুন (বাকি {toBengaliNumber(filtered.length - displayed.length)}টি)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter
        onNavigate={onNavigate}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setVisibleCount(PAGE_STEP);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
