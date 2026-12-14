'use client';
import { useMemo, useState } from 'react';
import { Search, Plus, Trash2, ChevronDown } from 'lucide-react';
import type { ProviderId, SymbolCategory, SymbolInfo } from '@/types';
import { useSymbols } from '@/hooks/useSymbols';
import { customSymbolsStore, watchlistStore } from '@/hooks/stores';
import Popover from '@/components/ui/Popover';
import Button from '@/components/ui/Button';
import AssetFilter, { AssetBadge } from '@/components/ui/AssetFilter';
import type { AssetFilterValue } from '@/components/ui/AssetFilter';
import { assetClassOf } from '@/config/symbols';

const CAT_LABEL: Record<SymbolCategory, string> = {
  crypto: 'Cripto', forex: 'Forex', metal: 'Metales', index: 'Índices', custom: 'Personalizado',
};
const PROVIDER_LABEL: Record<ProviderId, string> = {
  binance: 'Binance', market: 'Twelve Data / Yahoo', synthetic: 'Sintético',
};

interface Props {
  value: string;
  onSelect: (symbol: string) => void;
}

export default function SymbolSearch({ value, onSelect }: Props) {
  const symbols = useSymbols();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<AssetFilterValue>('all');
  const [form, setForm] = useState({ symbol: '', provider: 'binance' as ProviderId, providerSymbol: '', yahooSymbol: '', basePrice: '100', precision: '2' });

  const filtered = useMemo(() => {
    const s = q.trim().toUpperCase();
    return symbols.filter(
      (x) => (filter === 'all' || assetClassOf(x) === filter) && (!s || x.symbol.includes(s) || x.name.toUpperCase().includes(s)),
    );
  }, [symbols, q, filter]);

  const add = (close: () => void) => {
    const symbol = form.symbol.trim().toUpperCase();
    if (!symbol) return;
    const info: SymbolInfo = {
      symbol,
      name: symbol,
      provider: form.provider,
      providerSymbol: form.providerSymbol.trim() || undefined,
      yahooSymbol: form.yahooSymbol.trim() || undefined,
      category: form.provider === 'binance' ? 'crypto' : form.provider === 'market' ? 'forex' : 'custom',
      precision: Math.max(0, Math.min(8, Number(form.precision) || 2)),
      basePrice: Number(form.basePrice) || 100,
      dailyVol: 0.02,
      contractSize: 1,
      custom: true,
    };
    customSymbolsStore.set((l) => [...l.filter((x) => x.symbol !== symbol), info]);
    watchlistStore.set((w) => (w.includes(symbol) ? w : [...w, symbol]));
    setAdding(false);
    setForm({ ...form, symbol: '', providerSymbol: '', yahooSymbol: '' });
    onSelect(symbol);
    close();
  };

  return (
    <Popover
      className="w-[360px]"
      trigger={() => (
        <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] compact:h-11 font-semibold tracking-tight hover:bg-[var(--hover)]">
          <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
          {value}
          <ChevronDown className="h-3 w-3 text-[var(--muted)]" />
        </button>
      )}
    >
      {(close) => (
        <div className="flex max-h-[70vh] flex-col">
          <div className="border-b border-[var(--border)] p-2">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filtered[0]) {
                  onSelect(filtered[0].symbol);
                  close();
                }
              }}
              placeholder="Buscar símbolo…"
              className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm outline-none focus:border-[var(--accent)] compact:py-2.5"
            />
            <div className="mt-2"><AssetFilter value={filter} onChange={setFilter} /></div>
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {filtered.map((s) => (
              <div
                key={s.symbol}
                onClick={() => {
                  onSelect(s.symbol);
                  close();
                }}
                className={`group flex cursor-pointer items-center justify-between px-3 py-1.5 text-xs compact:py-3 compact:text-[13px] hover:bg-[var(--hover)] ${s.symbol === value ? 'bg-[var(--accent)]/10' : ''}`}
              >
                <div>
                  <div className="flex min-w-0 items-center gap-1.5 font-semibold"><span className="shrink-0">{s.symbol}</span> <AssetBadge cls={assetClassOf(s)} /></div>
                  <div className="text-[var(--muted)]">{s.name}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[var(--muted)]">{CAT_LABEL[s.category]}</span>
                  <span className="text-[10px] text-[var(--muted)]">{PROVIDER_LABEL[s.provider]}</span>
                  {s.custom && (
                    <button
                      title="Eliminar símbolo"
                      onClick={(e) => {
                        e.stopPropagation();
                        customSymbolsStore.set((l) => l.filter((x) => x.symbol !== s.symbol));
                        watchlistStore.set((w) => w.filter((x) => x !== s.symbol));
                      }}
                      className="rounded p-0.5 opacity-0 hover:text-[var(--down)] group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filtered.length === 0 && <div className="px-3 py-4 text-center text-xs text-[var(--muted)]">Sin resultados</div>}
          </div>
          <div className="border-t border-[var(--border)] p-2">
            {!adding ? (
              <Button variant="ghost" className="w-full" onClick={() => setAdding(true)}>
                <Plus className="h-3.5 w-3.5" /> Añadir símbolo personalizado
              </Button>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Símbolo (p. ej. DOGEUSDT)" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                  <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value as ProviderId })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                    <option value="binance">Binance (cripto)</option>
                    <option value="market">Forex/Metal (Twelve Data / Yahoo)</option>
                    <option value="synthetic">Sintético</option>
                  </select>
                  {form.provider === 'market' && (
                    <>
                      <input placeholder="Twelve Data (p. ej. AUD/USD)" value={form.providerSymbol} onChange={(e) => setForm({ ...form, providerSymbol: e.target.value })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                      <input placeholder="Yahoo (p. ej. AUDUSD=X)" value={form.yahooSymbol} onChange={(e) => setForm({ ...form, yahooSymbol: e.target.value })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                    </>
                  )}
                  {form.provider !== 'binance' && (
                    <>
                      <input placeholder="Precio base (sintético)" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                      <input placeholder="Decimales" value={form.precision} onChange={(e) => setForm({ ...form, precision: e.target.value })} className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
                    </>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setAdding(false)}>Cancelar</Button>
                  <Button variant="primary" onClick={() => add(close)}>Añadir</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Popover>
  );
}
