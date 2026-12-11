import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Contact } from '@/components/site/LegalPage';
import { LEGAL } from '@/config/legal';

export const metadata: Metadata = { title: 'Términos de uso · Atalaya', alternates: { canonical: '/legal/terminos' } };

export default function Terminos() {
  return (
    <LegalPage title="Términos de uso">
      <p>
        Estos términos regulan el uso de Atalaya, ofrecida por <strong>{LEGAL.owner}</strong>. Al usar la app o crear una
        cuenta los aceptas. Si no estás de acuerdo, no la uses.
      </p>

      <h2>1. Qué es Atalaya</h2>
      <p>
        Una herramienta gratuita de análisis técnico: gráficos, indicadores, dibujos, alertas, probador de estrategias,
        diario y salas en directo. <strong>No es un bróker</strong>: no ejecuta órdenes, no custodia dinero y no da
        recomendaciones de inversión. Lee el <Link href="/legal/riesgo">aviso de riesgo</Link>.
      </p>

      <h2>2. Cuenta</h2>
      <p>
        Para la sincronización y los directos necesitas una cuenta. Debes ser mayor de 18 años, dar un email válido y
        cuidar tu contraseña. Puedes dejar de usar Atalaya y pedir que borremos tu cuenta cuando quieras.
      </p>

      <h2>3. Datos de mercado</h2>
      <p>
        Las cotizaciones proceden de fuentes de terceros (como Binance o Twelve Data con tu propia clave) y pueden llegar
        con retraso, tener errores o interrumpirse. Si una fuente no responde, Atalaya puede mostrar datos simulados y lo
        indica en el gráfico. No garantizamos que los datos sean exactos, completos ni que estén siempre disponibles. Si
        usas tu propia clave de un proveedor, aceptas también sus condiciones.
      </p>

      <h2>4. Uso aceptable</h2>
      <ul>
        <li>No uses Atalaya para actividades ilegales, para engañar a otros ni para promocionar estafas o «señales» de pago.</li>
        <li>En los directos y el chat, respeta a los demás: nada de insultos, acoso, spam ni contenido ilegal o sexual.</li>
        <li>No intentes acceder a datos de otros usuarios ni sobrecargar el servicio.</li>
      </ul>
      <p>Podemos retirar contenido y suspender cuentas que incumplan estas normas.</p>

      <h2>5. Tu contenido</h2>
      <p>
        Lo que creas (scripts, dibujos, análisis, mensajes) es tuyo. Nos das permiso para guardarlo y mostrarlo sólo en
        la medida necesaria para prestarte el servicio, por ejemplo para emitir tu sala a quien la visite. Eres responsable
        de lo que publicas y de tener derecho a hacerlo, también si portas indicadores de otros autores.
      </p>

      <h2>6. Propiedad intelectual</h2>
      <p>
        El nombre, el logotipo y el diseño de Atalaya pertenecen a su titular. Las marcas de terceros que aparezcan
        (exchanges, proveedores de datos) son de sus respectivos dueños y se citan sólo para identificar la fuente.
      </p>

      <h2>7. Responsabilidad</h2>
      <p>
        Atalaya se ofrece gratis y «tal cual». En la medida en que la ley lo permita, no respondemos de pérdidas
        derivadas de decisiones de inversión, de errores o retrasos en los datos ni de interrupciones del servicio. Nada
        de esto limita los derechos que te reconoce la normativa de consumidores.
      </p>

      <h2>8. Cambios</h2>
      <p>
        Podemos actualizar Atalaya y estos términos. Si el cambio es importante lo avisaremos en la app. Seguir usándola
        después supone aceptarlos.
      </p>

      <h2>9. Ley aplicable</h2>
      <p>
        Se aplica la ley española. Si eres consumidor, podrás acudir a los tribunales de tu domicilio. Para cualquier
        duda, escríbenos a <Contact />.
      </p>
    </LegalPage>
  );
}
