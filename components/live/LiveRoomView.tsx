'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Eye, Loader2, MessageSquare, ReceiptText, Share2, Video } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthUser, useLiveRoom } from '@/hooks/live';
import { isOnAir } from '@/services/live';
import { parseEmbed } from '@/utils/liveEmbed';
import type { SymbolInfo, Timeframe } from '@/types';
import Toasts from '@/components/alerts/Toasts';
import LiveChart from './LiveChart';
import LiveChat from './LiveChat';
import LiveTrades from './LiveTrades';
import { ReactionsLayer } from './Reactions';
import { useLiveTheme } from './useLiveTheme';

type Tab = 'chat' | 'trades' | 'video';

export default function LiveRoomView({ id }: { id: string }) {
  useLiveTheme();
  const { user } = useAuthUser();
  const { room, trades, status, viewers, cursor, sendReaction } = useLiveRoom(id);
  const [tab, setTab] = useState<Tab>('chat');
  const [host, setHost] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [, tick] = useState(0);

  // vuelve a evaluar «en directo» aunque no llegue nada nuevo
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    supabase()
      ?.from('live_profiles')
      .select('name')
      .eq('user_id', id)
      .maybeSingle()
      .then(({ data }) => setHost((data?.name as string) ?? `trader-${id.slice(0, 4)}`));
  }, [id]);

  const st = room?.state;
  const sym: SymbolInfo | null = useMemo(
    () => (st?.symbol ? st.sym ?? { symbol: st.symbol, name: st.symbol, provider: 'synthetic', category: 'custom', precision: 2 } : null),
    // la ficha sólo cambia con el símbolo
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [st?.symbol, st?.sym?.provider, st?.sym?.providerSymbol],
  );
  const drawings = useMemo(() => st?.drawings ?? [], [st?.drawings]);
  const embed = useMemo(() => parseEmbed(room?.embed_url), [room?.embed_url]);
  const onAir = isOnAir(room);

  useEffect(() => {
    document.title = room ? `${room.title} · Directo · Atalaya` : 'Directo · Atalaya';
  }, [room]);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: room?.title ?? 'Directo en Atalaya', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch { /* cancelado */ }
  };

  if (status === 'loading') {
    return <Centered><Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" /></Centered>;
  }
  if (status !== 'ready' || !room) {
    return (
      <Centered>
        <div className="text-[14px]">{status === 'missing' ? 'Esta sala no existe.' : 'No se ha podido abrir la sala.'}</div>
        <Link href="/directo" className="text-[13px] text-[var(--accent)]">Ver directos</Link>
      </Centered>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof MessageSquare }[] = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'trades', label: `Operaciones${trades.some((t) => t.status === 'open') ? ' •' : ''}`, icon: ReceiptText },
    ...(embed ? [{ id: 'video' as Tab, label: 'Vídeo', icon: Video }] : []),
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border)] px-1">
        <Link href="/directo" aria-label="Todos los directos" className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold leading-tight">{room.title}</div>
          <div className="flex items-center gap-1.5 truncate text-[11px] text-[var(--muted)]">
            <span className="truncate">{host}</span>
            {sym && <span className="shrink-0">· {sym.symbol} {st?.timeframe}</span>}
          </div>
        </div>
        {onAir ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--down)] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> EN DIRECTO
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-[var(--hover)] px-2 py-0.5 text-[10px] text-[var(--muted)]">Sin emitir</span>
        )}
        <span className="flex shrink-0 items-center gap-1 px-1.5 text-[12px] tabular-nums text-[var(--muted)]" title="Espectadores">
          <Eye className="h-4 w-4" /> {viewers || room.viewers}
        </span>
        <button onClick={share} title="Compartir" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]">
          {copied ? <span className="text-[10px]">Copiado</span> : <Share2 className="h-4 w-4" />}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative h-[44dvh] shrink-0 md:h-auto md:min-w-0 md:flex-1">
          {sym && st?.timeframe ? (
            <LiveChart sym={sym} timeframe={st.timeframe as Timeframe} drawings={drawings} trades={trades} cursor={onAir ? cursor : null} />
          ) : (
            <Centered>Esperando al gráfico…</Centered>
          )}
          <ReactionsLayer />
          {!onAir && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg bg-[var(--elev)]/90 px-3 py-2 text-[12px] text-[var(--muted)] shadow">
              El directo no está en marcha. Ves el último gráfico que compartió.
            </div>
          )}
        </div>

        <aside className="flex min-h-0 flex-1 flex-col border-t border-[var(--border)] md:w-[340px] md:flex-none md:border-l md:border-t-0">
          {embed && (
            // el reproductor no se desmonta al cambiar de pestaña: el audio sigue sonando
            <div className={`aspect-video w-full shrink-0 bg-black ${tab === 'video' ? 'block' : 'hidden md:block'}`}>
              <iframe
                src={embed.src}
                title="Vídeo del directo"
                className="h-full w-full"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          )}
          <div className="flex shrink-0 border-b border-[var(--border)]">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex h-10 flex-1 items-center justify-center gap-1.5 text-[12px] ${t.id === 'video' ? 'md:hidden' : ''} ${
                  tab === t.id ? 'border-b-2 border-[var(--accent)] font-medium text-[var(--text)]' : 'text-[var(--muted)]'
                }`}
              >
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            {/* en el escritorio el vídeo va siempre arriba: la pestaña «Vídeo» muestra el chat */}
            <div className={`h-full ${tab === 'chat' || tab === 'video' ? '' : 'hidden'} ${tab === 'video' ? 'max-md:hidden' : ''}`}>
              <LiveChat roomId={id} user={user} onReact={sendReaction} />
            </div>
            {tab === 'trades' && <LiveTrades trades={trades} />}
            {tab === 'video' && (
              <div className="p-3 text-[12px] text-[var(--muted)] md:hidden">
                Puedes cambiar a Chat u Operaciones: el sonido sigue.
              </div>
            )}
          </div>
        </aside>
      </div>
      <Toasts />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[13px] text-[var(--muted)]">{children}</div>;
}
