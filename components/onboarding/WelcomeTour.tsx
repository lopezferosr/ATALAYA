'use client';
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { ArrowLeft, ArrowRight, Bell, Brush, Ellipsis, FunctionSquare, History, Search, Share2, CloudCheck, FlaskConical, Clock } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { modalStore } from '@/hooks/ephemeral';
import { markOnboardingSeen } from '@/hooks/onboarding';
import { useCompact } from '@/hooks/useMedia';

type Icon = ComponentType<{ className?: string }>;
interface Step {
  title: string;
  text: (compact: boolean) => string;
  icons: Icon[];
}

const STEPS: Step[] = [
  {
    title: 'Bienvenido a Atalaya',
    text: () => 'Gráficos, indicadores, dibujos y alertas, gratis y sin anuncios. Te enseñamos lo básico en medio minuto.',
    icons: [],
  },
  {
    title: 'Elige qué mirar',
    text: () => 'Toca el símbolo de arriba a la izquierda para buscar BTC, EURUSD, oro… Justo al lado cambias la temporalidad: 1m, 15m, 1h, 1D o la que crees tú.',
    icons: [Search, Clock],
  },
  {
    title: 'Indicadores en un toque',
    text: () => 'El botón ƒx abre la lista de indicadores: medias, RSI, MACD, VWAP… Un toque y aparece en el gráfico. Toca su nombre en el gráfico para ajustarlo.',
    icons: [FunctionSquare],
  },
  {
    title: 'Dibuja tu análisis',
    text: (c) =>
      c
        ? 'El pincel flotante de abajo a la izquierda abre las herramientas: líneas, Fibonacci, rectángulos, posiciones… Dibuja con el dedo y pellizca para hacer zoom.'
        : 'La barra de la izquierda tiene las herramientas: líneas, Fibonacci, rectángulos, posiciones… La rueda del ratón hace zoom y Alt+R recoloca la escala.',
    icons: [Brush],
  },
  {
    title: 'Alertas, replay y probador',
    text: (c) =>
      c
        ? 'En «Más» (⋯) tienes el replay para practicar vela a vela, el probador de estrategias, el diario y los directos. Las alertas, en la barra de abajo.'
        : 'La campana crea alertas de precio o de indicador. El reloj activa el replay vela a vela y el matraz prueba estrategias con datos históricos.',
    icons: [Bell, History, FlaskConical],
  },
  {
    title: 'Guarda y comparte',
    text: (c) =>
      `Crea una cuenta gratis (icono de persona) para tener tu trabajo en el móvil y el ordenador. Con «Compartir»${c ? ' (en ⋯)' : ''} conviertes tu gráfico en una imagen lista para X, Telegram o Instagram.`,
    icons: [CloudCheck, Share2],
  },
];

/** Tutorial de bienvenida: aparece la primera vez, se puede saltar y volver a ver desde el menú */
export default function WelcomeTour() {
  const [i, setI] = useState(0);
  const compact = useCompact();
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const close = () => {
    markOnboardingSeen();
    modalStore.set(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setI((n) => Math.min(STEPS.length - 1, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal
        aria-label="Tutorial de bienvenida"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-[var(--border)] bg-[var(--elev)] text-[var(--text)] shadow-2xl sm:rounded-2xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="text-[11px] tabular-nums text-[var(--muted)]">
            {i + 1} de {STEPS.length}
          </span>
          <button onClick={close} className="rounded-md px-2 py-1.5 text-[12px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)] compact:px-3 compact:py-2.5">
            Saltar
          </button>
        </div>

        <div className="px-6 pb-2 pt-3 text-center">
          <div className="mx-auto flex h-16 items-center justify-center gap-3">
            {step.icons.length === 0 ? (
              <LogoMark size={56} tile />
            ) : (
              step.icons.map((I, k) => (
                <span key={k} className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)]/12 text-[var(--accent)]">
                  <I className="h-6 w-6" />
                </span>
              ))
            )}
          </div>
          <h2 className="mt-4 text-[18px] font-semibold tracking-tight">{step.title}</h2>
          <p className="mx-auto mt-2 min-h-[72px] max-w-sm text-[14px] leading-relaxed text-[var(--muted)]">{step.text(compact)}</p>
        </div>

        <div className="flex justify-center gap-1.5 pb-4 pt-2">
          {STEPS.map((_, k) => (
            <button
              key={k}
              aria-label={`Paso ${k + 1}`}
              onClick={() => setI(k)}
              className={`h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-[var(--border)]'}`}
            />
          ))}
        </div>

        <div className="flex gap-2 border-t border-[var(--border)] p-3">
          {i > 0 && (
            <button
              onClick={() => setI(i - 1)}
              aria-label="Atrás"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--hover)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => (last ? close() : setI(i + 1))}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[14px] font-medium text-white"
          >
            {last ? 'Empezar' : i === 0 ? 'Enséñame' : 'Siguiente'} {!last && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
        {i === 0 && (
          <p className="px-4 pb-3 text-center text-[11px] leading-relaxed text-[var(--muted)]">
            Puedes volver a verlo cuando quieras desde {compact ? <>«Más» <Ellipsis className="inline h-3 w-3" /></> : 'el botón de ayuda (?)'}.
          </p>
        )}
      </div>
    </div>
  );
}
