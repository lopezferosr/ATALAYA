'use client';
import { useEffect, useState } from 'react';
import { X, Plus } from 'lucide-react';
import { watchlistStore, layoutStore, settingsStore, uiStore } from '@/hooks/stores';
import { COMPACT_QUERY, matches } from '@/hooks/useMedia';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { useTickers } from '@/hooks/useTickers';
import { setActiveSymbol } from '@/hooks/layoutActions';
import { formatPrice } from '@/utils/format';
import AssetFilter, { AssetBadge } from '@/components/ui/AssetFilter';
import type { AssetFilterValue } from '@/components/ui/AssetFilter';
import { assetClassOf } from '@/config/symbols';

// cuenta desde que se abre la app (no cada vez que se vuelve a la pestaña)
const OPENED_AT = Date.now();
const PRICE_WAIT_MS = 12_000;

export default function Watchlist() {
  const list = watchlistStore.use();
  const symbols = useSymbols();
  const settings = settingsStore.use();
  const [filter, setFilter] = useState<AssetFilterValue>('all');
  const layout = layoutStore.use();
  const active = layout.panes[layout.activePane].symbol;
  const infos = list.map((s) => findSymbol(symbols, s));
  // Se suscribe a todos (no sólo a los filtrados) para que el cambio de filtro sea instantáneo
  const tickers = useTickers(infos, settings);
  const shown = infos.filter((s) => filter === 'all' || assetClassOf(s) === filter);
  const [adding, setAdding] = useState(false);
  // si tras unos segundos un símbolo sigue sin precio, se muestra «—» en vez de «cargando» para siempre
  const [waited, setWaited] = useState(() => Date.now() - OPENED_AT > PRICE_WAIT_MS);
  useEffect(() => {
    if (waited) return;
    const t = setTimeout(() => setWaited(true), Math.max(0, PRICE_WAIT_MS - (Date.now() - OPENED_AT)));
    return () => clearTimeout(t);
  }, [waited]);
  const available = symbols.filter((s) => !list.includes(s.symbol));

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border)] px-3 py-2"><AssetFilter value={filter} onChange={setFilter} /></div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 border-b border-[var(--border)] px-3 py-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">
        <span>Símbolo</span>
        <span className="text-right">Último</span>
        <span className="w-16 text-right">24h %</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {shown.map((s) => {
          const t = tickers[s.symbol];
          const up = (t?.changePct ?? 0) >= 0;
          return (
            <div
              key={s.symbol}
              role="button"
              tabIndex={0}
              aria-current={active === s.symbol ? 'true' : undefined}
              aria-label={`${s.symbol}, ${s.name}${t ? `, ${formatPrice(t.price, s.precision)}` : ''}`}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                e.currentTarget.click();
              }}
              onClick={() => {
                setActiveSymbol(s.symbol);
                // en el móvil la lista tapa el gráfico: al elegir un símbolo se vuelve a él
                if (matches(COMPACT_QUERY)) uiStore.set({ ...uiStore.get(), rightPanelOpen: false });
              }}
              className={`group grid cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-x-3 px-3 py-2 text-xs compact:py-3 compact:text-[13px] hover:bg-[var(--hover)] ${active === s.symbol ? 'bg-[var(--accent)]/10' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    watchlistStore.set((w) => w.filter((x) => x !== s.symbol));
                  }}
                  className="hidden rounded text-[var(--muted)] hover:text-[var(--down)] group-hover:block"
                  title="Quitar"
                >
                  <X className="h-3 w-3" />
                </button>
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1.5 font-semibold"><span className="shrink-0">{s.symbol}</span> <AssetBadge cls={assetClassOf(s)} /></div>
                  <div className="truncate text-[10px] text-[var(--muted)]">{s.name}</div>
                </div>
              </div>
              {t ? (
                <span
                  className={`text-right tabular-nums ${t.synthetic ? 'text-[var(--muted)]' : ''}`}
                  title={t.synthetic ? 'Precio de ejemplo: ahora mismo no llegan datos reales de este mercado' : undefined}
                >
                  {t.synthetic && <span aria-label="precio de ejemplo" className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--warn)]/80 align-middle" />}
                  {formatPrice(t.price, s.precision)}
                </span>
              ) : waited ? (
                <span className="text-right tabular-nums text-[var(--muted)]" title="Sin datos ahora mismo">—</span>
              ) : (
                <span aria-hidden className="skeleton ml-auto h-3 w-12 rounded" />
              )}
              <span className={`w-[68px] rounded-md px-1.5 py-0.5 text-right text-[11px] font-medium tabular-nums ${t ? (up ? 'bg-[var(--up)]/12 text-[var(--up)]' : 'bg-[var(--down)]/12 text-[var(--down)]') : ''}`}>
                {t ? `${up ? '+' : ''}${t.changePct.toFixed(2)}%` : waited ? '' : <span aria-hidden className="skeleton ml-auto block h-3 w-9 rounded" />}
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-[var(--border)] p-2">
        {adding ? (
          <select
            autoFocus
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs"
            value=""
            onBlur={() => setAdding(false)}
            onChange={(e) => {
              if (e.target.value) watchlistStore.set((w) => [...w, e.target.value]);
              setAdding(false);
            }}
          >
            <option value="">Elige un símbolo…</option>
            {available.map((s) => <option key={s.symbol} value={s.symbol}>{s.symbol} — {s.name}</option>)}
          </select>
        ) : (
          <button onClick={() => setAdding(true)} disabled={available.length === 0} className="flex w-full items-center justify-center gap-1 rounded py-1 text-xs text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)] disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" /> Añadir a la lista
          </button>
        )}
      </div>
    </div>
  );
}
