'use client';

import { useState } from 'react';
import { money } from '@/lib/format';

interface Point {
  date: string;
  revenue: number;
  orders: number;
}

/** Barras de ingresos por día (una serie): tooltip al pasar el ratón y vista de tabla accesible. */
export function RevenueChart({ data, currency }: { data: Point[]; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const W = 720;
  const H = 200;
  const pad = { l: 44, r: 8, t: 10, b: 24 };
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const label = (d: string) => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

  return (
    <div className="viz-root">
      <div className="mb-2 flex justify-end">
        <button className="text-xs text-ink-3 underline-offset-2 hover:underline" onClick={() => setTable((t) => !t)}>{table ? 'Ver gráfico' : 'Ver tabla'}</button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-y-auto">
          <table className="tabular w-full text-sm">
            <thead><tr className="text-left text-ink-3"><th className="py-1 font-medium">Día</th><th className="font-medium">Pedidos</th><th className="text-right font-medium">Ingresos</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.date} className="border-t border-line"><td className="py-1">{label(d.date)}</td><td>{d.orders}</td><td className="text-right">{money(d.revenue, currency)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Ingresos por día" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#eceef2" strokeWidth={1} />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={10} fill="#6b7180">{t >= 1000 ? `${Math.round(t / 100) / 10}k` : Math.round(t)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const h = H - pad.b - y(d.revenue);
              const x = pad.l + i * bw + 1;
              return (
                <g key={d.date} onMouseEnter={() => setHover(i)}>
                  <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
                  {d.revenue > 0 && <rect x={x} y={y(d.revenue)} width={Math.max(2, bw - 2)} height={Math.max(1, h)} rx={Math.min(4, (bw - 2) / 2)} fill="var(--color-chart)" opacity={hover === null || hover === i ? 1 : 0.45} />}
                </g>
              );
            })}
            {[0, Math.floor(data.length / 2), data.length - 1].map((i) => data[i] && (
              <text key={i} x={pad.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize={10} fill="#6b7180">{label(data[i].date)}</text>
            ))}
          </svg>
          {hover !== null && data[hover] && (
            <div className="pointer-events-none absolute top-0 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `${Math.min(80, ((pad.l + hover * bw) / W) * 100)}%` }}>
              <p className="font-medium text-ink">{label(data[hover].date)}</p>
              <p className="tabular text-ink-2">{money(data[hover].revenue, currency)} · {data[hover].orders} pedidos</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
