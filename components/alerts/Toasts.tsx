'use client';
import { X, Bell } from 'lucide-react';
import { toastStore } from '@/hooks/alerts';

export default function Toasts() {
  const toasts = toastStore.use();
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-[60] phone:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--elev)] p-3 text-[var(--text)] shadow-2xl">
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#f5b301]" />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold">{t.title}</div>
            <div className="whitespace-pre-line text-[12px] text-[var(--muted)]">{t.body}</div>
          </div>
          <button onClick={() => toastStore.set((l) => l.filter((x) => x.id !== t.id))} className="self-start text-[var(--muted)] hover:text-[var(--text)]">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
