import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Menu, Moon, Sun, Users, X } from 'lucide-react';
import { toBengaliNumber } from '../data/templates';
import type { ViewMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SiteHeaderProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  visitorCount?: number;
  totalVisits?: number;
}

export function SiteHeader({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
  visitorCount = 0,
  totalVisits = 0,
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50 ${
      active
        ? 'bg-[#EEF2FF] font-semibold text-[#4F46E5] dark:bg-indigo-950/70 dark:text-indigo-300'
        : 'text-[#64748B] hover:bg-slate-100/70 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-gray-800/70 dark:hover:text-slate-100'
    }`;

  const go = (view: ViewMode) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB]/85 bg-white/92 backdrop-blur-md transition-colors duration-300 dark:border-[#1F2937] dark:bg-[#0D121F]/92">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
        <button
          type="button"
          onClick={() => go('home')}
          className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl text-[16px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50 dark:text-slate-100"
        >
          <span className="flex h-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1E293B] px-2 py-1 shadow-xs ring-1 ring-slate-700/50">
            <img
              src="/assets/brand-logo.png"
              alt="Nishat Studio লোগো"
              className="h-7 w-auto object-contain"
            />
          </span>
          <span className="hidden text-[16.5px] font-extrabold tracking-tight sm:inline">
            Nishat Studio
          </span>
        </button>

        <nav aria-label="প্রধান নেভিগেশন" className="hidden items-center gap-1 lg:flex">
          <button type="button" onClick={() => go('home')} className={navBtnClass(currentView === 'home')}>
            হোম
          </button>
          <button type="button" onClick={() => go('templates')} className={navBtnClass(currentView === 'templates')}>
            টেমপ্লেট
          </button>
          <button type="button" onClick={() => go('my-work')} className={navBtnClass(currentView === 'my-work')}>
            <span>আমার কাজ</span>
            {savedCount > 0 && (
              <span className="text-[12px] tabular-nums opacity-75">({toBengaliNumber(savedCount)})</span>
            )}
          </button>
          <button type="button" onClick={() => go('learn')} className={navBtnClass(currentView === 'learn')}>
            সহায়তা ও তথ্য
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'লাইট মোড চালু করুন' : 'ডার্ক মোড চালু করুন'}
            title={isDark ? 'লাইট মোড' : 'ডার্ক মোড'}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#0F172A] sm:h-9 sm:w-9 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <motion.span
              key={isDark ? 'sun' : 'moon'}
              initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              className="flex items-center justify-center"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </motion.span>
          </button>

          <button
            type="button"
            onClick={() => go('editor')}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#4F46E5] to-[#6D28D9] px-3 text-[12.5px] font-semibold text-white shadow-xs transition-all hover:brightness-110 active:scale-[0.98] whitespace-nowrap sm:h-9 sm:px-4 sm:text-[14px]"
          >
            <span>এডিটরে যান</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </button>

          <div
            title={`IP অনুযায়ী ইউনিক ভিজিটর: ${toBengaliNumber(visitorCount)} জন · মোট ভিজিট: ${toBengaliNumber(Math.max(visitorCount, totalVisits))} বার`}
            aria-label={`মোট ইউনিক ভিজিটর ${toBengaliNumber(visitorCount)}, মোট ভিজিট ${toBengaliNumber(Math.max(visitorCount, totalVisits))}`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-50/80 px-2.5 text-[12px] font-bold text-emerald-700 tabular-nums sm:h-9 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">ভিজিটর:</span>
            <span>{toBengaliNumber(visitorCount)}</span>
            {totalVisits > 0 && (
              <span className="hidden text-[11px] font-semibold text-emerald-600/90 sm:inline dark:text-emerald-300/80">
                · ভিজিট {toBengaliNumber(totalVisits)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="মেনু"
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] lg:hidden dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="মোবাইল নেভিগেশন"
          className="flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] bg-white px-4 py-2.5 lg:hidden dark:border-[#1F2937] dark:bg-[#111827]"
        >
          <button type="button" onClick={() => go('home')} className={navBtnClass(currentView === 'home')}>
            হোম
          </button>
          <button type="button" onClick={() => go('templates')} className={navBtnClass(currentView === 'templates')}>
            টেমপ্লেট
          </button>
          <button type="button" onClick={() => go('my-work')} className={navBtnClass(currentView === 'my-work')}>
            আমার কাজ
          </button>
          <button type="button" onClick={() => go('learn')} className={navBtnClass(currentView === 'learn')}>
            সহায়তা ও তথ্য
          </button>
          <div className="sm:hidden">
            <PWAInstallButton compact />
          </div>
        </nav>
      )}
    </header>
  );
}
