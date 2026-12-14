import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

/** Cabecera de la página de inicio y de los textos legales */
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 site-header-safe backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
        <Link href="/?inicio" aria-label="Atalaya, inicio" className="text-[var(--text)]">
          <Logo size={22} />
        </Link>
        <nav className="flex items-center gap-1 text-[13px]">
          <Link href="/directo" className="hidden rounded-md px-3 py-2 text-[var(--muted)] hover:text-[var(--text)] sm:block">
            Directos
          </Link>
          <Link href="/app" className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-medium text-white hover:bg-[var(--accent-hover)]">
            Abrir Atalaya
          </Link>
        </nav>
      </div>
    </header>
  );
}
