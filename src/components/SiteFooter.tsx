import { CARD_TEMPLATES, toBengaliNumber } from '../data/templates';
import type { ViewMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SiteFooterProps {
  onNavigate: (view: ViewMode) => void;
  onSelectCategory?: (category: string) => void;
}

const FOOTER_CATEGORIES = [
  { id: 'Breaking News', label: 'ব্রেকিং নিউজ' },
  { id: 'টিকটক', label: 'টিকটক ফটোকার্ড' },
  { id: 'Political News', label: 'রাজনৈতিক পোস্টার' },
  { id: 'Festival', label: 'উৎসব ও দিবস' },
  { id: 'Islamic', label: 'ইসলামিক কার্ড' },
  { id: 'Sports', label: 'খেলাধুলা' },
  { id: 'Birthday', label: 'জন্মদিন' },
  { id: 'Social Media Post', label: 'সোশ্যাল মিডিয়া পোস্ট' },
];

export function SiteFooter({ onNavigate, onSelectCategory }: SiteFooterProps) {
  return (
    <footer className="mt-14 border-t border-[#E5E7EB] bg-white transition-colors duration-300 dark:border-[#1F2937] dark:bg-[#0D121F]">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-12">
        <div className="space-y-3 md:col-span-5">
          <div className="flex items-center gap-2.5 text-[16px] font-bold text-[#0F172A] dark:text-white">
            <span className="flex h-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1E293B] px-2.5 py-1 shadow-xs ring-1 ring-slate-700/50">
              <img
                src="/assets/brand-logo.png"
                alt="Nishat Studio লোগো"
                className="h-8 w-auto object-contain"
              />
            </span>
            <span>Nishat Studio</span>
          </div>
          <p className="max-w-md text-[13px] leading-relaxed text-[#64748B] dark:text-slate-400">
            বাংলা সংবাদ, উক্তি, রাজনৈতিক পোস্টার, দিবস ও উৎসবের শুভেচ্ছা এবং সোশ্যাল মিডিয়া ফটোকার্ড তৈরির
            পূর্ণাঙ্গ স্টুডিও। কোনো লগইন ছাড়াই {toBengaliNumber(CARD_TEMPLATES.length)}+ টেমপ্লেট কাস্টমাইজ করে 4K পর্যন্ত
            PNG / JPG কার্ড ডাউনলোড করুন।
          </p>
          <div className="pt-1">
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-slate-200">
            প্রধান মেনু
          </h3>
          <ul className="mt-3 space-y-2 text-[13px] font-medium text-[#475569] dark:text-slate-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
              >
                হোম পেজ
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
              >
                টেমপ্লেট গ্যালারি
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('my-work')}
                className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
              >
                আমার প্রজেক্ট ও ডাউনলোড হিস্ট্রি
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('learn')}
                className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
              >
                ব্যবহার বিধি ও সাহায্য
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('editor')}
                className="cursor-pointer font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
              >
                এডিটর খুলুন
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-slate-200">
            জনপ্রিয় ক্যাটাগরি
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] font-medium text-[#475569] dark:text-slate-400">
            {FOOTER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (onSelectCategory) onSelectCategory(cat.id);
                  else onNavigate('templates');
                }}
                className="cursor-pointer text-left transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-[#E5E7EB] bg-[#F7F8FA] px-4 py-3.5 text-center text-[12px] text-[#64748B] dark:border-[#1F2937] dark:bg-[#080B14] dark:text-slate-400">
        © ২০২৬ Nishat Studio — বাংলা ও ইংরেজি ফটোকার্ড স্টুডিও · সর্বস্বত্ব সংরক্ষিত
      </div>
    </footer>
  );
}
