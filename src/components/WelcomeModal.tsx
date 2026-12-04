import { useEffect } from 'react';
import { ArrowRight, Image as ImageIcon, LayoutGrid, Move, X } from 'lucide-react';
import { DEFAULT_PHOTO_SRC } from '../data/templates';

interface WelcomeModalProps {
  open: boolean;
  onClose: () => void;
  onStartEditor: () => void;
}

export function WelcomeModal({ open, onClose, onStartEditor }: WelcomeModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nishat-welcome-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl dark:border-[#1F2937] dark:bg-[#111827]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="ডায়লগ বন্ধ করুন"
          className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/85 text-[#475569] shadow-xs transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:bg-slate-800/85 dark:text-slate-300 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] px-6 pt-5 pb-5 text-white">
          <div className="mb-3 flex items-center gap-2">
            <img
              src="/assets/brand-logo.png"
              alt="Nishat Studio লোগো"
              className="h-10 w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-white/25 bg-white/10 shadow-md">
              <img
                src={DEFAULT_PHOTO_SRC}
                alt="Nishat Studio"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h2 id="nishat-welcome-title" className="text-xl font-extrabold tracking-tight text-white">
                আপনারা সহজে ফটো তৈরি করতে পারবেন স্বাগতম।
              </h2>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <p className="text-[13.5px] leading-relaxed text-[#475569] dark:text-slate-300">
            যেকোনো টেমপ্লেট বেছে নিয়ে আপনার ছবি হাত দিয়ে জুম ও পজিশন করে উক্তি, ফন্ট ও রঙ সাজিয়ে মুহূর্তেই
            4K, 2K, HD বা 720p মানের PNG ও JPG ফটোকার্ড তৈরি করুন।
          </p>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
              <LayoutGrid className="mx-auto h-4 w-4 text-[#4F46E5]" />
              <div className="mt-1 text-[11.5px] font-bold text-[#0F172A] dark:text-white">৩৭+ টেমপ্লেট</div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
              <Move className="mx-auto h-4 w-4 text-[#4F46E5]" />
              <div className="mt-1 text-[11.5px] font-bold text-[#0F172A] dark:text-white">হাত দিয়ে জুম</div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
              <ImageIcon className="mx-auto h-4 w-4 text-[#4F46E5]" />
              <div className="mt-1 text-[11.5px] font-bold text-[#0F172A] dark:text-white">4K / 2K / HD</div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={onStartEditor}
              className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-[#4338CA]"
            >
              <span>সরাসরি কার্ড তৈরি করুন</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13px] font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#0B0F19] dark:text-slate-200 dark:hover:bg-gray-800"
            >
              টেমপ্লেট দেখুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
