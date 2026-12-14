'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, ExternalLink, Eye, Loader2, Radio, Square, X } from 'lucide-react';
import { modalStore } from '@/hooks/ephemeral';
import { useAuthUser } from '@/hooks/live';
import { usePhone } from '@/hooks/useMedia';
import { endLive, goLive, liveHostStore, resumeLiveIfNeeded, setHostPrefs, updateLiveRoom } from '@/services/live';
import { parseEmbed } from '@/utils/liveEmbed';
import Sheet from '@/components/ui/Sheet';
import LiveChat from './LiveChat';
import { ReactionsLayer } from './Reactions';

const input =
  'h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)]';

function elapsed(start: number | null) {
  if (!start) return '';
  const s = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/**
 * Emitir en directo desde la app: botón flotante «EN DIRECTO», panel con el chat y la moderación,
 * y reacciones de los espectadores sobre el gráfico. Se abre desde la barra superior o el menú «Más».
 */
export default function LiveStudio() {
  const host = liveHostStore.use();
  const open = modalStore.use() === 'live';
  const phone = usePhone();
  const [, tick] = useState(0);

  useEffect(() => resumeLiveIfNeeded(), []);
  useEffect(() => {
    if (host.status !== 'live') return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [host.status]);

  const close = () => modalStore.set(null);
  const live = host.status === 'live';

  return (
    <>
      {live && (
        <>
          <div className="pointer-events-none fixed inset-x-0 bottom-16 top-12 z-30">
            <ReactionsLayer />
          </div>
          {!open && (
            <button
              onClick={() => modalStore.set('live')}
              className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+3.4rem)] z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--down)] py-1 pl-2 pr-2.5 text-[11px] font-semibold text-white shadow-lg"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              EN DIRECTO
              <span className="tabular-nums font-normal opacity-90">{elapsed(host.startedAt)}</span>
              <span className="flex items-center gap-0.5 font-normal"><Eye className="h-3 w-3" /> {host.viewers}</span>
            </button>
          )}
        </>
      )}
      {open &&
        (phone ? (
          <Sheet onClose={close} title={live ? undefined : 'Emitir en directo'} className={live ? "h-[62dvh]" : "h-[85dvh]"}>
            <div className="flex h-full flex-col">
              <Panel onClose={close} />
            </div>
          </Sheet>
        ) : (
          <aside
            className="fixed bottom-0 right-0 top-10 z-40 flex w-[340px] compact:top-12 max-w-full flex-col border-l border-[var(--border)] bg-[var(--elev)] text-[var(--text)] shadow-2xl"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border)] pl-3 pr-1">
              <span className="text-[13px] font-semibold">{live ? 'Tu directo' : 'Emitir en directo'}</span>
              <button onClick={close} aria-label="Cerrar" className="flex h-8 w-8 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--hover)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <Panel onClose={close} />
          </aside>
        ))}
    </>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
  const host = liveHostStore.use();
  const { ready, user } = useAuthUser();
  const [title, setTitle] = useState(host.prefs.title);
  const [video, setVideo] = useState(host.prefs.embedUrl);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [copied, setCopied] = useState(false);
  const live = host.status === 'live';
  const roomUrl = user ? `${typeof window !== 'undefined' ? window.location.origin : ''}/directo/${user.id}` : '';
  const embedOk = !video.trim() || !!parseEmbed(video);
  const dirty = title !== host.prefs.title || video !== host.prefs.embedUrl;

  if (!ready) return <div className="flex flex-1 items-center justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" /></div>;
  if (!user) {
    return (
      <div className="space-y-2 p-4 text-[13px]">
        <p>Para emitir necesitas una cuenta: así tu sala, tu chat y tu historial de operaciones quedan a tu nombre.</p>
        <p className="text-[var(--muted)]">Entra con el botón de cuenta (el icono de persona de la barra superior) y vuelve aquí.</p>
        <Link href="/directo" target="_blank" className="inline-flex items-center gap-1 text-[var(--accent)]">Ver directos de otros <ExternalLink className="h-3.5 w-3.5" /></Link>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* sin permiso */ }
  };

  const settings = (
    <div className="space-y-2">
      <label className="block">
        <span className="mb-1 block text-[11px] text-[var(--muted)]">Título</span>
        <input className={input} value={title} maxLength={80} placeholder="Scalping en BTC, sesión de Londres…" onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block text-[11px] text-[var(--muted)]">Voz o cámara (opcional): enlace de tu directo en YouTube, Twitch o Kick</span>
        <input className={input} value={video} placeholder="https://youtube.com/live/… o twitch.tv/tu_canal" onChange={(e) => setVideo(e.target.value)} />
        {!embedOk && <span className="mt-1 block text-[11px] text-[var(--warn)]">No reconozco ese enlace. Usa el de tu directo de YouTube, tu canal de Twitch o de Kick.</span>}
      </label>
      <label className="flex cursor-pointer items-center justify-between gap-2 py-1 text-[12px]">
        Compartir mi cursor
        <input type="checkbox" checked={host.prefs.shareCursor} onChange={(e) => setHostPrefs({ shareCursor: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
      </label>
    </div>
  );

  if (!live) {
    return (
      <div className="space-y-3 overflow-y-auto p-4 text-[13px]">
        <p className="text-[12px] leading-relaxed text-[var(--muted)]">
          Tus espectadores verán tu gráfico activo en tiempo real (símbolo, temporalidad y dibujos), tu cursor y las operaciones que abras en el
          panel de Riesgo, con entrada, SL, TP y resultado. Ver es gratis y no necesita cuenta; para chatear sí.
        </p>
        {settings}
        {host.error && <div className="rounded-md bg-[var(--down)]/10 px-3 py-2 text-[12px] text-[var(--down)]">{host.error}</div>}
        <button
          disabled={host.status === 'starting' || !embedOk}
          onClick={() => {
            setHostPrefs({ title, embedUrl: video });
            void goLive();
          }}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[var(--down)] text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {host.status === 'starting' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />} Empezar directo
        </button>
        <Link href="/directo" target="_blank" className="flex items-center justify-center gap-1 text-[12px] text-[var(--accent)]">Ver quién está en directo <ExternalLink className="h-3.5 w-3.5" /></Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 border-b border-[var(--border)] p-3">
        <div className="flex items-center gap-2 text-[12px]">
          <span className="flex items-center gap-1 rounded-full bg-[var(--down)] px-2 py-0.5 text-[10px] font-bold text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> EN DIRECTO
          </span>
          <span className="tabular-nums text-[var(--muted)]">{elapsed(host.startedAt)}</span>
          <span className="flex items-center gap-1 text-[var(--muted)]"><Eye className="h-3.5 w-3.5" /> {host.viewers}</span>
          <span className="flex-1" />
          <button onClick={copy} className="flex h-8 items-center gap-1 rounded-md px-2 text-[var(--muted)] hover:bg-[var(--hover)]" title="Copiar enlace de la sala">
            <Copy className="h-3.5 w-3.5" /> {copied ? 'Copiado' : 'Enlace'}
          </button>
          <a href={roomUrl} target="_blank" rel="noreferrer" className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]" title="Abrir la sala como espectador">
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <details className="text-[12px]">
          <summary className="cursor-pointer select-none text-[var(--muted)]">Título, vídeo y cursor</summary>
          <div className="pt-2">
            {settings}
            {dirty && (
              <button
                disabled={!embedOk}
                onClick={() => void updateLiveRoom({ title, embedUrl: video })}
                className="mt-2 inline-flex h-8 w-full items-center justify-center rounded-full bg-[var(--accent)] text-[12px] font-medium text-white disabled:opacity-50"
              >
                Guardar cambios
              </button>
            )}
          </div>
        </details>
        {host.error && <div className="rounded-md bg-[var(--down)]/10 px-2 py-1.5 text-[11px] text-[var(--down)]">{host.error}</div>}
      </div>
      <div className="min-h-0 flex-1">
        <LiveChat roomId={user.id} user={user} />
      </div>
      <div className="shrink-0 border-t border-[var(--border)] p-2">
        <button
          onClick={() => {
            if (!confirmEnd) {
              setConfirmEnd(true);
              setTimeout(() => setConfirmEnd(false), 3000);
              return;
            }
            void endLive();
            onClose();
          }}
          className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-full text-[13px] font-medium ${
            confirmEnd ? 'bg-[var(--down)] text-white' : 'border border-[var(--border)] text-[var(--text)] hover:bg-[var(--hover)]'
          }`}
        >
          <Square className="h-3.5 w-3.5" /> {confirmEnd ? 'Pulsa otra vez para terminar' : 'Terminar directo'}
        </button>
      </div>
    </div>
  );
}
