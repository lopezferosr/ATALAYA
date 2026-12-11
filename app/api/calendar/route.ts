import { NextResponse } from 'next/server';
import type { EconomicEvent, EventImpact } from '@/types';

/**
 * Calendario económico de la semana (feed público de Forex Factory en faireconomy.media),
 * pasado por nuestro servidor para evitar CORS y cacheado 30 min para no abusar del feed.
 */
const BASE = process.env.CALENDAR_BASE_URL || 'https://nfs.faireconomy.media';
const FILES = ['ff_calendar_thisweek.json', 'ff_calendar_nextweek.json'];
const TTL = 30 * 60_000;

interface FfEvent { title?: string; country?: string; date?: string; impact?: string; forecast?: string; previous?: string }

let cache: { at: number; events: EconomicEvent[] } | null = null;
let inflight: Promise<EconomicEvent[]> | null = null;

const IMPACT: Record<string, EventImpact> = { high: 'high', medium: 'medium', low: 'low', holiday: 'holiday', 'non-economic': 'low' };

async function load(): Promise<EconomicEvent[]> {
  const results = await Promise.allSettled(
    FILES.map(async (f) => {
      const res = await fetch(`${BASE}/${f}`, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Atalaya/1.0)' } });
      if (!res.ok) throw new Error(`${f}: ${res.status}`);
      return (await res.json()) as FfEvent[];
    }),
  );
  const ok = results.filter((r): r is PromiseFulfilledResult<FfEvent[]> => r.status === 'fulfilled');
  if (ok.length === 0) throw new Error((results[0] as PromiseRejectedResult).reason?.message ?? 'Calendario no disponible');
  const seen = new Set<string>();
  const events: EconomicEvent[] = [];
  for (const list of ok) {
    for (const e of Array.isArray(list.value) ? list.value : []) {
      const t = e.date ? Math.floor(Date.parse(e.date) / 1000) : NaN;
      if (!Number.isFinite(t) || !e.title || !e.country) continue;
      const id = `${t}|${e.country}|${e.title}`;
      if (seen.has(id)) continue;
      seen.add(id);
      events.push({
        id, time: t, currency: e.country.toUpperCase(), title: e.title,
        impact: IMPACT[(e.impact ?? '').toLowerCase()] ?? 'low',
        forecast: e.forecast ?? '', previous: e.previous ?? '',
      });
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

export async function GET() {
  // la CDN de Vercel guarda la respuesta 30 min: menos llamadas al feed y respuesta inmediata
  const cdn = { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } };
  if (cache && Date.now() - cache.at < TTL) return NextResponse.json({ events: cache.events, cachedAt: cache.at }, cdn);
  try {
    inflight ??= load().finally(() => { inflight = null; });
    const events = await inflight;
    cache = { at: Date.now(), events };
    return NextResponse.json({ events, cachedAt: cache.at }, cdn);
  } catch (e) {
    // si falla pero hay caché vieja, mejor eso que nada
    if (cache) return NextResponse.json({ events: cache.events, cachedAt: cache.at, warning: 'Mostrando datos en caché' });
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Calendario no disponible' }, { status: 502 });
  }
}
