'use client';
import { useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { RotateCcw, X, Crosshair, NotebookPen } from 'lucide-react';
import { simulatorStore, layoutStore } from '@/hooks/stores';
import { lastPriceStore, modalStore } from '@/hooks/ephemeral';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { closeTrade, tradePnl } from '@/hooks/useSimulator';
import { formatNumber, formatPrice } from '@/utils/format';
import { uid } from '@/utils/id';
import Button from '@/components/ui/Button';

const input = 'w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs tabular-nums outline-none focus:border-[var(--accent)]';

export default function Simulator() {
  const sim = simulatorStore.use();
  const prices = lastPriceStore.use();
  const layout = layoutStore.use();
  const symbols = useSymbols();
  const symbol = layout.panes[layout.activePane].symbol;
  const info = findSymbol(symbols, symbol);
  const last = prices[symbol];
  const [side, setSide] = useState<'long' | 'short'>('long');
  const [entry, setEntry] = useState('');
  const [stop, setStop] = useState('');
  const [target, setTarget] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const closed = sim.trades.filter((t) => t.status === 'closed');
  const open = sim.trades.filter((t) => t.status === 'open');
  const realized = closed.reduce((a, t) => a + (t.pnl ?? 0), 0);
  const balance = sim.initialCapital + realized;
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0).length;
  const unrealized = open.reduce((a, t) => (prices[t.symbol] !== undefined ? a + tradePnl(t, prices[t.symbol]) : a), 0);

  const e = Number(entry || last || 0);
  const s = Number(stop);
  const tp = Number(target);
  const riskAmount = (balance * sim.riskPct) / 100;
  const perUnit = Math.abs(e - s);
  const valid = e > 0 && s > 0 && perUnit > 0 && (side === 'long' ? s < e : s > e);
  const size = valid ? riskAmount / perUnit : 0;
  const contract = info.contractSize ?? 1;
  const lots = size / contract;
  const reward = valid && tp > 0 ? Math.abs(tp - e) * size : 0;
  const rr = valid && tp > 0 ? Math.abs(tp - e) / perUnit : 0;
  const tpValid = tp > 0 && (side === 'long' ? tp > e : tp < e);

  const fillDefaults = () => {
    if (!last) return;
    const off = last * 0.005;
    setEntry(last.toFixed(info.precision));
    const st = side === 'long' ? last - off : last + off;
    setStop(st.toFixed(info.precision));
    setTarget((side === 'long' ? last + off * 2 : last - off * 2).toFixed(info.precision));
  };

  const register = () => {
    if (!valid || !tpValid) return;
    simulatorStore.set((st) => ({
      ...st,
      trades: [
        { id: uid('t_'), symbol, side, entry: e, stop: s, target: tp, size, riskAmount, openedAt: Date.now(), status: 'open' },
        ...st.trades,
      ],
    }));
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto text-xs">
      <div className="grid grid-cols-2 gap-2 border-b border-[var(--border)] p-3">
        <div className="rounded bg-[var(--hover)] p-2">
          <div className="text-[10px] text-[var(--muted)]">Balance</div>
          <div className="tabular-nums text-sm font-semibold">{formatNumber(balance)}</div>
        </div>
        <div className="rounded bg-[var(--hover)] p-2">
          <div className="text-[10px] text-[var(--muted)]">P&L realizado</div>
          <div className={`tabular-nums text-sm font-semibold ${realized >= 0 ? 'text-[var(--up)]' : 'text-[var(--down)]'}`}>{formatNumber(realized)}</div>
        </div>
        <div className="rounded bg-[var(--hover)] p-2">
          <div className="text-[10px] text-[var(--muted)]">P&L abierto</div>
          <div className={`tabular-nums font-semibold ${unrealized >= 0 ? 'text-[var(--up)]' : 'text-[var(--down)]'}`}>{formatNumber(unrealized)}</div>
        </div>
        <div className="rounded bg-[var(--hover)] p-2">
          <div className="text-[10px] text-[var(--muted)]">Win rate</div>
          <div className="tabular-nums font-semibold">{closed.length ? `${((wins / closed.length) * 100).toFixed(0)}% (${wins}/${closed.length})` : '—'}</div>
        </div>
      </div>

      <div className="space-y-2 border-b border-[var(--border)] p-3">
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="mb-0.5 block text-[10px] text-[var(--muted)]">Capital inicial</span>
            <input className={input} type="number" value={sim.initialCapital} onChange={(ev) => simulatorStore.set({ ...sim, initialCapital: Number(ev.target.value) || 0 })} />
          </label>
          <label>
            <span className="mb-0.5 block text-[10px] text-[var(--muted)]">Riesgo por operación (%)</span>
            <input className={input} type="number" step="0.1" value={sim.riskPct} onChange={(ev) => simulatorStore.set({ ...sim, riskPct: Number(ev.target.value) || 0 })} />
          </label>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-semibold">{symbol}</span>
          <span className="tabular-nums text-[var(--muted)]">Último: {last ? formatPrice(last, info.precision) : '…'}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded bg-[var(--hover)] p-0.5">
          {(['long', 'short'] as const).map((sd) => (
            <button
              key={sd}
              onClick={() => setSide(sd)}
              className={`rounded py-1 font-semibold ${side === sd ? (sd === 'long' ? 'bg-[var(--up)] text-white' : 'bg-[var(--down)] text-white') : 'text-[var(--muted)]'}`}
            >
              {sd === 'long' ? 'Compra (Long)' : 'Venta (Short)'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label><span className="mb-0.5 block text-[10px] text-[var(--muted)]">Entrada</span><input className={input} value={entry} placeholder={last ? String(last.toFixed(info.precision)) : ''} onChange={(ev) => setEntry(ev.target.value)} /></label>
          <label><span className="mb-0.5 block text-[10px] text-[var(--muted)]">Stop Loss</span><input className={input} value={stop} onChange={(ev) => setStop(ev.target.value)} /></label>
          <label><span className="mb-0.5 block text-[10px] text-[var(--muted)]">Take Profit</span><input className={input} value={target} onChange={(ev) => setTarget(ev.target.value)} /></label>
        </div>
        <button onClick={fillDefaults} className="flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline">
          <Crosshair className="h-3 w-3" /> Usar precio actual (SL 0,5% · TP 2R)
        </button>
        <div className="space-y-1 rounded border border-[var(--border)] p-2 tabular-nums">
          <div className="flex justify-between"><span className="text-[var(--muted)]">Riesgo</span><span>{formatNumber(riskAmount)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Tamaño (unidades)</span><span>{valid ? formatNumber(size, size < 10 ? 4 : 2) : '—'}</span></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Lotes (1 lote = {contract})</span><span>{valid ? formatNumber(lots, 3) : '—'}</span></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Valor nocional</span><span>{valid ? formatNumber(size * e) : '—'}</span></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Beneficio potencial</span><span className="text-[var(--up)]">{tpValid && valid ? formatNumber(reward) : '—'}</span></div>
          <div className="flex justify-between"><span className="text-[var(--muted)]">Ratio R:R</span><span>{tpValid && valid ? `1 : ${rr.toFixed(2)}` : '—'}</span></div>
        </div>
        {!valid && stop && <div className="text-[11px] text-[var(--warn)]">El stop debe estar {side === 'long' ? 'por debajo' : 'por encima'} de la entrada.</div>}
        <Button variant="primary" className="w-full" disabled={!valid || !tpValid} onClick={register}>Registrar operación simulada</Button>
      </div>

      <div className="flex-1 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Registro ({sim.trades.length})</span>
          <button onClick={() => modalStore.set('journal')} className="ml-auto mr-3 flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline">
            <NotebookPen className="h-3 w-3" /> Diario
          </button>
          <button
            onClick={() => {
              if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 2500); return; }
              simulatorStore.set({ ...sim, trades: [] });
              setConfirmReset(false);
            }}
            className={`flex items-center gap-1 text-[11px] ${confirmReset ? 'text-[var(--down)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}
          >
            <RotateCcw className="h-3 w-3" /> {confirmReset ? '¿Borrar todo?' : 'Reiniciar'}
          </button>
        </div>
        <div className="space-y-1.5">
          {sim.trades.map((t) => {
            const p = prices[t.symbol];
            const pnl = t.status === 'closed' ? t.pnl ?? 0 : p !== undefined ? tradePnl(t, p) : 0;
            const prec = findSymbol(symbols, t.symbol).precision;
            return (
              <div key={t.id} className="rounded border border-[var(--border)] p-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className={`rounded px-1 text-[10px] font-bold text-white ${t.side === 'long' ? 'bg-[var(--up)]' : 'bg-[var(--down)]'}`}>{t.side === 'long' ? 'LONG' : 'SHORT'}</span>
                    <span className="font-semibold">{t.symbol}</span>
                    <span className="text-[10px] text-[var(--muted)]">{t.status === 'open' ? 'abierta' : 'cerrada'}</span>
                  </span>
                  <span className={`tabular-nums font-semibold ${pnl >= 0 ? 'text-[var(--up)]' : 'text-[var(--down)]'}`}>{pnl >= 0 ? '+' : ''}{formatNumber(pnl)}</span>
                </div>
                <div className="mt-1 grid grid-cols-3 tabular-nums text-[10px] text-[var(--muted)]">
                  <span>E {formatPrice(t.entry, prec)}</span>
                  <span>SL {formatPrice(t.stop, prec)}</span>
                  <span>TP {formatPrice(t.target, prec)}</span>
                </div>
                {t.status === 'open' ? (
                  <div className="mt-1.5 flex gap-1">
                    <button onClick={() => closeTrade(t.id, t.target)} className="flex-1 rounded bg-[var(--up)]/15 py-0.5 text-[10px] text-[var(--up)] hover:bg-[var(--up)]/25">TP alcanzado</button>
                    <button onClick={() => closeTrade(t.id, t.stop)} className="flex-1 rounded bg-[var(--down)]/15 py-0.5 text-[10px] text-[var(--down)] hover:bg-[var(--down)]/25">SL alcanzado</button>
                    <button disabled={p === undefined} onClick={() => p !== undefined && closeTrade(t.id, p)} className="flex-1 rounded bg-[var(--hover)] py-0.5 text-[10px] hover:text-[var(--text)] disabled:opacity-40">Cerrar a mercado</button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--muted)]">
                    <span>Salida {formatPrice(t.exitPrice ?? 0, prec)} · {((t.pnl ?? 0) / t.riskAmount).toFixed(2)}R</span>
                    <button onClick={() => simulatorStore.set((st) => ({ ...st, trades: st.trades.filter((x) => x.id !== t.id) }))} className="hover:text-[var(--down)]"><X className="h-3 w-3" /></button>
                  </div>
                )}
              </div>
            );
          })}
          {sim.trades.length === 0 && <EmptyState icon={NotebookPen} title="Sin operaciones todavía" hint="Prepara una entrada arriba y pulsa «Registrar operación simulada» para practicar sin dinero real." />}
        </div>
      </div>
    </div>
  );
}
