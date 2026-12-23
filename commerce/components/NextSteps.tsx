import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Card, CardHeader, cx } from './ui';

export interface Step {
  title: string;
  text: string;
  done: boolean;
  href: string;
  cta: string;
}

/** Guía hasta la primera venta: qué está hecho, cuál es el siguiente paso y dónde se hace. */
export function NextSteps({ steps, storeName }: { steps: Step[]; storeName?: string }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);
  if (next === -1) return null;
  return (
    <Card>
      <CardHeader
        title="Tu camino a la primera venta"
        description={storeName ? `Tienda: ${storeName}` : 'Empieza pegando el enlace de un producto.'}
        action={<span className="tabular shrink-0 text-sm font-medium text-ink-2">{done} de {steps.length}</span>}
      />
      <div className="h-1 bg-canvas"><div className="h-full bg-brand" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={cx('flex gap-3 border-line p-5 max-sm:border-b sm:border-b', i === next && 'bg-brand-soft/60')}>
            <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold', s.done ? 'bg-emerald-50 text-ok' : i === next ? 'bg-brand text-white' : 'bg-canvas text-ink-3')}>{s.done ? <Check size={15} aria-label="Hecho" /> : i + 1}</span>
            <div>
              <p className={cx('text-sm font-medium', s.done && 'text-ink-3')}>{s.title}</p>
              <p className="mt-0.5 text-[13px] text-ink-3">{s.text}</p>
              {!s.done && <Link href={s.href} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-brand">{s.cta} <ArrowRight size={13} /></Link>}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
