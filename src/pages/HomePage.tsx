import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Download,
  Eye,
  FolderOpen,
  Heart,
  Layers,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { TemplatePreviewCanvas } from '../components/TemplatePreviewCanvas';
import {
  CARD_TEMPLATES,
  CATEGORY_LIST,
  DEFAULT_TEMPLATE,
  toBengaliNumber,
} from '../data/templates';
import type { CardTemplate, ViewMode } from '../types';

interface HomePageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  visitorCount?: number;
  downloadCounts?: Record<string, number>;
  totalDownloads?: number;
  defaultPhotoImg: HTMLImageElement | null;
  customTemplates: CardTemplate[];
  favoriteTemplateIds: string[];
  selectedCategory?: string;
  onChangeCategory?: (category: string) => void;
  searchQuery?: string;
  onChangeSearchQuery?: (query: string) => void;
  onUseTemplate: (template: CardTemplate) => void;
  onPreviewTemplate: (template: CardTemplate) => void;
  onToggleFavoriteTemplate: (templateId: string) => void;
  onOpenCustomCreator: () => void;
  onSelectCategoryGoGallery: (category: string) => void;
}

const FEATURE_PILLARS = [
  {
    icon: Sliders,
    title: 'অ্যাডভান্সড ফটো ও টেক্সট এডিটর',
    desc: 'ছবি ক্রপ, রোটেট, জুম, ব্রাইটনেস-কনট্রাস্ট-স্যাচুরেশন, বাংলা/ইংরেজি ফন্ট, শ্যাডো ও আউটলাইন।',
  },
  {
    icon: Layers,
    title: 'লেয়ার, লোগো, শেপ ও ওয়াটারমার্ক',
    desc: 'একাধিক টেক্সট ও ছবি লেয়ার, কাস্টম লোগো, ব্যাকগ্রাউন্ড পরিবর্তন এবং ব্র্যান্ড ওয়াটারমার্ক যুক্ত করুন।',
  },
  {
    icon: Download,
    title: '4K, 2K, HD ও 720p এক্সপোর্ট',
    desc: 'PNG ও JPG ফরম্যাটে আল্ট্রা-হাই রেজোলিউশন ডাউনলোড, অটো-সেভ ও ডাউনলোড হিস্ট্রি ট্র্যাকিং।',
  },
];

export function HomePage({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
  visitorCount = 0,
  downloadCounts = {},
  totalDownloads = 0,
  defaultPhotoImg,
  customTemplates,
  favoriteTemplateIds,
  selectedCategory: controlledCategory,
  onChangeCategory,
  searchQuery: controlledSearch,
  onChangeSearchQuery,
  onUseTemplate,
  onPreviewTemplate,
  onToggleFavoriteTemplate,
  onOpenCustomCreator,
  onSelectCategoryGoGallery,
}: HomePageProps) {
  const [internalCategory, setInternalCategory] = useState('সব');
  const [internalSearch, setInternalSearch] = useState('');
  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = onChangeCategory ?? setInternalCategory;
  const searchQuery = controlledSearch ?? internalSearch;
  const setSearchQuery = onChangeSearchQuery ?? setInternalSearch;

  const allTemplates = useMemo(
    () => [...customTemplates, ...CARD_TEMPLATES],
    [customTemplates],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (selectedCategory !== 'সব' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [allTemplates, selectedCategory, searchQuery]);

  const displayedTemplates = useMemo(() => filtered.slice(0, 12), [filtered]);
  const favoriteSet = useMemo(() => new Set(favoriteTemplateIds), [favoriteTemplateIds]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#0F172A] transition-colors duration-300 dark:bg-[#0B0F19] dark:text-slate-100">
      <SiteHeader
        currentView={currentView}
        onNavigate={onNavigate}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        savedCount={savedCount}
        visitorCount={visitorCount}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Animated Gradient Hero Section */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#312E81] to-[#5B21B6] p-6 text-white shadow-xl sm:p-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl"
          />

          <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>বাংলা ও ইংরেজি ফটোকার্ড, পোস্টার ও নিউজ ডিজাইন স্টুডিও</span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold leading-[1.18] tracking-tight text-white sm:text-4xl lg:text-[42px]">
                পছন্দের টেমপ্লেট বেছে নিয়ে তৈরি করুন{' '}
                <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                  প্রফেশনাল ফটোকার্ড
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100/90 sm:text-[15px]">
                ব্রেকিং নিউজ, নির্বাচনী পোস্টার, দিবস ও উৎসবের শুভেচ্ছা, ইসলামিক, খেলাধুলা ও সোশ্যাল মিডিয়া
                পোস্ট সহ {toBengaliNumber(allTemplates.length)}+ টেমপ্লেট সরাসরি কাস্টমাইজ করে 4K পর্যন্ত
                PNG / JPG ডাউনলোড করুন।
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUseTemplate(DEFAULT_TEMPLATE)}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-[#1E1B4B] shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                >
                  <Wand2 className="h-4 w-4 text-[#4F46E5]" />
                  <span>এখনই ডিজাইন শুরু করুন</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('templates')}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap"
                >
                  <span>সকল টেমপ্লেট ({toBengaliNumber(allTemplates.length)}+)</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenCustomCreator}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-400/25 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>কাস্টম টেমপ্লেট</span>
                </button>
              </div>
            </div>

            {/* Compact Studio Summary Grid */}
            <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[360px] lg:grid-cols-2">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
                <div className="text-2xl font-extrabold tabular-nums text-white">
                  {toBengaliNumber(allTemplates.length)}+
                </div>
                <div className="mt-1 text-xs font-medium text-indigo-100/80">রেডিমেড টেমপ্লেট</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
                <div className="text-2xl font-extrabold tabular-nums text-amber-300">
                  {toBengaliNumber(CATEGORY_LIST.length - 1)}+
                </div>
                <div className="mt-1 text-xs font-medium text-indigo-100/80">বিশেষ ক্যাটাগরি</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
                <div className="text-2xl font-extrabold tabular-nums text-emerald-300">
                  {toBengaliNumber(totalDownloads)}
                </div>
                <div className="mt-1 text-xs font-medium text-indigo-100/80">মোট কার্ড ডাউনলোড (4K)</div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('my-work')}
                className="cursor-pointer rounded-2xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-extrabold tabular-nums text-white">
                    {toBengaliNumber(savedCount)}
                  </span>
                  <FolderOpen className="h-4 w-4 text-indigo-200" />
                </div>
                <div className="mt-1 text-xs font-medium text-indigo-100/80">আমার সংরক্ষিত কাজ</div>
              </button>
            </div>
          </div>
        </motion.section>

        {/* Quick Category Explorer & Inline Search */}
        <section id="featured-templates" className="mt-9">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl dark:text-white">
                জনপ্রিয় ও বাছাইকৃত টেমপ্লেট
              </h2>
              <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-slate-400">
                ক্যাটাগরি বেছে নিন অথবা প্রিভিউ ও এডিটরের জন্য কার্ডে ক্লিক করুন।
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="টেমপ্লেট খুঁজুন..."
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pr-3 pl-9 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#4F46E5] transition-colors hover:border-[#4F46E5] hover:bg-indigo-50/50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-indigo-400"
              >
                <span>সব গ্যালারি দেখুন</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-2 editor-scroll">
            {CATEGORY_LIST.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs'
                    : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-slate-300 hover:text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {displayedTemplates.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-14 text-center dark:border-[#1F2937] dark:bg-[#111827]">
              <p className="text-sm font-semibold text-[#64748B] dark:text-slate-400">
                আপনার খোঁজের সাথে কোনো টেমপ্লেট মেলেনি।
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('সব');
                  setSearchQuery('');
                }}
                className="mt-3 cursor-pointer text-xs font-bold text-[#4F46E5] hover:underline dark:text-indigo-400"
              >
                ফিল্টার রিসেট করুন
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {displayedTemplates.map((tpl, idx) => {
                const isFav = favoriteSet.has(tpl.id);
                return (
                  <motion.article
                    key={tpl.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.25) }}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#4F46E5]/50 hover:shadow-lg dark:border-[#1F2937] dark:bg-[#111827]"
                  >
                    <div className="relative flex aspect-[4/4.35] w-full items-center justify-center overflow-hidden bg-[#F1F5F9] p-3 dark:bg-[#0B0F19]">
                      <button
                        type="button"
                        onClick={() => onPreviewTemplate(tpl)}
                        aria-label={`${tpl.name} বড় প্রিভিউ`}
                        className="h-full w-full cursor-pointer overflow-hidden rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.02]"
                      >
                        <TemplatePreviewCanvas template={tpl} defaultPhotoImg={defaultPhotoImg} maxEdge={360} />
                      </button>

                      {/* Corner Status & Quick Actions */}
                      <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-1.5">
                        {tpl.isPopular && (
                          <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow">
                            জনপ্রিয়
                          </span>
                        )}
                        {tpl.isNew && (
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
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPreviewTemplate(tpl);
                          }}
                          title="বড় প্রিভিউ"
                          aria-label="বড় প্রিভিউ"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-slate-900/65 text-white backdrop-blur-md transition-colors hover:bg-slate-900/90"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                          <span className="truncate font-semibold text-[#4F46E5] dark:text-indigo-400">
                            {tpl.category}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            <Download className="h-3 w-3" />
                            <span>{toBengaliNumber(downloadCounts[tpl.id] ?? 0)} ডাউনলোড</span>
                          </span>
                        </div>
                        <h3 className="mt-1 truncate text-[15px] font-bold text-[#0F172A] dark:text-white">
                          {tpl.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                          {tpl.description}
                        </p>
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
          )}

          {filtered.length > 12 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => onSelectCategoryGoGallery(selectedCategory)}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-6 text-sm font-bold text-white shadow-md transition-all hover:brightness-110"
              >
                <span>
                  আরও {toBengaliNumber(filtered.length - 12)}টি টেমপ্লেট গ্যালারিতে দেখুন
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>

        {/* Studio Capabilities Section */}
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          {FEATURE_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 transition-colors dark:border-[#1F2937] dark:bg-[#111827]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/70 dark:text-indigo-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-[15px] font-bold text-[#0F172A] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>

      <SiteFooter onNavigate={onNavigate} onSelectCategory={onSelectCategoryGoGallery} />
    </div>
  );
}
