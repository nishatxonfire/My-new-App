import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[115] flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/92 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-sm"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>অফলাইন মোড — সংরক্ষিত ডিজাইনগুলো কাজ করবে</span>
    </div>
  );
}
