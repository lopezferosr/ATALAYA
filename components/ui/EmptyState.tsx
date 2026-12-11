import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Mensaje amable para listas vacías: icono, título corto y una pista de qué hacer */
export default function EmptyState({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-4 py-6 text-center">
      <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hover)] text-[var(--muted)]">
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-[12px] font-medium text-[var(--text)]">{title}</p>
      {hint && <p className="max-w-[240px] text-[11px] leading-relaxed text-[var(--muted)]">{hint}</p>}
      {children}
    </div>
  );
}
