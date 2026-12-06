import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-[76px] left-1/2 z-[120] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2 px-4 md:bottom-5"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const isError = toast.type === 'error';
          const isInfo = toast.type === 'info';
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold shadow-xl backdrop-blur-md ${
                isError
                  ? 'border-red-500/40 bg-red-950/92 text-red-50'
                  : isInfo
                    ? 'border-indigo-500/40 bg-slate-900/92 text-slate-50'
                    : 'border-emerald-500/40 bg-slate-900/92 text-white dark:bg-slate-800/95'
              }`}
            >
              {isError ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              ) : isInfo ? (
                <Info className="h-4 w-4 shrink-0 text-indigo-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="নোটিফিকেশন বন্ধ করুন"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
