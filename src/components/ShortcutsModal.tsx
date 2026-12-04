import { X } from 'lucide-react';

const SHORTCUTS = [
  { keys: 'Ctrl + Z', desc: 'পিছনে যান (আনডু)' },
  { keys: 'Ctrl + Y', desc: 'সামনে যান (রিডু)' },
  { keys: 'Ctrl + S', desc: 'প্রজেক্ট সংরক্ষণ করুন' },
  { keys: 'Ctrl + V', desc: 'ক্লিপবোর্ড থেকে ছবি পেস্ট করুন' },
  { keys: 'Space + টানুন', desc: 'ক্যানভাস ডানে-বামে সরান' },
  { keys: 'Arrow Keys', desc: 'সিলেক্টেড লেয়ার সামান্য সরান' },
  { keys: 'Double Click', desc: 'প্রিভিউ জুম ফিট রিসেট করুন' },
];

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl dark:border-[#1F2937] dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100">কীবোর্ড শর্টকাট</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:hover:bg-gray-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
          {SHORTCUTS.map((item) => (
            <div key={item.keys} className="flex items-center justify-between py-2.5 text-[13px]">
              <span className="text-[#475569] dark:text-slate-300">{item.desc}</span>
              <kbd className="rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#0F172A] dark:border-[#374151] dark:bg-[#0B0F19] dark:text-slate-200">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
