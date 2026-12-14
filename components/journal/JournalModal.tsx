'use client';
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Camera, Plus, Star, Trash2 } from 'lucide-react';
import { layoutStore, settingsStore } from '@/hooks/stores';
import { lastPriceStore } from '@/hooks/ephemeral';
import { addManualEntry, deleteEntry, journalStats, journalStore, updateEntry } from '@/hooks/journal';
import { getShot } from '@/utils/imageStore';
import { formatDateTime, formatNumber } from '@/utils/format';
import type { JournalEntry, TimezoneId } from '@/types';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';

const field = 'w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs outline-none focus:border-[var(--accent)]';
const lbl = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';
const tone = (v?: number) => (v === undefined ? '' : v > 0 ? 'text-[var(--up)]' : v < 0 ? 'text-[var(--down)]' : '');
const sign = (v: number, d = 2) => `${v >= 0 ? '+' : ''}${formatNumber(v, d)}`;

function useShot(id: string, has?: boolean) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    if (has) getShot(id).then((s) => alive && setSrc(s ?? null));
    return () => { alive = false; };
  }, [id, has]);
  return src;
}

export default function JournalModal({ onClose }: { onClose: () => void }) {
  const entries = journalStore.use();
  const tz = settingsStore.use().timezone;
  const [selId, setSelId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'win' | 'loss' | 'open'>('all');
  const [tag, setTag] = useState('');
  const [creating, setCreating] = useState(false);
  const stats = useMemo(() => journalStats(entries), [entries]);
  const tags = useMemo(() => [...new Set(entries.flatMap((e) => e.tags))].sort(), [entries]);
  const list = entries.filter((e) => {
    if (tag && !e.tags.includes(tag)) return false;
    if (filter === 'win') return (e.pnl ?? 0) > 0;
    if (filter === 'loss') return e.pnl !== undefined && e.pnl <= 0;
    if (filter === 'open') return e.pnl === undefined;
    return true;
  });
  const sel = entries.find((e) => e.id === selId) ?? null;

  return (
    <Modal title="Diario de operaciones" onClose={onClose} width="max-w-5xl">
      <div className="grid grid-cols-2 gap-2 border-b border-[var(--border)] p-3 sm:grid-cols-6">
        <Stat label="Operaciones" value={String(stats.closed)} />
        <Stat label="% acierto" value={`${formatNumber(stats.winRate, 1)} %`} />
        <Stat label="Resultado" value={sign(stats.pnl)} cls={tone(stats.pnl)} />
        <Stat label="R medio" value={stats.avgR === null ? '—' : `${sign(stats.avgR)} R`} cls={tone(stats.avgR ?? 0)} />
        <Stat label="Profit factor" value={Number.isFinite(stats.profitFactor) ? formatNumber(stats.profitFactor, 2) : '∞'} />
        <Stat label="Rachas" value={`${stats.bestStreak} / ${stats.worstStreak}`} sub="ganadora / perdedora" />
      </div>
      <div className="grid min-h-[420px] md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="border-r border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] p-2 text-[11px]">
            {(['all', 'win', 'loss', 'open'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-2.5 py-0.5 ${filter === f ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}>
                {{ all: 'Todas', win: 'Ganadoras', loss: 'Perdedoras', open: 'Abiertas' }[f]}
              </button>
            ))}
            {tags.length > 0 && (
              <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-full bg-[var(--hover)] px-2 py-0.5 text-[var(--muted)] outline-none">
                <option value="">Todas las etiquetas</option>
                {tags.map((t) => <option key={t} value={t}>#{t}</option>)}
              </select>
            )}
            <Button variant="ghost" className="ml-auto !px-2 !py-1" onClick={() => { setCreating(true); setSelId(null); }}>
              <Plus className="h-3.5 w-3.5" /> Nueva
            </Button>
          </div>
          <div className="max-h-[52vh] overflow-y-auto">
            {list.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-xs text-[var(--muted)]">
                <BookOpen className="h-6 w-6" />
                Las operaciones que cierres en el simulador aparecen aquí solas, con una captura del gráfico. También puedes añadir entradas a mano.
              </div>
            )}
            {list.map((e) => (
              <Row key={e.id} e={e} tz={tz} active={e.id === selId} onClick={() => { setSelId(e.id); setCreating(false); }} />
            ))}
          </div>
        </div>
        <div className="min-w-0 p-3">
          {creating ? <NewEntry onDone={(id) => { setCreating(false); setSelId(id); }} /> : sel ? <Detail e={sel} tz={tz} onDeleted={() => setSelId(null)} /> : (
            <div className="flex h-full items-center justify-center text-xs text-[var(--muted)]">Selecciona una operación para ver la captura y escribir notas.</div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Stat({ label, value, sub, cls = '' }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="rounded-lg border border-[var(--border)] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className={`tabular-nums text-sm font-semibold ${cls}`}>{value}</div>
      {sub && <div className="text-[10px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}

function Row({ e, tz, active, onClick }: { e: JournalEntry; tz: TimezoneId; active: boolean; onClick: () => void }) {
  const shot = useShot(e.id, e.hasShot);
  return (
    <button onClick={onClick} className={`flex w-full gap-2.5 border-b border-[var(--border)] px-3 py-2 text-left hover:bg-[var(--hover)] ${active ? 'bg-[var(--hover)]' : ''}`}>
      <div className="h-11 w-16 shrink-0 overflow-hidden rounded bg-[var(--hover)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL local de IndexedDB */}
        {shot ? <img src={shot} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[var(--muted)]"><Camera className="h-3.5 w-3.5" /></div>}
      </div>
      <div className="min-w-0 flex-1 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold">{e.symbol}</span>
          <span className={e.side === 'long' ? 'text-[var(--up)]' : 'text-[var(--down)]'}>{e.side === 'long' ? 'Largo' : 'Corto'}</span>
          {e.timeframe && <span className="text-[var(--muted)]">{e.timeframe}</span>}
          <span className={`ml-auto tabular-nums ${tone(e.pnl)}`}>{e.pnl === undefined ? 'abierta' : sign(e.pnl)}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--muted)]">
          <span>{formatDateTime(Math.floor((e.closedAt ?? e.openedAt) / 1000), tz)}</span>
          {e.r !== undefined && <span className={tone(e.r)}>{sign(e.r)} R</span>}
          {e.setup && <span className="truncate">· {e.setup}</span>}
        </div>
      </div>
    </button>
  );
}

function Detail({ e, tz, onDeleted }: { e: JournalEntry; tz: TimezoneId; onDeleted: () => void }) {
  const shot = useShot(e.id, e.hasShot);
  const [tagText, setTagText] = useState(e.tags.join(', '));
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setTagText(e.tags.join(', ')), [e.id, e.tags]);
  const fmt = (v?: number) => (v === undefined ? '—' : v.toPrecision(7).replace(/\.?0+$/, ''));
  return (
    <div className="space-y-3 text-xs">
      {shot ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL local de IndexedDB
        <a href={shot} target="_blank" rel="noreferrer"><img src={shot} alt={`Captura ${e.symbol}`} className="w-full rounded-md border border-[var(--border)]" /></a>
      ) : (
        <div className="flex h-32 items-center justify-center rounded-md border border-dashed border-[var(--border)] text-[var(--muted)]">Sin captura</div>
      )}
      <div className="grid grid-cols-3 gap-2 tabular-nums text-[11px]">
        <div><span className={lbl}>Entrada</span>{fmt(e.entry)}</div>
        <div><span className={lbl}>Stop</span>{fmt(e.stop)}</div>
        <div><span className={lbl}>Salida</span>{fmt(e.exit)}</div>
        <div><span className={lbl}>Resultado</span><span className={tone(e.pnl)}>{e.pnl === undefined ? '—' : sign(e.pnl)}</span></div>
        <div><span className={lbl}>R</span><span className={tone(e.r)}>{e.r === undefined ? '—' : `${sign(e.r)} R`}</span></div>
        <div><span className={lbl}>Fecha</span>{formatDateTime(Math.floor(e.openedAt / 1000), tz)}</div>
      </div>
      <label className="block">
        <span className={lbl}>Setup</span>
        <input className={field} value={e.setup} placeholder="p. ej. Ruptura del rango de Londres" onChange={(ev) => updateEntry(e.id, { setup: ev.target.value })} />
      </label>
      <label className="block">
        <span className={lbl}>Notas</span>
        <textarea className={`${field} min-h-24`} value={e.notes} placeholder="Qué viste, por qué entraste, qué harías distinto…" onChange={(ev) => updateEntry(e.id, { notes: ev.target.value })} />
      </label>
      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <label className="block">
          <span className={lbl}>Etiquetas (separadas por comas)</span>
          <input
            className={field}
            value={tagText}
            placeholder="londres, ruptura, fomo"
            onChange={(ev) => setTagText(ev.target.value)}
            onBlur={() => updateEntry(e.id, { tags: [...new Set(tagText.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))] })}
          />
        </label>
        <div>
          <span className={lbl}>Ejecución del plan</span>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} aria-label={`${n} de 5`} onClick={() => updateEntry(e.id, { rating: e.rating === n ? undefined : n })} className="p-0.5">
                <Star className={`h-4 w-4 ${e.rating && n <= e.rating ? 'fill-[var(--warn)] text-[var(--warn)]' : 'text-[var(--muted)]'}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          variant={confirm ? 'danger' : 'ghost'}
          onClick={() => {
            if (!confirm) { setConfirm(true); setTimeout(() => setConfirm(false), 2500); return; }
            deleteEntry(e.id);
            onDeleted();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> {confirm ? 'Pulsa otra vez para borrar' : 'Borrar entrada'}
        </Button>
      </div>
    </div>
  );
}

function NewEntry({ onDone }: { onDone: (id: string) => void }) {
  const layout = layoutStore.get();
  const symbol = layout.panes[layout.activePane].symbol;
  const last = lastPriceStore.get()[symbol];
  const [side, setSide] = useState<'long' | 'short'>('long');
  const [entry, setEntry] = useState(last ? String(+last.toPrecision(7)) : '');
  const [stop, setStop] = useState('');
  const [exit, setExit] = useState('');
  const [size, setSize] = useState('1');
  const [setup, setSetup] = useState('');
  const n = (v: string) => Number(v.replace(',', '.'));
  const valid = n(entry) > 0;
  const save = () => {
    const e = n(entry), s = n(stop), x = n(exit), q = n(size) || 1;
    const pnl = x > 0 ? (side === 'long' ? x - e : e - x) * q : undefined;
    const risk = s > 0 ? Math.abs(e - s) * q : 0;
    const id = addManualEntry({
      symbol, side, entry: e, stop: s > 0 ? s : undefined, exit: x > 0 ? x : undefined, size: q, pnl,
      r: pnl !== undefined && risk > 0 ? pnl / risk : undefined, closedAt: x > 0 ? Date.now() : undefined, setup,
    });
    onDone(id);
  };
  return (
    <div className="space-y-3 text-xs">
      <div className="text-[13px] font-semibold">Nueva entrada · {symbol}</div>
      <p className="text-[11px] text-[var(--muted)]">Se guardará con una captura del gráfico activo tal y como está ahora.</p>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--hover)] p-0.5">
        {(['long', 'short'] as const).map((sd) => (
          <button key={sd} onClick={() => setSide(sd)} className={`rounded-md py-1 ${side === sd ? 'bg-[var(--elev)] font-medium shadow-sm' : 'text-[var(--muted)]'}`}>
            {sd === 'long' ? 'Largo' : 'Corto'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label><span className={lbl}>Entrada</span><input className={`${field} tabular-nums`} value={entry} onChange={(e) => setEntry(e.target.value)} /></label>
        <label><span className={lbl}>Stop</span><input className={`${field} tabular-nums`} value={stop} onChange={(e) => setStop(e.target.value)} /></label>
        <label><span className={lbl}>Salida (si cerró)</span><input className={`${field} tabular-nums`} value={exit} onChange={(e) => setExit(e.target.value)} /></label>
        <label><span className={lbl}>Cantidad</span><input className={`${field} tabular-nums`} value={size} onChange={(e) => setSize(e.target.value)} /></label>
      </div>
      <label className="block"><span className={lbl}>Setup</span><input className={field} value={setup} onChange={(e) => setSetup(e.target.value)} placeholder="p. ej. Rechazo en VWAP" /></label>
      <Button variant="primary" className="w-full" disabled={!valid} onClick={save}><Camera className="h-3.5 w-3.5" /> Guardar con captura</Button>
    </div>
  );
}
