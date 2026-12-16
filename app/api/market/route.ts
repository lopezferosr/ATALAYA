import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { Timeframe } from '@/types';
import { isValidTf } from '@/utils/timeframes';
import { spotHistory, spotLive, tdHistory, tdPrice, yfHistory, yfPrice } from '@/services/marketServer';
import type { HistoryResponse, PriceResponse } from '@/services/marketServer';
import { oandaHistory, oandaPrice } from '@/services/oandaServer';
import { capitalHistory, capitalPrice } from '@/services/capitalServer';
import type { CapitalCreds } from '@/services/capitalServer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/market?action=history&symbol=XAUUSD&td=XAU/USD&yf=GC=F&tf=6h&limit=1000
 * GET /api/market?action=price&symbol=XAUUSD&td=XAU/USD&yf=GC=F&sq=XAU/USD&ga=XAU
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

  const sq = (p.get('sq') ?? '').slice(0, 12);
  const ga = (p.get('ga') ?? '').slice(0, 6);
  const key = req.headers.get('x-twelvedata-key')?.trim() || envKey;

  /** Sin API key: metales con spot real (Swissquote) y, si falla, futuros de Yahoo */
  // deep=1: todo el historial que dé el proveedor (probador de estrategias), hasta 20 000 velas
  const deep = p.get('deep') === '1';
  const freeHistory = async (tf: Timeframe, limit: number): Promise<HistoryResponse> => {
    if (sq) {
      try {
        const r = await spotHistory(yf, sq, ga, tf, limit, deep);
        return { provider: 'spot', symbol, candles: r.candles, source: r.source, basis: r.basis };
      } catch {
        /* sin spot: seguimos con Yahoo */
      }
    }
    return { provider: 'yahoo', symbol, candles: await yfHistory(yf, tf, limit, deep) };
  };
  const freePrice = async (now: number): Promise<PriceResponse> => {
    if (sq) {
      try {
        const r = await spotLive(yf, sq, ga);
        return { provider: 'spot', symbol, time: now, price: r.price, prevClose: r.prevClose, marketOpen: r.marketOpen, source: r.source };
      } catch {
        /* sin spot */
      }
    }
    return { provider: 'yahoo', symbol, time: now, ...(await yfPrice(yf)) };
  };
  const useTd = key.length > 0 && p.get('prefer') !== 'yahoo';
  // OANDA (token personal, cuenta demo gratuita): precio real de bróker; si falla, seguimos como siempre
  const oaToken = req.headers.get('x-oanda-token')?.trim() ?? '';
  const oaEnv = req.headers.get('x-oanda-env') === 'live' ? 'live' : 'practice';
  const oa = (p.get('oa') ?? '').slice(0, 20);
  const useOa = oaToken.length > 0 && oa.length > 0;
  let oaWarn = '';
  // Capital.com (clave de API + email + contraseña de la clave; demo gratis, válida en España)
  const b64 = (v: string | null) => { try { return v ? Buffer.from(v, 'base64').toString('utf8').trim() : ''; } catch { return ''; } };
  const cc = (p.get('cc') ?? '').slice(0, 20);
  const ccCreds: CapitalCreds = {
    apiKey: req.headers.get('x-capital-key')?.trim() ?? '',
    login: b64(req.headers.get('x-capital-login')),
    password: b64(req.headers.get('x-capital-pass')),
    env: req.headers.get('x-capital-env') === 'live' ? 'live' : 'demo',
  };
  const useCc = cc.length > 0 && !!ccCreds.apiKey && !!ccCreds.login && !!ccCreds.password;
  const addWarn = (m: string) => { oaWarn = oaWarn ? `${oaWarn} · ${m}` : m; };

  try {
    if (action === 'history') {
      const tf = p.get('tf') as Timeframe;
      if (!isValidTf(tf)) return NextResponse.json({ error: 'Temporalidad inválida' }, { status: 400 });
      const limit = Math.max(50, Math.min(deep ? 20_000 : 1000, Number(p.get('limit')) || 1000));
      let body: HistoryResponse;
      if (useOa) {
        try {
          return NextResponse.json({ provider: 'oanda', symbol, candles: await oandaHistory(oa, tf, limit, oaToken, oaEnv, deep) } satisfies HistoryResponse, { headers: { 'Cache-Control': 'no-store' } });
        } catch (e) {
          addWarn(`${(e as Error).message} → usando otra fuente`);
        }
      }
      if (useCc) {
        try {
          const body: HistoryResponse = { provider: 'capital', symbol, candles: await capitalHistory(cc, tf, limit, ccCreds, deep) };
          if (oaWarn) body.warning = oaWarn;
          return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
        } catch (e) {
          addWarn(`${(e as Error).message} → usando otra fuente`);
        }
      }
      if (useTd) {
        try {
          body = { provider: 'twelvedata', symbol, candles: await tdHistory(td, tf, limit, key) };
        } catch (e) {
          body = { ...(await freeHistory(tf, limit)), warning: `${(e as Error).message} → usando datos gratuitos` };
        }
      } else {
        body = await freeHistory(tf, limit);
      }
      if (oaWarn) body.warning = body.warning ? `${oaWarn} · ${body.warning}` : oaWarn;
      return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (action === 'price') {
      const pollMs = Math.max(2000, Math.min(120_000, Number(p.get('poll')) || 10_000));
      let body: PriceResponse;
      const now = Math.floor(Date.now() / 1000);
      if (useOa) {
        try {
          return NextResponse.json({ provider: 'oanda', symbol, time: now, ...(await oandaPrice(oa, oaToken, oaEnv, Math.max(1000, pollMs - 500))) } satisfies PriceResponse, { headers: { 'Cache-Control': 'no-store' } });
        } catch (e) {
          addWarn((e as Error).message);
        }
      }
      if (useCc) {
        try {
          const body: PriceResponse = { provider: 'capital', symbol, time: now, ...(await capitalPrice(cc, ccCreds, Math.max(1000, pollMs - 500))) };
          if (oaWarn) body.warning = oaWarn;
          return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
        } catch (e) {
          addWarn((e as Error).message);
        }
      }
      if (useTd) {
        try {
          body = { provider: 'twelvedata', symbol, time: now, ...(await tdPrice(td, key, pollMs - 500)) };
        } catch (e) {
          body = { ...(await freePrice(now)), warning: (e as Error).message };
        }
      } else {
        body = await freePrice(now);
      }
      if (oaWarn) body.warning = body.warning ? `${oaWarn} · ${body.warning}` : oaWarn;
      return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    }

    return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: oaWarn ? `${oaWarn} · ${(e as Error).message}` : (e as Error).message }, { status: 502 });
  }
}
