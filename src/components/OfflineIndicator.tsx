import { useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const goOffline = () => {
      setIsOffline(true);
      setDismissed(false);
    };
    const goOnline = () => {
      setIsOffline(false);
      setDismissed(false);
    };

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline || dismissed) return null;

  return (
    <div
      role="status"
      className="fixed top-[60px] left-1/2 z-[115] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/92 px-3 py-1.5 text-[11.5px] font-semibold text-amber-100 shadow-lg backdrop-blur-sm md:left-auto md:right-4 md:translate-x-0 md:text-xs"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span className="truncate">অফলাইন মোড — সংরক্ষিত ডিজাইনগুলো কাজ করবে</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="অফলাইন বার্তা বন্ধ করুন"
        className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-amber-200/80 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
