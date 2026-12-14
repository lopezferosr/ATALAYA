'use client';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { plannedRR, type LiveTrade } from '@/services/live';
import { formatPrice } from '@/utils/format';

const px = (n: number | null) => (n == null ? '—' : formatPrice(n, n >= 1000 ? 2 : n >= 1 ? 4 : 6));
const when = (iso: string) =>
  new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Operaciones del directo: abiertas arriba, historial cerrado debajo con su resultado en R */
export default function LiveTrades({ trades }: { trades: LiveTrade[] }) {
  const open = trades.filter((t) => t.status === 'open');
  const closed = trades.filter((t) => t.status === 'closed');
  const totalR = closed.reduce((a, t) => a + (t.r ?? 0), 0);
  const wins = closed.filter((t) => (t.r ?? 0) > 0).length;

  return (
    <div className="h-full overflow-y-auto overscroll-contain px-3 py-2 text-[12px]">
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="Cerradas" value={String(closed.length)} />
        <Stat label="Acierto" value={closed.length ? `${Math.round((wins / closed.length) * 100)}%` : '—'} />
        <Stat label="Resultado" value={closed.length ? `${totalR >= 0 ? '+' : ''}${totalR.toFixed(2)} R` : '—'} tone={closed.length ? (totalR >= 0 ? 'up' : 'down') : undefined} />
      </div>
      {trades.length === 0 && <div className="py-6 text-center text-[var(--muted)]">Todavía no hay operaciones en este directo.</div>}
      {open.length > 0 && <Title>Abiertas</Title>}
      {open.map((t) => <Row key={t.id} t={t} />)}
      {closed.length > 0 && <Title>Historial</Title>}
      {closed.map((t) => <Row key={t.id} t={t} />)}
      <p className="mt-3 text-[10px] leading-relaxed text-[var(--muted)]">
        Operaciones del simulador de quien emite. Se registran al momento y, una vez cerradas, no se pueden editar ni borrar.
      </p>
    </div>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-1 mt-2 text-[10px] uppercase tracking-wider text-[var(--muted)]">{children}</div>
);

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-lg bg-[var(--hover)] px-2 py-1.5">
      <div className="text-[10px] text-[var(--muted)]">{label}</div>
      <div className={`tabular-nums text-[13px] font-semibold ${tone === 'up' ? 'text-[var(--up)]' : tone === 'down' ? 'text-[var(--down)]' : ''}`}>{value}</div>
    </div>
  );
}

function Row({ t }: { t: LiveTrade }) {
  const long = t.side === 'long';
  const r = t.r ?? 0;
  return (
    <div className="mb-1.5 rounded-lg border border-[var(--border)] px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        {long ? <ArrowUpRight className="h-4 w-4 text-[var(--up)]" /> : <ArrowDownRight className="h-4 w-4 text-[var(--down)]" />}
        <span className="font-semibold">{t.symbol}</span>
        <span className="text-[var(--muted)]">{long ? 'Largo' : 'Corto'}</span>
        <span className="flex-1" />
        {t.status === 'open' ? (
          <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">Abierta</span>
        ) : (
          <span className={`tabular-nums font-semibold ${r >= 0 ? 'text-[var(--up)]' : 'text-[var(--down)]'}`}>{r >= 0 ? '+' : ''}{r.toFixed(2)} R</span>
        )}
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1 tabular-nums text-[11px]">
        <Cell k="Entrada" v={px(t.entry)} />
        <Cell k="SL" v={px(t.stop)} />
        <Cell k="TP" v={px(t.target)} />
        <Cell k={t.status === 'open' ? 'R:R' : 'Salida'} v={t.status === 'open' ? plannedRR(t).toFixed(2) : px(t.exit_price)} />
      </div>
      <div className="mt-1 text-[10px] text-[var(--muted)]">
        {when(t.opened_at)}
        {t.closed_at ? ` → ${when(t.closed_at)}` : ''}
      </div>
    </div>
  );
}

const Cell = ({ k, v }: { k: string; v: string }) => (
  <div className="min-w-0">
    <div className="text-[9px] font-sans text-[var(--muted)]">{k}</div>
    <div className="truncate">{v}</div>
  </div>
);
