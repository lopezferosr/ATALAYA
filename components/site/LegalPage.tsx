import type { ReactNode } from 'react';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import { LEGAL } from '@/config/legal';

/** Contacto del responsable: email si está configurado; si no, las incidencias del repositorio */
export function Contact() {
  return LEGAL.email ? (
    <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
  ) : (
    <a href={LEGAL.fallbackContact} target="_blank" rel="noreferrer">
      el apartado de incidencias del proyecto
    </a>
  );
}

export default function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="site-scroll bg-[var(--bg)] text-[var(--text)]">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-[28px] font-semibold tracking-tight text-[var(--text)]">{title}</h1>
        <p className="mt-1 text-[13px] text-[var(--muted)]">Última actualización: {LEGAL.updated}</p>
        <div className="legal-prose mt-8">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
