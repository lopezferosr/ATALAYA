import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage from '@/components/site/LegalPage';

export const metadata: Metadata = { title: 'Política de cookies · Atalaya', alternates: { canonical: '/legal/cookies' } };

export default function Cookies() {
  return (
    <LegalPage title="Política de cookies">
      <p>
        <strong>Atalaya no usa cookies de publicidad ni de analítica, ni de terceros que te sigan por otras webs.</strong>{' '}
        Por eso no te mostramos un aviso para aceptarlas.
      </p>

      <h2>Qué guardamos en tu dispositivo</h2>
      <p>
        Para funcionar, Atalaya usa el almacenamiento local del navegador (una tecnología parecida a las cookies). Todo
        es estrictamente necesario para darte el servicio que pides, por lo que está exento de consentimiento según el
        artículo 22.2 de la Ley 34/2002 (LSSI):
      </p>
      <ul>
        <li><strong>Tu espacio de trabajo</strong> (claves que empiezan por <code>atalaya:</code>): gráficos, dibujos, indicadores, scripts, alertas, diario, plantillas y ajustes. Se conservan hasta que los borres.</li>
        <li><strong>Sesión de tu cuenta</strong> (claves <code>sb-…</code> de Supabase), sólo si inicias sesión. Se borra al cerrar sesión.</li>
        <li><strong>Copia para usar sin conexión</strong> (caché del service worker): los ficheros de la app, para que abra aunque no tengas internet.</li>
      </ul>

      <h2>Cómo borrarlo</h2>
      <p>
        Puedes borrar estos datos desde los ajustes de tu navegador (datos de sitios web). Ten en cuenta que, si no tienes
        cuenta, perderás tu espacio de trabajo: antes puedes exportar una copia en Ajustes → Copia.
      </p>

      <h2>Si esto cambia</h2>
      <p>
        Si algún día añadimos cookies que no sean necesarias, como las de estadísticas, te pediremos permiso antes y lo
        indicaremos aquí. Más información en la <Link href="/legal/privacidad">política de privacidad</Link>.
      </p>
    </LegalPage>
  );
}
