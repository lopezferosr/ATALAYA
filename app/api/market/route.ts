import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { Timeframe } from '@/types';
import { TIMEFRAMES } from '@/utils/timeframes';
import { tdHistory, tdPrice, yfHistory, yfPrice } from '@/services/marketServer';
import type { HistoryResponse, PriceResponse } from '@/services/marketServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/market?action=history&symbol=XAUUSD&td=XAU/USD&yf=GC=F&tf=6h&limit=1000
 * GET /api/market?action=price&symbol=XAUUSD&td=XAU/USD&yf=GC=F
 * GET /api/market?action=status
 *
 * La API key de Twelve Data llega en el header `x-twelvedata-key` (guardada en el
 * localStorage del usuario) o se lee de `process.env.TWELVEDATA_API_KEY`.
 * Sin clave, o si Twelve Data falla (límite de créditos, símbolo no disponible),
 * se usa Yahoo Finance. `prefer=yahoo` fuerza Yahoo (lo usa la watchlist).
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const action = p.get('action') ?? 'history';
  const envKey = process.env.TWELVEDATA_API_KEY?.trim() ?? '';

  if (action === 'status') {
    return NextResponse.json({ envKey: envKey.length > 0 });
  }

  const symbol = (p.get('symbol') ?? '').toUpperCase().slice(0, 20);
  const td = (p.get('td') ?? symbol).slice(0, 20);
  const yf = (p.get('yf') ?? symbol).slice(0, 20);
  if (!symbol) return NextResponse.json({ error: 'Falta symbol' }, { status: 400 });

  const key = req.headers.get('x-twelvedata-key')?.trim() || envKey;
  const useTd = key.length > 0 && p.get('prefer') !== 'yahoo';

  try {
    if (action === 'history') {
      const tf = p.get('tf') as Timeframe;
      if (!TIMEFRAMES.includes(tf)) return NextResponse.json({ error: 'Temporalidad inválida' }, { status: 400 });
      const limit = Math.max(50, Math.min(1000, Number(p.get('limit')) || 1000));
      let body: HistoryResponse;
      if (useTd) {
        try {
          body = { provider: 'twelvedata', symbol, candles: await tdHistory(td, tf, limit, key) };
        } catch (e) {
          body = { provider: 'yahoo', symbol, candles: await yfHistory(yf, tf, limit), warning: `${(e as Error).message} → usando Yahoo Finance` };
        }
      } else {
        body = { provider: 'yahoo', symbol, candles: await yfHistory(yf, tf, limit) };
      }
      return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (action === 'price') {
      const pollMs = Math.max(2000, Math.min(120_000, Number(p.get('poll')) || 10_000));
      let body: PriceResponse;
      const now = Math.floor(Date.now() / 1000);
      if (useTd) {
        try {
          body = { provider: 'twelvedata', symbol, time: now, ...(await tdPrice(td, key, pollMs - 500)) };
        } catch (e) {
          body = { provider: 'yahoo', symbol, time: now, ...(await yfPrice(yf)), warning: (e as Error).message };
        }
      } else {
        body = { provider: 'yahoo', symbol, time: now, ...(await yfPrice(yf)) };
      }
      return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    }

    return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
