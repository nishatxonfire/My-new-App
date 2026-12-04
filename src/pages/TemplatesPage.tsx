import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { TemplatePreviewCanvas } from '../components/TemplatePreviewCanvas';
import { CARD_TEMPLATES, TEMPLATE_CATEGORIES, toBengaliNumber } from '../data/templates';
import type { CardTemplate, ViewMode } from '../types';

interface TemplatesPageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  defaultPhotoImg: HTMLImageElement | null;
  onUseTemplate: (template: CardTemplate) => void;
}

export function TemplatesPage({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
  defaultPhotoImg,
  onUseTemplate,
}: TemplatesPageProps) {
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
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
              টেমপ্লেট গ্যালারি
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              মোট {toBengaliNumber(CARD_TEMPLATES.length)}টি প্রফেশনাল বাংলা ফটোকার্ড টেমপ্লেট — যেকোনো একটি ক্লিক করে এডিট শুরু করুন।
            </p>
          </div>

          <div className="relative w-full md:w-72">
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

        <div className="mt-5 flex flex-wrap gap-2">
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

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-14 text-center dark:border-[#1F2937] dark:bg-[#111827]">
            <p className="text-sm font-semibold text-[#64748B] dark:text-slate-400">
              এই ক্যাটাগরি বা নামে কোনো টেমপ্লেট পাওয়া যায়নি।
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('সব');
                setSearchQuery('');
              }}
              className="mt-3 cursor-pointer text-xs font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
            >
              সব টেমপ্লেট দেখুন
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
        )}
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
