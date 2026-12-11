import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Contact } from '@/components/site/LegalPage';
import { LEGAL } from '@/config/legal';

export const metadata: Metadata = { title: 'Política de privacidad · Atalaya', alternates: { canonical: '/legal/privacidad' } };

export default function Privacidad() {
  return (
    <LegalPage title="Política de privacidad">
      <p>
        Esta política explica qué datos personales trata Atalaya, para qué y qué derechos tienes, conforme al Reglamento
        General de Protección de Datos (RGPD, UE 2016/679) y la Ley Orgánica 3/2018 (LOPDGDD).
      </p>

      <h2>1. Responsable</h2>
      <p>
        El responsable del tratamiento es <strong>{LEGAL.owner}</strong> ({LEGAL.country}). Para cualquier cuestión
        sobre tus datos puedes escribir a <Contact />.
      </p>

      <h2>2. Usar Atalaya sin cuenta</h2>
      <p>
        Puedes usar Atalaya sin registrarte. En ese caso no recogemos datos personales: tus gráficos, dibujos,
        indicadores, scripts, alertas, diario y ajustes se guardan sólo en el almacenamiento de tu navegador y nunca
        salen de tu dispositivo, salvo que tú exportes una copia.
      </p>

      <h2>3. Datos que tratamos si creas una cuenta</h2>
      <ul>
        <li><strong>Identificación:</strong> tu email y tu contraseña (guardada cifrada, nunca la vemos). Si entras con Google, recibimos tu email y tu identificador de Google.</li>
        <li><strong>Contenido de la app:</strong> lo que decides sincronizar (dibujos, indicadores, scripts, alertas, plantillas, diario y ajustes), para que lo tengas en todos tus dispositivos. La API key de Twelve Data y las capturas del diario no se suben.</li>
        <li><strong>Directos:</strong> si emites o participas en una sala, tu nombre visible, los mensajes del chat, las operaciones que publicas en tu sala y las reacciones. Esto es público para quien entre en la sala.</li>
        <li><strong>Datos técnicos:</strong> la dirección IP y datos del navegador que el alojamiento registra de forma automática por seguridad durante un tiempo limitado.</li>
      </ul>

      <h2>4. Para qué y con qué base legal</h2>
      <ul>
        <li>Prestarte el servicio que pides (cuenta, sincronización y directos): <strong>ejecución del contrato</strong> (art. 6.1.b RGPD) que aceptas al registrarte.</li>
        <li>Mantener la seguridad, evitar abusos y moderar los directos: <strong>interés legítimo</strong> (art. 6.1.f RGPD).</li>
        <li>Cumplir obligaciones legales cuando corresponda: <strong>obligación legal</strong> (art. 6.1.c RGPD).</li>
      </ul>
      <p>No vendemos tus datos, no hacemos perfiles publicitarios y no enviamos publicidad.</p>

      <h2>5. Quién nos ayuda a prestar el servicio</h2>
      <p>Usamos proveedores que tratan datos por cuenta nuestra (encargados del tratamiento):</p>
      <ul>
        <li><strong>Vercel Inc.</strong> (alojamiento de la web, EE. UU.). Las transferencias se amparan en el Marco de Privacidad de Datos UE-EE. UU. y en cláusulas contractuales tipo.</li>
        <li><strong>Supabase Inc.</strong> (cuenta, base de datos y directos). Los datos se guardan en un centro de datos de Londres (Reino Unido, país con decisión de adecuación de la Comisión Europea).</li>
        <li><strong>Google</strong>, sólo si eliges entrar con tu cuenta de Google.</li>
      </ul>

      <h2>6. Servicios de datos de mercado</h2>
      <p>
        Para mostrar cotizaciones, tu navegador se conecta directamente a Binance (criptomonedas) y, si pones tu propia
        clave, a Twelve Data. Esos servicios ven tu dirección IP como en cualquier visita a su web y se rigen por sus
        propias políticas. Otros datos (Forex, metales, calendario económico) los pide el servidor de Atalaya sin enviar
        ningún dato tuyo.
      </p>

      <h2>7. Cuánto tiempo los guardamos</h2>
      <p>
        Mientras tengas la cuenta. Si la borras, eliminamos tus datos en un plazo máximo de 30 días, salvo lo que debamos
        conservar por ley. Los mensajes del chat de los directos pueden borrarse antes por moderación. Lo guardado en tu
        navegador lo controlas tú y puedes borrarlo cuando quieras.
      </p>

      <h2>8. Tus derechos</h2>
      <p>
        Puedes pedir acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad de tus datos,
        así como retirar tu consentimiento, escribiendo a <Contact />. Desde la app también puedes exportar una copia de
        todo (Ajustes → Copia). Si crees que no hemos atendido bien tu petición, puedes reclamar ante la Agencia Española
        de Protección de Datos (<a href="https://www.aepd.es" target="_blank" rel="noreferrer">aepd.es</a>).
      </p>

      <h2>9. Edad mínima</h2>
      <p>Atalaya está pensada para mayores de 18 años. No creamos cuentas a sabiendas para menores.</p>

      <h2>10. Seguridad y cambios</h2>
      <p>
        Las comunicaciones van cifradas (HTTPS) y cada usuario sólo puede leer sus propios datos. Si cambiamos esta
        política lo indicaremos aquí con la fecha de actualización. Consulta también la{' '}
        <Link href="/legal/cookies">política de cookies</Link>.
      </p>
    </LegalPage>
  );
}
