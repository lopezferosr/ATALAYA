import type { Metadata } from 'next';
import LegalPage from '@/components/site/LegalPage';

export const metadata: Metadata = { title: 'Aviso de riesgo · Atalaya', alternates: { canonical: '/legal/riesgo' } };

export default function Riesgo() {
  return (
    <LegalPage title="Aviso de riesgo">
      <p>
        <strong>Atalaya no ofrece asesoramiento financiero.</strong> Ni la app, ni sus indicadores, ni las alertas, ni
        los resultados del probador de estrategias, ni lo que se diga en los directos son una recomendación para comprar
        o vender ningún activo.
      </p>

      <h2>Sin autorización como empresa de inversión</h2>
      <p>
        Atalaya no es una empresa de servicios de inversión ni está registrada en la Comisión Nacional del Mercado de
        Valores (CNMV). Si necesitas asesoramiento, acude a una entidad autorizada. Puedes comprobar si una entidad lo
        está en <a href="https://www.cnmv.es" target="_blank" rel="noreferrer">cnmv.es</a>.
      </p>

      <h2>Riesgo de pérdida</h2>
      <p>
        Operar en criptomonedas, divisas, metales, acciones o derivados es arriesgado y puedes perder todo lo invertido.
        Los productos apalancados, como los CFD, son complejos y la mayoría de cuentas minoristas pierden dinero con ellos.
        No inviertas dinero que no puedas permitirte perder.
      </p>

      <h2>Los datos pueden fallar</h2>
      <p>
        Las cotizaciones vienen de terceros y pueden ir con retraso, contener errores o ser simuladas cuando la fuente
        no responde. No tomes decisiones basándote sólo en lo que ves en Atalaya.
      </p>

      <h2>Rentabilidades pasadas</h2>
      <p>
        Los resultados del probador de estrategias y del modo replay son simulaciones sobre datos históricos. No
        garantizan resultados futuros y no incluyen todos los costes reales (comisiones, deslizamiento, financiación).
      </p>

      <h2>Directos y contenido de otros usuarios</h2>
      <p>
        Lo que otros usuarios publican en sus salas son opiniones personales. Desconfía de quien prometa beneficios
        seguros o te pida dinero para darte «señales».
      </p>
    </LegalPage>
  );
}
