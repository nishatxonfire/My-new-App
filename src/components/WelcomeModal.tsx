import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Image as ImageIcon, LayoutGrid, Move, Sparkles, X } from 'lucide-react';
import { CARD_TEMPLATES, DEFAULT_PHOTO_SRC, toBengaliNumber } from '../data/templates';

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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="nishat-welcome-title"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl dark:border-[#1F2937] dark:bg-[#111827]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="ডায়লগ বন্ধ করুন"
              className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="bg-gradient-to-br from-[#0F172A] via-[#312E81] to-[#6D28D9] px-6 pt-5 pb-5 text-white">
              <div className="mb-3 flex items-center gap-2.5">
                <img
                  src="/assets/brand-logo.png"
                  alt="Nishat Studio লোগো"
                  className="h-10 w-auto object-contain"
                />
                <span className="text-sm font-extrabold tracking-tight text-white/95">
                  Nishat Studio
                </span>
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
                  <h2 id="nishat-welcome-title" className="text-lg font-extrabold leading-snug tracking-tight text-white sm:text-xl">
                    Nishat Studio-তে আপনাকে স্বাগতম!
                  </h2>
                  <p className="mt-1 text-xs font-medium text-indigo-100/85">
                    সহজে ও দ্রুত তৈরি করুন প্রফেশনাল বাংলা ফটোকার্ড ও পোস্টার
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <p className="text-[13.5px] leading-relaxed text-[#475569] dark:text-slate-300">
                নিউজ, উক্তি, নির্বাচনী পোস্টার, ইসলামিক ও উৎসবের শুভেচ্ছা সহ {toBengaliNumber(CARD_TEMPLATES.length)}+
                রেডি টেমপ্লেট থেকে বেছে নিন আপনার পছন্দের ডিজাইন। ছবি জুম, ক্রপ, অ্যাডজাস্ট করে 4K পর্যন্ত
                হাই-রেজোলিউশন PNG ও JPG ডাউনলোড করুন।
              </p>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
                  <LayoutGrid className="mx-auto h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
                  <div className="mt-1 text-[11.5px] font-bold tabular-nums text-[#0F172A] dark:text-white">
                    {toBengaliNumber(CARD_TEMPLATES.length)}+ টেমপ্লেট
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
                  <Move className="mx-auto h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
                  <div className="mt-1 text-[11.5px] font-bold text-[#0F172A] dark:text-white">অ্যাডভান্সড এডিটর</div>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-2.5 dark:border-[#1F2937] dark:bg-[#0B0F19]">
                  <ImageIcon className="mx-auto h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
                  <div className="mt-1 text-[11.5px] font-bold text-[#0F172A] dark:text-white">4K / 2K / HD</div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={onStartEditor}
                  className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 text-[13.5px] font-bold text-white shadow-sm transition-all hover:brightness-110"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>এডিটর শুরু করুন</span>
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
