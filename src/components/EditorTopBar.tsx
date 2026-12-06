import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Download,
  FolderOpen,
  LayoutGrid,
  Loader2,
  Moon,
  Pencil,
  Redo2,
  Save,
  Sun,
  Undo2,
  Users,
} from 'lucide-react';
import { EXPORT_RESOLUTION_PRESETS, toBengaliNumber } from '../data/templates';
import type { ExportFormat, ExportResolution, ViewMode } from '../types';

interface EditorTopBarProps {
  templateName: string;
  projectName: string;
  onRenameProject: (name: string) => void;
  saveStatus: 'saved' | 'saving';
  onManualSave: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  exportFormat: ExportFormat;
  onChangeExportFormat: (format: ExportFormat) => void;
  exportResolution: ExportResolution;
  onChangeExportResolution: (resolution: ExportResolution) => void;
  onDownload: () => void;
  isDownloading: boolean;
  downloadProgress?: number;
  downloadDone: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (view: ViewMode) => void;
  onBack?: () => void;
  backLabel?: string;
  visitorCount?: number;
  totalVisits?: number;
}

export function EditorTopBar({
  templateName,
  projectName,
  onRenameProject,
  saveStatus,
  onManualSave,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  exportFormat,
  onChangeExportFormat,
  exportResolution,
  onChangeExportResolution,
  onDownload,
  isDownloading,
  downloadProgress = 0,
  downloadDone,
  isDark,
  onToggleTheme,
  onNavigate,
  onBack,
  backLabel,
  visitorCount = 0,
  totalVisits = 0,
}: EditorTopBarProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);

  const commitName = () => {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (trimmed) onRenameProject(trimmed);
    else setDraftName(projectName);
  };

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-2.5 transition-colors duration-300 sm:gap-3 md:h-16 md:px-4 dark:border-[#1F2937] dark:bg-[#111827]">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={() => (onBack ? onBack() : onNavigate('templates'))}
          title={backLabel || 'পূর্বের পেজে ফিরুন'}
          aria-label={backLabel || 'পূর্বের পেজে ফিরুন'}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-[12px] font-semibold text-[#0F172A] transition-colors hover:bg-slate-100 sm:px-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100 dark:hover:bg-gray-800"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">ফিরে যান</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          title="Nishat Studio হোম"
          className="hidden h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-gradient-to-br from-[#0F172A] to-[#1E293B] px-2 py-1 shadow-xs ring-1 ring-slate-700/50 sm:flex"
        >
          <img
            src="/assets/brand-logo.png"
            alt="Nishat Studio"
            className="h-7 w-auto object-contain"
          />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {editingName ? (
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitName();
                  if (e.key === 'Escape') {
                    setDraftName(projectName);
                    setEditingName(false);
                  }
                }}
                className="h-7 w-36 rounded border border-[#4F46E5] bg-white px-2 text-xs font-semibold text-[#0F172A] focus:outline-none sm:w-48 dark:bg-[#0B0F19] dark:text-slate-100"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftName(projectName);
                  setEditingName(true);
                }}
                title="প্রজেক্টের নাম বদলাতে ক্লিক করুন"
                className="group inline-flex max-w-[92px] cursor-pointer items-center gap-1 truncate text-left text-[13px] font-bold text-[#0F172A] hover:text-[#4F46E5] sm:max-w-[180px] sm:text-[13.5px] dark:text-slate-100 dark:hover:text-indigo-400"
              >
                <span className="truncate">{projectName}</span>
                <Pencil className="h-3 w-3 shrink-0 text-[#64748B] opacity-60 group-hover:opacity-100" />
              </button>
            )}
          </div>

          <div className="hidden items-center gap-1.5 text-[11px] leading-tight text-[#64748B] sm:flex dark:text-slate-400">
            <span className="max-w-[140px] truncate">{templateName}</span>
            <span aria-hidden="true">·</span>
            <span>{saveStatus === 'saving' ? 'সংরক্ষণ হচ্ছে...' : 'অটো-সেভড'}</span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <div className="flex items-center gap-0.5 md:hidden">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="আনডু"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#0F172A] hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-gray-800"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="রিডু"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#0F172A] hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-gray-800"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onManualSave}
          title="সেভ করুন (Ctrl+S)"
          aria-label="সেভ করুন"
          className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] font-medium text-[#0F172A] transition-colors hover:bg-slate-50 lg:inline-flex dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200 dark:hover:bg-gray-800"
        >
          <Save className="h-3.5 w-3.5 text-[#64748B]" />
          <span className="whitespace-nowrap">সেভ</span>
        </button>

        <div className="hidden items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 lg:inline-flex dark:border-[#1F2937] dark:bg-[#0B0F19]">
          {EXPORT_RESOLUTION_PRESETS.map((res) => (
            <button
              key={res.id}
              type="button"
              onClick={() => onChangeExportResolution(res.id)}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                exportResolution === res.id
                  ? 'bg-white text-[#4F46E5] shadow-2xs dark:bg-[#111827] dark:text-indigo-300'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400'
              }`}
            >
              {res.label}
            </button>
          ))}
        </div>

        <div className="hidden items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 xl:inline-flex dark:border-[#1F2937] dark:bg-[#0B0F19]">
          {(['png', 'jpeg'] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => onChangeExportFormat(fmt)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold uppercase transition-colors ${
                exportFormat === fmt
                  ? 'bg-white text-[#0F172A] shadow-2xs dark:bg-[#111827] dark:text-white'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400'
              }`}
            >
              {fmt === 'png' ? 'PNG' : 'JPG'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('my-work')}
          title="আমার কাজ"
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap sm:h-9 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100 dark:hover:bg-gray-800"
        >
          <FolderOpen className="h-4 w-4 text-[#64748B] dark:text-slate-400" />
          <span className="hidden sm:inline">আমার কাজ</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('templates')}
          title="সব টেমপ্লেট দেখুন"
          className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap md:inline-flex dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100 dark:hover:bg-gray-800"
        >
          <LayoutGrid className="h-4 w-4 text-[#64748B] dark:text-slate-400" />
          <span>টেমপ্লেট</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'লাইট মোড' : 'ডার্ক মোড'}
          aria-label={isDark ? 'লাইট মোড চালু করুন' : 'ডার্ক মোড চালু করুন'}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] sm:h-9 sm:w-9 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-300 dark:hover:bg-gray-800 dark:hover:text-white"
        >
          <motion.span
            key={isDark ? 'sun' : 'moon'}
            initial={{ rotate: -45, opacity: 0, scale: 0.75 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </motion.span>
        </button>

        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#4338CA] disabled:cursor-wait disabled:opacity-80 whitespace-nowrap sm:h-9 sm:px-3.5"
        >
          {isDownloading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="hidden tabular-nums sm:inline">
                {toBengaliNumber(downloadProgress)}%
              </span>
            </>
          ) : downloadDone ? (
            <>
              <Check className="h-4 w-4 stroke-[2.5]" />
              <span>সেভ</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">ডাউনলোড</span>
            </>
          )}
        </button>

        <div
          title={`IP অনুযায়ী ইউনিক ভিজিটর: ${toBengaliNumber(visitorCount)} জন · মোট ভিজিট: ${toBengaliNumber(Math.max(visitorCount, totalVisits))} বার`}
          aria-label={`মোট ইউনিক ভিজিটর ${toBengaliNumber(visitorCount)}, মোট ভিজিট ${toBengaliNumber(Math.max(visitorCount, totalVisits))}`}
          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-50/80 px-2 text-[11.5px] font-bold text-emerald-700 tabular-nums sm:h-9 sm:gap-1.5 sm:px-2.5 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden xl:inline">ভিজিটর:</span>
          <span>{toBengaliNumber(visitorCount)}</span>
          {totalVisits > 0 && (
            <span className="hidden text-[10.5px] font-semibold text-emerald-600/90 xl:inline dark:text-emerald-300/80">
              · {toBengaliNumber(totalVisits)}
            </span>
          )}
        </div>
      </div>

      {isDownloading && (
        <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-0.5 overflow-hidden bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-[#4F46E5] via-violet-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${Math.max(8, downloadProgress)}%` }}
          />
        </div>
      )}
    </header>
  );
}
