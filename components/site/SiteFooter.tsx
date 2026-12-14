import Link from 'next/link';
import { LEGAL_LINKS } from '@/config/legal';
import { Logo } from '@/components/brand/Logo';

/** Pie común de la página de inicio y de los textos legales */
export default function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-8 text-[13px] text-[var(--muted)]">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md space-y-2">
          <Logo size={20} className="text-[var(--text)]" />
          <p className="text-[12px] leading-relaxed">
            Atalaya es una herramienta de análisis técnico. Nada de lo que muestra es asesoramiento financiero ni una
            recomendación de inversión. Operar en los mercados conlleva riesgo de pérdida.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-[var(--text)]">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
