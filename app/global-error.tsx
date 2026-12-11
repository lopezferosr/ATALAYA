'use client';
import './globals.css';
import StatusPage, { primaryBtn } from '@/components/site/StatusPage';

/** Último recurso: si falla hasta la plantilla general de la web */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es" data-theme="dark">
      <body className="antialiased">
        <StatusPage title="Atalaya no ha podido arrancar" text="Ha ocurrido un error inesperado. Tus datos siguen guardados en este dispositivo.">
          <button onClick={() => { reset(); window.location.reload(); }} className={primaryBtn}>Volver a cargar</button>
        </StatusPage>
      </body>
    </html>
  );
}
