import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { Viability } from '@/lib/viability';
import { Badge, Card, CardHeader, cx } from '../ui';

const VERDICT = {
  buena: { label: 'Viable', tone: 'ok' as const, ring: 'text-ok' },
  ajustada: { label: 'Ajustada', tone: 'warn' as const, ring: 'text-warn' },
  mala: { label: 'No rentable con anuncios', tone: 'bad' as const, ring: 'text-bad' },
};

export function ViabilityCard({ v, compact = false }: { v: Viability | null; compact?: boolean }) {
  if (!v) {
    return (
      <Card className="p-5">
        <h3 className="text-sm font-semibold">Viabilidad del producto</h3>
        <p className="mt-2 text-sm text-ink-3">Indica el coste del producto y un precio de venta para calcularla.</p>
      </Card>
    );
  }
  const meta = VERDICT[v.verdict];
  const r = 26;
  const circ = 2 * Math.PI * r;
  return (
    <Card>
      <CardHeader title="Viabilidad del producto" description="¿Permiten los números ganar dinero con publicidad? Calculado con tus supuestos." action={<Badge tone="warn">Estimación</Badge>} />
      <div className={cx('grid gap-5 p-5', !compact && 'md:grid-cols-[220px_1fr]')}>
        <div className="flex items-center gap-4">
          <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`Puntuación ${v.score} de 100`} className="shrink-0">
            <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-black/[.06]" />
            <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - v.score / 100)} transform="rotate(-90 32 32)" className={meta.ring} />
            <text x="32" y="37" textAnchor="middle" className="fill-current text-[15px] font-semibold">{v.score}</text>
          </svg>
          <div>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <p className="mt-1.5 text-xs text-ink-2">{v.summary}</p>
          </div>
        </div>
        <ul className={cx('grid gap-2', !compact && 'sm:grid-cols-2')}>
          {v.factors.map((f) => (
            <li key={f.id} className="flex gap-2.5 rounded-lg border border-line p-3">
              {f.level === 'ok' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" /> : f.level === 'warn' ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-bad" />}
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-sm"><span className="font-medium">{f.label}</span><span className="tabular shrink-0 font-semibold">{f.value}</span></p>
                <p className="text-xs text-ink-3">{f.advice}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
