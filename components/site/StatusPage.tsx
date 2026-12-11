import type { ReactNode } from 'react';
import { LogoMark } from '@/components/brand/Logo';

/** Pantalla centrada para «página no encontrada» y errores: marca, mensaje y acciones */
export default function StatusPage({ code, title, text, children }: { code?: string; title: string; text: string; children?: ReactNode }) {
  return (
    <main className="site-scroll flex min-h-full items-center justify-center bg-[#0e1014] px-6 py-16 text-[#d6d8de]">
      <div className="flex max-w-sm flex-col items-center text-center">
        <LogoMark size={56} tile className="rounded-2xl shadow-[0_8px_40px_rgba(59,130,246,0.18)]" />
        {code && <p className="mt-6 font-mono text-[12px] tracking-[0.2em] text-[#5d6475]">{code}</p>}
        <h1 className="mt-2 text-[24px] font-semibold tracking-tight text-[#e6e8ee]">{title}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#8a90a0]">{text}</p>
        <div className="mt-7 flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-center">{children}</div>
      </div>
    </main>
  );
}

export const primaryBtn = 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#3b82f6] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#2f74e6]';
export const secondaryBtn = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-[14px] text-[#d6d8de] hover:bg-white/5';
