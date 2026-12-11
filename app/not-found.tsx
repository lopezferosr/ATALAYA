import type { Metadata } from 'next';
import Link from 'next/link';
import StatusPage, { primaryBtn, secondaryBtn } from '@/components/site/StatusPage';

export const metadata: Metadata = { title: 'Página no encontrada · Atalaya', robots: { index: false } };

export default function NotFound() {
  return (
    <StatusPage code="404" title="Esta página no existe" text="Puede que el enlace esté mal escrito o que la página se haya movido.">
      <Link href="/app" className={primaryBtn}>Abrir los gráficos</Link>
      <Link href="/?inicio" className={secondaryBtn}>Ir al inicio</Link>
    </StatusPage>
  );
}
