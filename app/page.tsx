import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity, BellRing, FlaskConical, PenLine, Radio, CloudCheck, Smartphone, Share2, ArrowRight, CodeXml,
} from 'lucide-react';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Atalaya · Análisis técnico gratis en el navegador y el móvil',
  description: BRAND.description,
  alternates: { canonical: '/' },
};

/* Quien ya usa Atalaya (app instalada, enlaces antiguos a la raíz, vuelta del login) va directo a /app.
 * Con «?inicio» se ve siempre esta página. Se ejecuta antes de pintar para que no parpadee. */
const REDIRECT = `(function(){try{
var l=location,q=l.search,h=l.hash;
if(/[?&]inicio\\b/.test(q))return;
var go=function(){l.replace('/app'+q+h)};
if(/access_token|error_description|type=recovery/.test(h)||/[?&](code|error)=/.test(q))return go();
if(/[?&]source=pwa/.test(q)||navigator.standalone||matchMedia('(display-mode: standalone)').matches)return go();
for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('atalaya:')===0&&k!=='atalaya:pwa')return go();}
}catch(e){}})();`;

const FEATURES = [
  { icon: Activity, title: 'Gráficos en tiempo real', text: 'Cripto al instante desde Binance; Forex y oro con tu propia clave gratuita. Velas, barras, línea y hasta 4 gráficos a la vez.' },
  { icon: CodeXml, title: 'Indicadores y scripts', text: 'Medias, RSI, MACD, VWAP, perfil de volumen y más con un clic. Escribe los tuyos con un lenguaje al estilo Pine.' },
  { icon: PenLine, title: 'Dibujo con el dedo', text: 'Líneas de tendencia, Fibonacci, rectángulos, posiciones largas y cortas. Pensado también para pantalla táctil.' },
  { icon: BellRing, title: 'Alertas y replay', text: 'Avisos de precio y de tus indicadores. Repasa el mercado vela a vela para practicar sin arriesgar.' },
  { icon: FlaskConical, title: 'Probador y diario', text: 'Comprueba una estrategia con datos históricos y apunta cada operación con su captura.' },
  { icon: Radio, title: 'Salas en directo', text: 'Emite tu gráfico, tus operaciones y chatea con quien te sigue, sin programas extra.' },
];

const STEPS = [
  { n: '1', title: 'Ábrela', text: 'Sin descargas ni registro. Funciona en el navegador del ordenador y del móvil.' },
  { n: '2', title: 'Analiza', text: 'Elige mercado y temporalidad, añade indicadores y dibuja tu plan.' },
  { n: '3', title: 'Comparte', text: 'Exporta tu análisis como imagen para X, Telegram o Instagram, o emítelo en directo.' },
];

export default function Landing() {
  return (
    <div className="site-scroll bg-[var(--bg)] text-[var(--text)]">
      <script dangerouslySetInnerHTML={{ __html: REDIRECT }} />
      <SiteHeader />

      <main>
        {/* Portada */}
        <section className="relative overflow-hidden px-5 pb-10 pt-14 sm:pt-20">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(640px_320px_at_50%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent)]" />
          <div className="relative mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1 text-[12px] text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--up)]" /> Gratis · Sin instalar · En español
            </span>
            <h1 className="mt-5 text-[42px] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--text)] sm:text-[60px]">
              Tu atalaya sobre los mercados
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-[var(--muted)] sm:text-[18px]">
              Gráficos en tiempo real, indicadores, dibujos, alertas y backtesting en una app ligera que va igual de bien en
              el ordenador que en el móvil.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/app"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-[15px] font-medium text-white hover:bg-[var(--accent-hover)] sm:w-auto"
              >
                Empezar gratis <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/directo"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--hover)] px-7 text-[15px] text-[var(--text)] hover:bg-[var(--hover)] sm:w-auto"
              >
                <Radio className="h-4 w-4" /> Ver directos
              </Link>
            </div>
            <p className="mt-3 text-[12px] text-[var(--muted)]">Sin tarjeta y sin cuenta para empezar.</p>
          </div>

          {/* Capturas: escritorio en pantallas grandes, móvil en el teléfono */}
          <div className="relative mx-auto mt-12 max-w-5xl">
            <div className="hidden overflow-hidden rounded-2xl border border-[var(--border)] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.45),0_0_0_0.5px_var(--ring)] sm:block">
              <Image src="/screenshots/escritorio.png" alt="Atalaya en el ordenador: gráfico de velas con indicadores" width={1600} height={900} priority className="only-light h-auto w-full" />
              <Image src="/screenshots/escritorio-oscuro.png" alt="Atalaya en el ordenador, en modo oscuro" width={1600} height={900} priority className="only-dark h-auto w-full" />
            </div>
            <div className="mx-auto w-[72%] max-w-[300px] overflow-hidden rounded-[34px] border-[6px] border-[var(--elev)] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.45),0_0_0_0.5px_var(--ring)] sm:hidden">
              <Image src="/screenshots/movil.png" alt="Atalaya en el móvil" width={1170} height={1992} priority className="only-light h-auto w-full" />
              <Image src="/screenshots/movil-oscuro.png" alt="Atalaya en el móvil, en modo oscuro" width={1170} height={1992} priority className="only-dark h-auto w-full" />
            </div>
          </div>
        </section>

        {/* Funciones */}
        <section className="px-5 py-14">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-center text-[28px] font-semibold tracking-tight text-[var(--text)] sm:text-[34px]">Todo lo que necesitas para analizar</h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-[15px] text-[var(--muted)]">Sin anuncios, sin ventanas que distraen y sin pagar por lo básico.</p>
            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-3xl bg-[var(--panel)] p-6 ring-1 ring-[var(--ring)]">
                  <f.icon className="h-5 w-5 text-[var(--accent)]" />
                  <h3 className="mt-3 text-[16px] font-medium text-[var(--text)]">{f.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--muted)]">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Móvil y nube */}
        <section className="px-5 py-14">
          <div className="mx-auto grid max-w-5xl items-center gap-10 sm:grid-cols-2">
            <div className="order-2 sm:order-1">
              <h2 className="text-[28px] font-semibold tracking-tight text-[var(--text)] sm:text-[34px]">En el bolsillo y en el escritorio</h2>
              <ul className="mt-6 space-y-5 text-[15px]">
                <li className="flex gap-3">
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
                  <span><strong className="font-medium text-[var(--text)]">Instálala como una app.</strong> <span className="text-[var(--muted)]">Desde Safari o Chrome, «Añadir a pantalla de inicio». Abre al instante y funciona sin conexión.</span></span>
                </li>
                <li className="flex gap-3">
                  <CloudCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
                  <span><strong className="font-medium text-[var(--text)]">Tus análisis te siguen.</strong> <span className="text-[var(--muted)]">Con una cuenta gratuita, tus dibujos, indicadores y alertas se sincronizan entre dispositivos.</span></span>
                </li>
                <li className="flex gap-3">
                  <Share2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
                  <span><strong className="font-medium text-[var(--text)]">Comparte en un toque.</strong> <span className="text-[var(--muted)]">Imagen cuadrada o vertical de tu gráfico, lista para tus redes.</span></span>
                </li>
              </ul>
            </div>
            <div className="order-1 hidden sm:order-2 sm:block">
              <div className="mx-auto w-[260px] overflow-hidden rounded-[34px] border-[6px] border-[var(--elev)] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.45),0_0_0_0.5px_var(--ring)]">
                <Image src="/screenshots/movil.png" alt="Atalaya en el móvil" width={1170} height={1992} className="only-light h-auto w-full" />
                <Image src="/screenshots/movil-oscuro.png" alt="Atalaya en el móvil, en modo oscuro" width={1170} height={1992} className="only-dark h-auto w-full" />
              </div>
            </div>
          </div>
        </section>

        {/* Pasos */}
        <section className="px-5 py-14">
          <div className="mx-auto max-w-5xl">
            <div className="grid gap-3 sm:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.n} className="rounded-3xl bg-[var(--panel)] p-6 ring-1 ring-[var(--ring)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[14px] font-semibold text-[var(--accent)]">{s.n}</span>
                  <h3 className="mt-3 text-[16px] font-medium text-[var(--text)]">{s.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--muted)]">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Llamada final */}
        <section className="px-5 pb-20 pt-6 text-center">
          <h2 className="text-[28px] font-semibold tracking-tight text-[var(--text)] sm:text-[34px]">Empieza a vigilar el mercado</h2>
          <p className="mt-3 text-[15px] text-[var(--muted)]">Gratis. Ábrela ahora y en un minuto tienes tu primer gráfico.</p>
          <Link
            href="/app"
            className="mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-8 text-[15px] font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            Abrir Atalaya <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
