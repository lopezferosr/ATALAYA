import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

/** Cabecera de la página de inicio y de los textos legales */
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-[#0e1014]/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
        <Link href="/?inicio" aria-label="Atalaya, inicio" className="text-[#e6e8ee]">
          <Logo size={22} />
        </Link>
        <nav className="flex items-center gap-1 text-[13px]">
          <Link href="/directo" className="hidden rounded-md px-3 py-2 text-[#9aa0ae] hover:text-[#e6e8ee] sm:block">
            Directos
          </Link>
          <Link href="/app" className="rounded-lg bg-[#3b82f6] px-3.5 py-2 font-medium text-white hover:bg-[#2f74e6]">
            Abrir Atalaya
          </Link>
        </nav>
      </div>
    </header>
  );
}
