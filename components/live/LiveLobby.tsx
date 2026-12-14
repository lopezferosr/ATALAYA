'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Eye, Loader2, Radio, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LIVE_FRESH_MS, liveError, type LiveRoom } from '@/services/live';
import { useLiveTheme } from './useLiveTheme';

type Row = LiveRoom & { host: string };

const since = (iso: string | null) => {
  if (!iso) return '';
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h ${m % 60} min`;
};

/** Lista de directos en marcha */
export default function LiveLobby() {
  useLiveTheme();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const sb = supabase();
    if (!sb) return setError('Los directos no están configurados.');
    setLoading(true);
    try {
      await fetchRooms(sb);
    } catch (e) {
      // sin conexión o el servidor no contesta: mejor un aviso que una rueda girando para siempre
      setError(liveError(e instanceof Error && e.name === 'AbortError' ? 'network' : e instanceof Error ? e.message : 'network'));
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async (sb: NonNullable<ReturnType<typeof supabase>>) => {
    const { data, error } = await sb
      .from('live_rooms')
      .select('id,title,embed_url,is_live,started_at,heartbeat_at,viewers,updated_at,state->symbol,state->timeframe')
      .eq('is_live', true)
      .gt('heartbeat_at', new Date(Date.now() - LIVE_FRESH_MS).toISOString())
      .order('viewers', { ascending: false })
      .limit(50)
      .abortSignal(AbortSignal.timeout(12_000));
    if (error) return setError(liveError(error.message));
    const list = (data ?? []) as unknown as (Omit<LiveRoom, 'state'> & { symbol?: string; timeframe?: string })[];
    const ids = list.map((r) => r.id);
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: p } = await sb.from('live_profiles').select('user_id,name').in('user_id', ids).abortSignal(AbortSignal.timeout(12_000));
      (p ?? []).forEach((x) => names.set(x.user_id as string, x.name as string));
    }
    setRows(list.map((r) => ({ ...r, state: { symbol: r.symbol, timeframe: r.timeframe as LiveRoom['state']['timeframe'] }, host: names.get(r.id) ?? `trader-${r.id.slice(0, 4)}` })));
    setError(null);
  };

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), 20_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    document.title = 'Directos · Atalaya';
  }, []);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border)] px-1">
        <Link href="/app" aria-label="Volver a Atalaya" className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex-1 text-[14px] font-semibold">Directos</h1>
        <button onClick={() => void load()} aria-label="Actualizar" className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl p-3">
          {error && <div className="mb-3 rounded-lg bg-[var(--down)]/10 px-3 py-2 text-[12px] text-[var(--down)]">{error}</div>}
          {rows === null && !error && (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" /></div>
          )}
          {rows?.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-16 text-center text-[13px] text-[var(--muted)]">
              <Radio className="h-8 w-8" />
              Ahora mismo no hay nadie en directo.
              <Link href="/app" className="text-[var(--accent)]">Emite tú desde el gráfico (menú «Directo»)</Link>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {rows?.map((r) => (
              <Link key={r.id} href={`/directo/${r.id}`} className="block rounded-xl border border-[var(--border)] p-3 transition-colors hover:bg-[var(--hover)]">
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 rounded-full bg-[var(--down)] px-1.5 py-0.5 text-[9px] font-bold text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> DIRECTO
                  </span>
                  <span className="truncate text-[13px] font-semibold">{r.title}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[var(--muted)]">
                  <span className="truncate">{r.host}</span>
                  {r.state.symbol && <span className="shrink-0 tabular-nums">{r.state.symbol} {r.state.timeframe}</span>}
                  <span className="flex-1" />
                  <span className="flex shrink-0 items-center gap-1 tabular-nums"><Eye className="h-3.5 w-3.5" /> {r.viewers}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--muted)]">Empezó {since(r.started_at)}{r.embed_url ? ' · con vídeo' : ''}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
