import { useMemo, useState } from 'react';
import { ArrowRight, FolderOpen, Search, Sparkles } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { TemplatePreviewCanvas } from '../components/TemplatePreviewCanvas';
import {
  CARD_TEMPLATES,
  DEFAULT_TEMPLATE,
  TEMPLATE_CATEGORIES,
  toBengaliNumber,
} from '../data/templates';
import type { CardTemplate, ViewMode } from '../types';

interface HomePageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  defaultPhotoImg: HTMLImageElement | null;
  onUseTemplate: (template: CardTemplate) => void;
}

export function HomePage({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
  defaultPhotoImg,
  onUseTemplate,
}: HomePageProps) {
  const [selectedCategory, setSelectedCategory] = useState('সব');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CARD_TEMPLATES.filter((t) => {
      if (selectedCategory !== 'সব' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0B0F19] dark:text-slate-100">
      <SiteHeader
        currentView={currentView}
        onNavigate={onNavigate}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        savedCount={savedCount}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 md:flex-row md:items-center dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
              পছন্দের টেমপ্লেট বেছে নিয়ে উক্তি ও ফটোকার্ড তৈরি করুন
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              Nishat Studio-তে যেকোনো টেমপ্লেটে ক্লিক করে আপনার উক্তি, লেখনি, ফন্ট, রঙ ও লোগো বসিয়ে সরাসরি 4K,
              2K, HD বা 720p মানের PNG / JPG ফটোকার্ড ডাউনলোড করুন।
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onUseTemplate(DEFAULT_TEMPLATE)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#4338CA] whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>{DEFAULT_TEMPLATE.name}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-work')}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100 dark:hover:bg-gray-800"
            >
              <FolderOpen className="h-4 w-4 text-[#64748B]" />
              <span>আমার কাজ ({toBengaliNumber(savedCount)})</span>
            </button>
          </div>
        </section>

        <section className="mt-7">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-2xs'
                      : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-slate-300 hover:text-[#0F172A] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="টেমপ্লেট খুঁজুন..."
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pr-3 pl-9 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#4F46E5] dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((tpl) => (
              <article
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#4F46E5]/50 hover:shadow-md dark:border-[#1F2937] dark:bg-[#111827]"
              >
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="relative flex aspect-[4/4.4] w-full cursor-pointer items-center justify-center overflow-hidden bg-[#F1F5F9] p-3 text-left dark:bg-[#0B0F19]"
                >
                  <div className="h-full w-full overflow-hidden rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.02]">
                    <TemplatePreviewCanvas template={tpl} defaultPhotoImg={defaultPhotoImg} maxEdge={380} />
                  </div>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#64748B] dark:text-slate-400">
                      <span>{tpl.category}</span>
                      <span className="tabular-nums">
                        {toBengaliNumber(tpl.canvasWidth)} × {toBengaliNumber(tpl.canvasHeight)}
                      </span>
                    </div>
                    <h2 className="mt-1 text-[15px] font-bold text-[#0F172A] dark:text-white">{tpl.name}</h2>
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
              </article>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                Nishat Studio সম্পর্কে
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                কোনো অ্যাকাউন্ট বা লগইন ছাড়াই বাংলা ও ইংরেজি ফন্ট, হাত দিয়ে ছবি জুম ও পজিশনিং, কাস্টম ছবি ক্রপ ও
                রোটেশন, শেপ ডেকোরেশন এবং 4K/2K/HD/720p PNG ও JPG এক্সপোর্ট সুবিধাসহ পেশাদার ফটোকার্ড তৈরি করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-4 text-xs font-bold text-[#0F172A] transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200"
            >
              <span>বিস্তারিত নির্দেশিকা ও তথ্য</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
