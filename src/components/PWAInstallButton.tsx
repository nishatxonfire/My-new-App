import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { canInstall, hasNativePrompt, isIOS, isInstalled, installApp } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await installApp();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60 ${
          compact ? 'h-9 px-3 text-xs' : 'h-10 px-4 text-sm'
        } ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>অ্যাপ ইনস্টল</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-xs sm:items-center"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                iPhone / iPad-এ ইনস্টল করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="বন্ধ করুন"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">১.</span>
                <span>
                  Safari ব্রাউজারের নিচে <Share className="inline h-4 w-4 text-indigo-500" /> Share বাটনে ট্যাপ করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">২.</span>
                <span>নিচে স্ক্রল করে &quot;Add to Home Screen&quot; অপশনে ট্যাপ করুন।</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">৩.</span>
                <span>উপরে &quot;Add&quot; চাপলেই Nishat Studio অ্যাপের মতো চালু হবে।</span>
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
