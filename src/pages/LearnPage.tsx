import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  Image as ImageIcon,
  Keyboard,
  Layers,
  LayoutGrid,
  Smartphone,
  Sparkles,
  Type,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { CARD_TEMPLATES, toBengaliNumber } from '../data/templates';
import type { ViewMode } from '../types';

interface LearnPageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  onBack?: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
  visitorCount?: number;
  totalVisits?: number;
}

const GUIDE_CARDS = [
  {
    icon: Type,
    title: '১. শিরোনাম, উক্তি, বোল্ড/ইটালিক ও আউটলাইন',
    desc: 'টেক্সট ও স্টাইল ট্যাবে গিয়ে বাংলা/ইংরেজি ফন্ট, বোল্ড ও ইটালিক, টেক্সট শ্যাডো ও আউটলাইন যোগ করুন। যেকোনো শব্দে ক্লিক করে হাইলাইট রঙ দিন।',
  },
  {
    icon: ImageIcon,
    title: '২. অ্যাডভান্সড ছবি এডিটর ও ব্যাকগ্রাউন্ড পরিবর্তন',
    desc: 'ছবি আপলোড/ড্রপ করুন, ক্রপ ও রোটেট করুন, ব্রাইটনেস, কনট্রাস্ট ও স্যাচুরেশন অ্যাডজাস্ট করুন, বর্ডার ও গোল কোণা দিন এবং কাস্টম ব্যাকগ্রাউন্ড সেট করুন।',
  },
  {
    icon: Layers,
    title: '৩. লেয়ার, শেপ, লোগো, ওয়াটারমার্ক ও ফ্রি টেক্সট',
    desc: 'লেয়ার ট্যাব থেকে প্রতিটি অংশ সাজান। লোগো ট্যাব থেকে নিজস্ব ব্র্যান্ড ওয়াটারমার্ক, লোগো সাইজ ও পজিশন এবং একাধিক অতিরিক্ত ছবি যুক্ত করুন।',
  },
  {
    icon: LayoutGrid,
    title: '৪. ৩৪০+ টেমপ্লেট, ফেভারিট ও কাস্টম টেমপ্লেট নির্মাতা',
    desc: '১৪+ ক্যাটাগরির রেডিমেড টেমপ্লেট থেকে বেছে নিন বা নিজের ব্যাকগ্রাউন্ড, টেক্সট ও লোগো দিয়ে কাস্টম টেমপ্লেট বানিয়ে সংরক্ষণ করুন।',
  },
  {
    icon: Download,
    title: '৫. 4K, 2K, HD ও 720p PNG / JPG ডাউনলোড ও হিস্ট্রি',
    desc: 'ডানদিকে উপরে “ডাউনলোড” বাটনে ক্লিক করে কোয়ালিটি বেছে নিন। আপনার সব প্রজেক্ট অটো-সেভ হয় এবং “আমার কাজ” পেজে ডাউনলোড হিস্ট্রি সংরক্ষিত থাকে।',
  },
  {
    icon: Smartphone,
    title: '৬. মোবাইল অ্যাপ হিসেবে ইনস্টল (PWA) ও শর্টকাট',
    desc: 'ব্রাউজার বা হেডারের “ইনস্টল অ্যাপ” বাটনে ক্লিক করে Nishat Studio মোবাইল/ডেস্কটপে অ্যাপ হিসেবে ইনস্টল ও অফলাইনে ব্যবহার করতে পারবেন।',
  },
];

export function LearnPage({
  currentView,
  onNavigate,
  onBack,
  isDark,
  onToggleTheme,
  savedCount,
  visitorCount = 0,
  totalVisits = 0,
}: LearnPageProps) {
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

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate('home'))}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-[#0F172A] shadow-2xs transition-colors hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-100 dark:hover:bg-gray-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ফিরে যান</span>
          </button>
          <div className="flex items-center gap-2 text-sm font-bold text-[#4F46E5] dark:text-indigo-400">
            <BookOpen className="h-4 w-4" />
            <span>সহায়তা ও ব্যবহার নির্দেশিকা</span>
          </div>
        </div>

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
          কীভাবে Nishat Studio ব্যবহার করবেন
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
          ধাপে ধাপে নিচের নির্দেশনা অনুসরণ করে কয়েক মিনিটেই তৈরি করুন পেশাদার বাংলা উক্তি, রাজনৈতিক পোস্টার,
          দিবসের শুভেচ্ছা ও সংবাদ ফটোকার্ড।
        </p>

        <section className="mt-7 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#4F46E5] dark:text-indigo-400">
            <Sparkles className="h-4 w-4" />
            <span>Nishat Studio সম্পর্কে (About)</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            Nishat Studio হলো বাংলা ও ইংরেজি ফটোকার্ড, পোস্টার এবং সংবাদ কার্ড তৈরির একটি সম্পূর্ণ ওয়েব-ভিত্তিক
            ডিজাইন স্টুডিও। কোনো ধরনের লগইন ছাড়াই {toBengaliNumber(CARD_TEMPLATES.length)}+ টেমপ্লেট,
            ছবি অ্যাডজাস্টমেন্ট (ব্রাইটনেস/কনট্রাস্ট/স্যাচুরেশন), কাস্টম ওয়াটারমার্ক ও 4K মানের PNG / JPG
            এক্সপোর্ট উপভোগ করুন।
          </p>
        </section>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {GUIDE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs dark:border-[#1F2937] dark:bg-[#111827]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-3.5 text-base font-bold text-[#0F172A] dark:text-white">{card.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">{card.desc}</p>
              </div>
            );
          })}
        </div>

        <section className="mt-8 rounded-2xl border border-[#E5E7EB] bg-white p-5 dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <Keyboard className="h-4 w-4 text-[#4F46E5]" />
            <span>দ্রুত কাজের কীবোর্ড শর্টকাট</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
            Ctrl+Z (আনডু) · Ctrl+Y (রিডু) · Ctrl+S (সেভ) · Ctrl+V (ছবি পেস্ট) · Space + Drag (ক্যানভাস সরানো) ·
            Arrow Keys (নির্বাচিত লেয়ার সূক্ষ্মভাবে সরানো)
          </p>
        </section>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
              এখনই নিজের ফটোকার্ড তৈরি করুন
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              Nishat Studio-এর পছন্দের টেমপ্লেট বেছে নিয়ে এডিটরে কাজ শুরু করুন।
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-100"
            >
              <span>টেমপ্লেট দেখুন</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 text-sm font-semibold text-white hover:bg-[#4338CA]"
            >
              <span>এডিটর খুলুন</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
