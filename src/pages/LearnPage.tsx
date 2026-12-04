import {
  ArrowRight,
  BookOpen,
  Download,
  Image as ImageIcon,
  Keyboard,
  Layers,
  LayoutGrid,
  Sparkles,
  Type,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import type { ViewMode } from '../types';

interface LearnPageProps {
  currentView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  savedCount: number;
}

const GUIDE_CARDS = [
  {
    icon: Type,
    title: '১. শিরোনাম, উক্তি ও হাইলাইট লিখুন',
    desc: 'টেক্সট ট্যাবে গিয়ে মূল উক্তি বা সংবাদের শিরোনাম লিখুন। যেকোনো শব্দে ক্লিক করে অথবা টেক্সট সিলেক্ট করে “হাইলাইট করুন” বাটনে চাপলেই শব্দটি হাইলাইট রঙে ফুটে উঠবে।',
  },
  {
    icon: ImageIcon,
    title: '২. ছবি আপলোড, হাত দিয়ে জুম ও সম্পূর্ণ সরানো',
    desc: 'ছবি ট্যাব থেকে নতুন ছবি আপলোড করুন এবং ক্যানভাসের যেকোনো জায়গায় টেনে সরিয়ে নিন। দুই আঙুলে পিঞ্চ করে, কর্নার হ্যান্ডেল টেনে বা মাউস হুইল ঘুরিয়ে ছবিটি সহজেই জুম ইন ও জুম আউট করা যায়।',
  },
  {
    icon: Layers,
    title: '৩. লেয়ার, শেপ, লোগো ও ফ্রি টেক্সট',
    desc: 'লেয়ার ট্যাব থেকে প্রতিটি অংশ সামনে আনুন বা পিছনে পাঠান, লুকান বা লক করুন। স্টাইল ট্যাব থেকে জ্যামিতিক শেপ যোগ করুন এবং পেন্সিল টুল দিয়ে কার্ডের যেকোনো জায়গায় টেক্সট বসান।',
  },
  {
    icon: LayoutGrid,
    title: '৪. টেমপ্লেট বদল ও “আমার কাজ” সংরক্ষণ',
    desc: 'এডিটরের টেমপ্লেট ট্যাব থেকে আপনার আপলোড করা ছবি অক্ষুণ্ণ রেখেই যেকোনো মুহূর্তে ডিজাইন বদলানো যায়। আপনার সব কাজ স্বয়ংক্রিয়ভাবে “আমার কাজ” পেজে সংরক্ষিত থাকে।',
  },
  {
    icon: Download,
    title: '৫. 4K, 2K, HD ও 720p PNG / JPG ডাউনলোড',
    desc: 'ডানদিকে উপরে “ডাউনলোড” বাটনে ক্লিক করে অথবা এক্সপোর্ট ট্যাব থেকে 4K, 2K, HD বা 720p রেজোলিউশন এবং PNG / JPG ফরম্যাট বেছে নিয়ে কার্ড সেভ করুন।',
  },
  {
    icon: Keyboard,
    title: '৬. দ্রুত কাজের কীবোর্ড শর্টকাট',
    desc: 'Ctrl+Z (আনডু), Ctrl+Y (রিডু), Ctrl+S (সেভ), Ctrl+V (ছবি পেস্ট), Space চেপে ধরে ক্যানভাস সরানো এবং অ্যারো কী দিয়ে নির্বাচিত লেয়ার সূক্ষ্মভাবে সরানো যায়।',
  },
];

export function LearnPage({
  currentView,
  onNavigate,
  isDark,
  onToggleTheme,
  savedCount,
}: LearnPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0B0F19] dark:text-slate-100">
      <SiteHeader
        currentView={currentView}
        onNavigate={onNavigate}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        savedCount={savedCount}
      />

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-10 sm:px-6">
        <div className="flex items-center gap-2.5 text-sm font-bold text-[#4F46E5] dark:text-indigo-400">
          <BookOpen className="h-4 w-4" />
          <span>সহায়তা ও ব্যবহার নির্দেশিকা</span>
        </div>

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
          কীভাবে Nishat Studio ব্যবহার করবেন
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
          ধাপে ধাপে নিচের নির্দেশনা অনুসরণ করে কয়েক মিনিটেই তৈরি করুন পেশাদার বাংলা উক্তি, মতামত ও সংবাদ ফটোকার্ড।
        </p>

        <section className="mt-7 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#1F2937] dark:bg-[#111827]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#4F46E5] dark:text-indigo-400">
            <Sparkles className="h-4 w-4" />
            <span>Nishat Studio সম্পর্কে (About)</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            Nishat Studio হলো বাংলা ও ইংরেজি ফটোকার্ড, উক্তি পোস্টার এবং সংবাদ কার্ড তৈরির একটি সম্পূর্ণ ওয়েব-ভিত্তিক
            ডিজাইন স্টুডিও। কোনো ধরনের লগইন বা রেজিস্ট্রেশন ছাড়াই মোবাইল ও ডেস্কটপ ব্রাউজার থেকে সরাসরি কার্ড ডিজাইন,
            হাত দিয়ে ছবি জুম ও পজিশনিং, ছবি ক্রপ ও রোটেশন এবং 4K, 2K, HD ও 720p মানের PNG / JPG এক্সপোর্ট করা যায়।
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

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 dark:border-[#1F2937] dark:bg-[#111827]">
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
