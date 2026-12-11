'use client';
import { useEffect } from 'react';
import StatusPage, { primaryBtn, secondaryBtn } from '@/components/site/StatusPage';

/** Si algo falla al pintar una página, en vez de una pantalla en blanco se ofrece reintentar */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[Atalaya]', error);
  }, [error]);
  return (
    <StatusPage
      title="Algo ha fallado"
      text="Ha ocurrido un error inesperado. Tus gráficos, dibujos y ajustes siguen guardados en este dispositivo."
    >
      <button onClick={reset} className={primaryBtn}>Reintentar</button>
      <button onClick={() => window.location.reload()} className={secondaryBtn}>Recargar la página</button>
    </StatusPage>
  );
}
