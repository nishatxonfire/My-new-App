import type { ViewMode } from '../types';

interface SiteFooterProps {
  onNavigate: (view: ViewMode) => void;
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer className="mt-12 border-t border-[#E5E7EB] bg-white dark:border-[#1F2937] dark:bg-[#111827]">
      <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center">
        <div className="max-w-md">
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
          <p className="mt-2.5 text-[13px] leading-relaxed text-[#64748B] dark:text-slate-400">
            বাংলা সংবাদ, উক্তি, পোস্টার এবং সোশ্যাল মিডিয়া ফটোকার্ড তৈরির আধুনিক স্টুডিও। কোনো লগইন ছাড়াই
            হাত দিয়ে ছবি জুম ও পজিশনিং করে 4K, 2K, HD ও 720p মানের PNG / JPG কার্ড ডাউনলোড করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px] font-semibold text-[#475569] dark:text-slate-300">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
          >
            হোম
          </button>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
          >
            টেমপ্লেট গ্যালারি
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my-work')}
            className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
          >
            আমার কাজ
          </button>
          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="cursor-pointer transition-colors hover:text-[#4F46E5] dark:hover:text-indigo-400"
          >
            Nishat Studio সম্পর্কে ও সাহায্য
          </button>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="cursor-pointer text-[#4F46E5] hover:underline dark:text-indigo-400"
          >
            এডিটর খুলুন
          </button>
        </div>
      </div>

      <div className="border-t border-[#E5E7EB] bg-[#F7F8FA] px-4 py-3 text-center text-[12px] text-[#64748B] dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-400">
        © ২০২৬ Nishat Studio — সর্বস্বত্ব সংরক্ষিত
      </div>
    </footer>
  );
}
