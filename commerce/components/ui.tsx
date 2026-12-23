import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { STATUS_LABEL, type Origin, type StoreStatus } from '@/lib/types';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-white hover:bg-black shadow-sm',
  secondary: 'bg-white text-ink border border-line hover:bg-canvas shadow-[0_1px_0_rgba(0,0,0,0.03)]',
  ghost: 'text-ink-2 hover:bg-black/5',
  danger: 'bg-bad text-white hover:opacity-90',
};
const BTN = 'inline-flex items-center justify-center gap-2 rounded-lg px-3.5 h-9 text-sm font-medium transition-[background,opacity,transform] active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export function Button({ variant = 'primary', className, ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return <button className={cx(BTN, VARIANTS[variant], className)} {...props} />;
}

export function LinkButton({ variant = 'primary', className, ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(BTN, VARIANTS[variant], className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]', className)} {...props} />;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-3">{description}</p>}
      </div>
      {action && <div className="flex gap-2">{action}</div>}
    </div>
  );
}

const TONES = {
  neutral: 'bg-black/[.05] text-ink-2',
  brand: 'bg-brand-soft text-brand-ink',
  ok: 'bg-emerald-50 text-ok',
  warn: 'bg-amber-50 text-warn',
  bad: 'bg-red-50 text-bad',
} as const;

export function Badge({ tone = 'neutral', children, className, title }: { tone?: keyof typeof TONES; children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}

const STATUS_TONE: Record<StoreStatus, keyof typeof TONES> = {
  borrador: 'neutral',
  faltan_datos: 'warn',
  generando: 'brand',
  revision: 'brand',
  subida: 'warn',
  publicada: 'ok',
  error: 'bad',
};

export function StatusBadge({ status }: { status: StoreStatus }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{STATUS_LABEL[status] ?? status}</Badge>;
}

const ORIGIN: Record<Origin, { label: string; tone: keyof typeof TONES; hint: string }> = {
  extraido: { label: 'Dato extraído', tone: 'ok', hint: 'Leído de la página del producto' },
  usuario: { label: 'Dato tuyo', tone: 'ok', hint: 'Introducido o confirmado por ti' },
  shopify: { label: 'Dato real', tone: 'ok', hint: 'Sincronizado desde Shopify' },
  ia: { label: 'Generado por IA', tone: 'brand', hint: 'Texto creativo: revísalo antes de publicar' },
  plantilla: { label: 'Plantilla', tone: 'neutral', hint: 'Generado sin IA: completa los campos marcados' },
  estimacion: { label: 'Estimación', tone: 'warn', hint: 'Cálculo con tus supuestos: valídalo con datos reales' },
};

export function OriginBadge({ origin }: { origin: Origin | undefined }) {
  if (!origin) return null;
  const o = ORIGIN[origin];
  return <Badge tone={o.tone} title={o.hint}>{o.label}</Badge>;
}

export function Stat({ label, value, hint, kind }: { label: string; value: ReactNode; hint?: ReactNode; kind?: 'real' | 'estimacion' }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="text-[13px] font-medium text-ink-3">{label}</p>
        {kind === 'real' && <Badge tone="ok">Real</Badge>}
        {kind === 'estimacion' && <Badge tone="warn">Estimación</Badge>}
      </div>
      <p className="tabular mt-2 text-[26px] font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </Card>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 grid size-11 place-items-center rounded-xl bg-canvas text-ink-3">{icon}</div>}
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-3">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const FIELD = 'w-full rounded-lg border border-line bg-white px-3 h-9 text-sm text-ink placeholder:text-ink-3/70 shadow-[0_1px_0_rgba(0,0,0,0.02)] outline-none transition focus:border-brand focus:ring-3 focus:ring-brand/15 disabled:bg-canvas';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(FIELD, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cx(FIELD, 'h-auto py-2 leading-relaxed', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cx(FIELD, 'pr-8', className)} {...props} />;
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

export function Notice({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'warn' | 'bad' | 'ok' | 'brand'; children: ReactNode; className?: string }) {
  const tones = { neutral: 'bg-canvas border-line text-ink-2', warn: 'bg-amber-50 border-amber-200 text-amber-900', bad: 'bg-red-50 border-red-200 text-red-900', ok: 'bg-emerald-50 border-emerald-200 text-emerald-900', brand: 'bg-brand-soft border-indigo-200 text-indigo-950' };
  return <div className={cx('rounded-lg border px-3.5 py-2.5 text-sm', tones[tone], className)}>{children}</div>;
}
