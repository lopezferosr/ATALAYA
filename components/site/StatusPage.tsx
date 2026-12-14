import type { ReactNode } from 'react';
import { LogoMark } from '@/components/brand/Logo';

/** Pantalla centrada para «página no encontrada» y errores: marca, mensaje y acciones */
export default function StatusPage({ code, title, text, children }: { code?: string; title: string; text: string; children?: ReactNode }) {
  return (
    <main className="site-scroll flex min-h-full items-center justify-center bg-[var(--bg)] px-6 py-16 text-[var(--text)]">
      <div className="flex max-w-sm flex-col items-center text-center">
        <LogoMark size={56} tile className="rounded-2xl shadow-[0_8px_40px_color-mix(in_srgb,var(--accent)_20%,transparent)]" />
        {code && <p className="mt-6 tabular-nums text-[12px] tracking-[0.2em] text-[var(--muted)]">{code}</p>}
        <h1 className="mt-2 text-[24px] font-semibold tracking-tight text-[var(--text)]">{title}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--muted)]">{text}</p>
        <div className="mt-7 flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-center">{children}</div>
      </div>
    </main>
  );
}

export const primaryBtn = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-hover)]';
export const secondaryBtn = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--hover)] px-5 py-2.5 text-[14px] text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--text)_10%,transparent)]';
