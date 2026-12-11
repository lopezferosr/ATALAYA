'use client';
import { useMemo, useState } from 'react';
import { Search, Plus, Trash2, ChevronDown } from 'lucide-react';
import type { ProviderId, SymbolCategory, SymbolInfo } from '@/types';
import { useSymbols } from '@/hooks/useSymbols';
import { customSymbolsStore, watchlistStore } from '@/hooks/stores';
import Popover from '@/components/ui/Popover';
import Button from '@/components/ui/Button';

const CAT_LABEL: Record<SymbolCategory, string> = {
  crypto: 'Cripto', forex: 'Forex', metal: 'Metales', index: 'Índices', custom: 'Personalizado',
};
const PROVIDER_LABEL: Record<ProviderId, string> = {
  binance: 'Binance', twelvedata: 'Twelve Data / sintético', synthetic: 'Sintético',
};

interface Props {
  value: string;
  onSelect: (symbol: string) => void;
}

export default function SymbolSearch({ value, onSelect }: Props) {
  const symbols = useSymbols();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ symbol: '', provider: 'binance' as ProviderId, providerSymbol: '', basePrice: '100', precision: '2' });

  const filtered = useMemo(() => {
    const s = q.trim().toUpperCase();
    return symbols.filter((x) => !s || x.symbol.includes(s) || x.name.toUpperCase().includes(s));
  }, [symbols, q]);

  const add = (close: () => void) => {
    const symbol = form.symbol.trim().toUpperCase();
    if (!symbol) return;
    const info: SymbolInfo = {
      symbol,
      name: symbol,
      provider: form.provider,
      providerSymbol: form.providerSymbol.trim() || undefined,
      category: form.provider === 'binance' ? 'crypto' : 'custom',
      precision: Math.max(0, Math.min(8, Number(form.precision) || 2)),
      basePrice: Number(form.basePrice) || 100,
      dailyVol: 0.02,
      contractSize: 1,
      custom: true,
    };
    customSymbolsStore.set((l) => [...l.filter((x) => x.symbol !== symbol), info]);
    watchlistStore.set((w) => (w.includes(symbol) ? w : [...w, symbol]));
    setAdding(false);
    setForm({ ...form, symbol: '', providerSymbol: '' });
    onSelect(symbol);
    close();
  };

  return (
    <Popover
      className="w-[360px]"
      trigger={() => (
        <button className="flex items-center gap-1.5 rounded px-2 py-1.5 text-sm font-semibold hover:bg-[var(--hover)]">
          <Search className="h-4 w-4 text-[var(--muted)]" />
          {value}
          <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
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
              className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm outline-none focus:border-[#2962ff]"
            />
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {filtered.map((s) => (
              <div
                key={s.symbol}
                onClick={() => {
                  onSelect(s.symbol);
                  close();
                }}
                className={`group flex cursor-pointer items-center justify-between px-3 py-1.5 text-xs hover:bg-[var(--hover)] ${s.symbol === value ? 'bg-[#2962ff]/10' : ''}`}
              >
                <div>
                  <div className="font-semibold">{s.symbol}</div>
                  <div className="text-[var(--muted)]">{s.name}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[var(--hover)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">{CAT_LABEL[s.category]}</span>
                  <span className="text-[10px] text-[var(--muted)]">{PROVIDER_LABEL[s.provider]}</span>
                  {s.custom && (
                    <button
                      title="Eliminar símbolo"
                      onClick={(e) => {
                        e.stopPropagation();
                        customSymbolsStore.set((l) => l.filter((x) => x.symbol !== s.symbol));
                        watchlistStore.set((w) => w.filter((x) => x !== s.symbol));
                      }}
                      className="rounded p-0.5 opacity-0 hover:text-[#f23645] group-hover:opacity-100"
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
                    <option value="twelvedata">Twelve Data</option>
                    <option value="synthetic">Sintético</option>
                  </select>
                  {form.provider === 'twelvedata' && (
                    <input placeholder="Símbolo en Twelve Data (p. ej. GBP/USD)" value={form.providerSymbol} onChange={(e) => setForm({ ...form, providerSymbol: e.target.value })} className="col-span-2 rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1" />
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
