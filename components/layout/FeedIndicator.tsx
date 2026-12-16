'use client';
import { useEffect, useState } from 'react';
import { feedStatusStore } from '@/hooks/ephemeral';
import { layoutStore, settingsStore } from '@/hooks/stores';

/** Indicador discreto del estado de la conexión del gráfico activo */
export default function FeedIndicator() {
  const layout = layoutStore.use();
  const pollMs = settingsStore.use().marketPollMs;
  const all = feedStatusStore.use();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  const pane = layout.panes[layout.activePane];
  const st = all[pane.id];
  if (!st) return null;

  const staleAfter = st.feed === 'binance' ? 30_000 : Math.max(45_000, pollMs * 4);
  const fresh = st.lastUpdate > 0 && now - st.lastUpdate < staleAfter;
  let text: string;
  let color: string;
  if (st.feed === 'synthetic') {
    text = `${st.symbol} · Datos sintéticos`;
    color = 'var(--warn)';
  } else if (st.feed === 'binance') {
    text = fresh ? 'Binance Live' : 'Binance · reconectando…';
    color = fresh ? '#34c08a' : 'var(--warn)';
  } else {
    const prov = st.feed === 'twelvedata' ? 'Twelve Data' : st.feed === 'oanda' ? 'OANDA' : st.feed === 'capital' ? 'Capital.com' : st.feed === 'spot' ? 'Spot' : 'Yahoo Feed';
    if (!st.marketOpen) {
      text = `${st.symbol} · ${prov} · mercado cerrado`;
      color = 'var(--muted)';
    } else {
      text = fresh ? `${st.symbol} Live · ${prov}` : `${st.symbol} · ${prov} · sin datos recientes`;
      color = fresh ? '#34c08a' : 'var(--warn)';
    }
  }

  return (
    <div
      className="flex items-center gap-1.5 px-2 text-[11px] text-[var(--muted)]"
      title={st.warning ?? text}
    >
      <span className="relative flex h-2 w-2">
        {fresh && st.marketOpen && st.feed !== 'synthetic' && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: color }} />
        )}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: color }} />
      </span>
      <span className="hidden sm:inline compact:hidden">{text}</span>
    </div>
  );
}
