'use client';
import { useEffect } from 'react';
import { Play, Pause, SkipForward, SkipBack, X, MousePointerClick } from 'lucide-react';
import type { ReplayState } from '@/hooks/ephemeral';
import { setReplay, REPLAY_OFF, replayStore } from '@/hooks/ephemeral';
import { settingsStore } from '@/hooks/stores';
import { formatDateTime } from '@/utils/format';

interface Props {
  paneId: string;
  total: number;
  replay: ReplayState;
  candleTime?: number;
}

export default function ReplayBar({ paneId, total, replay, candleTime }: Props) {
  const tz = settingsStore.use().timezone;

  useEffect(() => {
    if (replay.mode !== 'active' || !replay.playing) return;
    const id = setInterval(() => {
      const cur = replayStore.get()[paneId];
      if (!cur) return;
      if (cur.index >= total - 1) setReplay(paneId, { playing: false });
      else setReplay(paneId, { index: cur.index + 1 });
    }, 1000 / replay.speed);
    return () => clearInterval(id);
  }, [replay.mode, replay.playing, replay.speed, total, paneId]);

  const exit = () => replayStore.set((s) => ({ ...s, [paneId]: REPLAY_OFF }));

  if (replay.mode === 'select') {
    return (
      <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--text)] shadow-lg">
        <MousePointerClick className="h-4 w-4 text-[#2962ff]" />
        Haz clic en una vela para iniciar el replay desde ahí
        <button onClick={exit} className="ml-2 rounded p-1 hover:bg-[var(--hover)]"><X className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  const btn = 'rounded p-1.5 hover:bg-[var(--hover)] disabled:opacity-30';
  return (
    <div className="absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-xs text-[var(--text)] shadow-lg">
      <span className="px-1 font-semibold text-[#2962ff]">Replay</span>
      <button className={btn} title="Retroceder vela" disabled={replay.index <= 1} onClick={() => setReplay(paneId, { index: replay.index - 1, playing: false })}>
        <SkipBack className="h-4 w-4" />
      </button>
      <button className={btn} title={replay.playing ? 'Pausa' : 'Reproducir'} onClick={() => setReplay(paneId, { playing: !replay.playing })}>
        {replay.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <button className={btn} title="Avanzar vela" disabled={replay.index >= total - 1} onClick={() => setReplay(paneId, { index: replay.index + 1, playing: false })}>
        <SkipForward className="h-4 w-4" />
      </button>
      <select
        value={replay.speed}
        onChange={(e) => setReplay(paneId, { speed: Number(e.target.value) })}
        className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 py-0.5"
      >
        {[0.5, 1, 2, 5, 10].map((s) => <option key={s} value={s}>{s}x</option>)}
      </select>
      <span className="px-2 font-mono text-[var(--muted)]">
        {candleTime ? formatDateTime(candleTime, tz) : ''} · {replay.index + 1}/{total}
      </span>
      <button className={btn} title="Elegir otra vela" onClick={() => setReplay(paneId, { mode: 'select', playing: false })}>
        <MousePointerClick className="h-4 w-4" />
      </button>
      <button className={btn} title="Salir del replay" onClick={exit}><X className="h-4 w-4" /></button>
    </div>
  );
}
