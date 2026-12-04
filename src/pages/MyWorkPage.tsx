import { useMemo, useState } from 'react';
import { ArrowUpDown, Copy, FolderOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { TemplatePreviewCanvas } from '../components/TemplatePreviewCanvas';
import { formatRelativeTimeBn, getTemplateById, toBengaliNumber } from '../data/templates';
import type { SavedProject, ViewMode } from '../types';

interface MyWorkPageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  defaultPhotoImg: HTMLImageElement | null;
  projects: SavedProject[];
  activeProjectId: string;
  onOpenProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function MyWorkPage({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
  defaultPhotoImg,
  projects,
  activeProjectId,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}: MyWorkPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [renamingProject, setRenamingProject] = useState<SavedProject | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deletingProject, setDeletingProject] = useState<SavedProject | null>(null);

  const sortedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...projects]
      .filter((p) => {
        if (!q) return true;
        const tpl = getTemplateById(p.templateId);
        return (
          p.name.toLowerCase().includes(q) ||
          tpl.name.toLowerCase().includes(q) ||
          p.snapshot.headline.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (sortOrder === 'newest' ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt));
  }, [projects, searchQuery, sortOrder]);

  const capacityPercent = Math.min(100, Math.round((projects.length / 50) * 100));
  const atLimit = projects.length >= 50;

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
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
              আমার কাজ
            </h1>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              আপনার সংরক্ষিত ফটোকার্ড প্রজেক্টগুলো এখান থেকে সরাসরি এডিট, রিনেম বা ডুপ্লিকেট করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4338CA] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>নতুন কার্ড</span>
          </button>
        </div>

        <div className="mt-6 grid gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs md:grid-cols-12 md:items-center dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="md:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#475569] dark:text-slate-300">সংরক্ষিত প্রজেক্ট</span>
              <span
                className={`tabular-nums ${
                  atLimit ? 'text-rose-600 dark:text-rose-400' : 'text-[#0F172A] dark:text-slate-100'
                }`}
              >
                {toBengaliNumber(projects.length)} / {toBengaliNumber(50)}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  atLimit ? 'bg-rose-500' : capacityPercent >= 80 ? 'bg-amber-500' : 'bg-[#4F46E5]'
                }`}
                style={{ width: `${capacityPercent}%` }}
              />
            </div>
            {atLimit && (
              <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                সর্বোচ্চ ৫০টি প্রজেক্ট পূর্ণ হয়েছে। নতুন কার্ড সংরক্ষণ করতে পুরনো একটি মুছুন।
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row md:col-span-7 md:justify-end">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="নাম বা শিরোনাম দিয়ে খুঁজুন..."
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pr-3 pl-9 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#4F46E5] focus:bg-white dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100 dark:focus:bg-[#111827]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200 dark:hover:bg-gray-800"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" />
              <span>{sortOrder === 'newest' ? 'নতুন আগে' : 'পুরনো আগে'}</span>
            </button>
          </div>
        </div>

        {sortedProjects.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-16 text-center dark:border-[#1F2937] dark:bg-[#111827]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#0F172A] dark:text-white">
              {projects.length === 0 ? 'এখনো কোনো প্রজেক্ট সংরক্ষিত নেই' : 'আপনার খোঁজের সাথে মিল পাওয়া যায়নি'}
            </h2>
            <p className="mt-1 max-w-md text-sm text-[#64748B] dark:text-slate-400">
              টেমপ্লেট গ্যালারি থেকে পছন্দের ডিজাইন বেছে নিয়ে নতুন ফটোকার্ড তৈরি করুন।
            </p>
            <button
              type="button"
              onClick={() => {
                if (searchQuery) setSearchQuery('');
                else onNavigate('templates');
              }}
              className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 text-sm font-semibold text-white hover:bg-[#4338CA]"
            >
              <span>{searchQuery ? 'সব প্রজেক্ট দেখুন' : 'টেমপ্লেট দেখুন'}</span>
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedProjects.map((proj) => {
              const tpl = getTemplateById(proj.templateId);
              const active = proj.id === activeProjectId;
              return (
                <article
                  key={proj.id}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:shadow-md dark:bg-[#111827] ${
                    active
                      ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]/20'
                      : 'border-[#E5E7EB] hover:border-[#CBD5E1] dark:border-[#1F2937] dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="relative flex aspect-[4/4.3] w-full cursor-pointer items-center justify-center overflow-hidden bg-[#F1F5F9] p-3 text-left dark:bg-[#0B0F19]"
                  >
                    <div className="h-full w-full overflow-hidden rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.02]">
                      <TemplatePreviewCanvas
                        template={tpl}
                        snapshot={proj.snapshot}
                        defaultPhotoImg={defaultPhotoImg}
                        maxEdge={380}
                      />
                    </div>
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="truncate text-[15px] font-bold text-[#0F172A] dark:text-white">{proj.name}</h3>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
                        <span className="truncate">{tpl.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{formatRelativeTimeBn(proj.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-1.5 border-t border-[#E5E7EB] pt-3 dark:border-[#1F2937]">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#4F46E5] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#4338CA]"
                      >
                        <span>এডিট করুন</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRenamingProject(proj);
                          setRenameDraft(proj.name);
                        }}
                        title="নাম পরিবর্তন করুন"
                        aria-label="নাম পরিবর্তন করুন"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-300 dark:hover:bg-gray-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={atLimit}
                        onClick={() => onDuplicateProject(proj.id)}
                        title={atLimit ? '৫০টি লিমিট পূর্ণ' : 'ডুপ্লিকেট করুন'}
                        aria-label="ডুপ্লিকেট করুন"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-300 dark:hover:bg-gray-800"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingProject(proj)}
                        title="মুছে ফেলুন"
                        aria-label="মুছে ফেলুন"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter onNavigate={onNavigate} />

      {renamingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setRenamingProject(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renamingProject) return;
              const trimmed = renameDraft.trim();
              if (trimmed) onRenameProject(renamingProject.id, trimmed);
              setRenamingProject(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl dark:border-[#1F2937] dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A] dark:text-white">প্রজেক্টের নাম পরিবর্তন</h2>
              <button
                type="button"
                onClick={() => setRenamingProject(null)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-gray-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              placeholder="নতুন নাম লিখুন..."
              className="mt-4 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm text-[#0F172A] outline-none focus:border-[#4F46E5] focus:bg-white dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingProject(null)}
                className="h-9 cursor-pointer rounded-xl border border-[#E5E7EB] px-3.5 text-xs font-semibold text-[#475569] hover:bg-slate-50 dark:border-[#1F2937] dark:text-slate-300 dark:hover:bg-gray-800"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="h-9 cursor-pointer rounded-xl bg-[#4F46E5] px-4 text-xs font-semibold text-white hover:bg-[#4338CA]"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setDeletingProject(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl dark:border-[#1F2937] dark:bg-[#111827]"
          >
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">প্রজেক্ট মুছে ফেলবেন?</h2>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              “{deletingProject.name}” প্রজেক্টটি স্থায়ীভাবে মুছে যাবে এবং পরে ফিরিয়ে আনা যাবে না।
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingProject(null)}
                className="h-9 cursor-pointer rounded-xl border border-[#E5E7EB] px-3.5 text-xs font-semibold text-[#475569] hover:bg-slate-50 dark:border-[#1F2937] dark:text-slate-300 dark:hover:bg-gray-800"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProject(deletingProject.id);
                  setDeletingProject(null);
                }}
                className="h-9 cursor-pointer rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
