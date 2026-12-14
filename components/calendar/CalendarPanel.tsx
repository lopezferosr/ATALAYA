'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { layoutStore, settingsStore } from '@/hooks/stores';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { IMPACT_COLOR, IMPACT_LABEL, calendarPrefsStore, calendarStore, currenciesFor, passesImpact, reloadCalendar } from '@/hooks/calendar';
import type { CalendarPrefs } from '@/hooks/calendar';

/** Agenda económica: eventos por día con impacto, previsión y anterior */
export default function CalendarPanel() {
  const { events, loading, error } = calendarStore.use();
  const prefs = calendarPrefsStore.use();
  const tz = settingsStore.use().timezone;
  const layout = layoutStore.use();
  const symbols = useSymbols();
  const sym = findSymbol(symbols, layout.panes[layout.activePane].symbol);
  const cur = currenciesFor(sym);
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 60_000);
    return () => clearInterval(t);
  }, []);

  const set = (p: Partial<CalendarPrefs>) => calendarPrefsStore.set({ ...calendarPrefsStore.get(), ...p });
  const list = events.filter((e) => passesImpact(e, prefs.minImpact) && (!prefs.onlyRelevant || cur.includes(e.currency)));
  const day = new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'short' });
  const hour = new Intl.DateTimeFormat('es-ES', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
  const groups: { label: string; items: typeof list }[] = [];
  for (const e of list) {
    const label = day.format(e.time * 1000);
    const g = groups[groups.length - 1];
    if (g?.label === label) g.items.push(e);
    else groups.push({ label, items: [e] });
  }
  const nextId = list.find((e) => e.time >= now)?.id;

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="space-y-2 border-b border-[var(--border)] p-3">
        <div className="flex items-center gap-1.5">
          {(['high', 'medium', 'low'] as const).map((m) => (
            <button
              key={m}
              onClick={() => set({ minImpact: m })}
              className={`rounded-full px-2.5 py-0.5 text-[11px] ${prefs.minImpact === m ? 'bg-[var(--accent)] text-white' : 'bg-[var(--hover)] text-[var(--muted)]'}`}
            >
              {m === 'high' ? 'Alto' : m === 'medium' ? 'Medio+' : 'Todos'}
            </button>
          ))}
          <button onClick={() => reloadCalendar()} title="Actualizar" className="ml-auto rounded p-1 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <input type="checkbox" checked={prefs.onlyRelevant} onChange={(e) => set({ onlyRelevant: e.target.checked })} className="accent-[var(--accent)]" />
          Sólo {cur.join(' y ')} ({sym.symbol})
        </label>
        <label className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <input type="checkbox" checked={prefs.showOnChart} onChange={(e) => set({ showOnChart: e.target.checked })} className="accent-[var(--accent)]" />
          Marcar en el gráfico
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && events.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-[11px] text-[var(--muted)]">
            <CalendarDays className="h-5 w-5" />
            <p className="text-[var(--text)]">No se pudo cargar la agenda</p>
            <p>{error}</p>
            <button onClick={() => reloadCalendar()} disabled={loading} className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-[var(--hover)] px-3 py-1.5 text-[var(--text)] hover:bg-[var(--border)] disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Reintentar
            </button>
          </div>
        )}
        {loading && events.length === 0 && !error && (
          <div className="space-y-2 p-3" aria-busy="true" aria-label="Cargando agenda">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-9 rounded-md" />)}
          </div>
        )}
        {!error && !loading && list.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-[11px] text-[var(--muted)]">
            <CalendarDays className="h-5 w-5" /> Sin eventos con estos filtros esta semana.
          </div>
        )}
        {groups.map((g) => (
          <div key={g.label}>
            <div className="sticky top-0 bg-[var(--panel)] px-3 pb-1 pt-2.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">{g.label}</div>
            {g.items.map((e) => {
              const past = e.time < now;
              return (
                <div key={e.id} className={`flex gap-2 px-3 py-1.5 ${past ? 'opacity-45' : ''} ${e.id === nextId ? 'bg-[var(--hover)]' : ''}`}>
                  <span className="w-10 shrink-0 tabular-nums text-[11px] text-[var(--muted)]">{hour.format(e.time * 1000)}</span>
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: IMPACT_COLOR[e.impact] }} title={`Impacto ${IMPACT_LABEL[e.impact].toLowerCase()}`} />
                  <div className="min-w-0 flex-1">
                    <div className="leading-snug"><b className="font-semibold">{e.currency}</b> {e.title}</div>
                    {(e.forecast || e.previous) && (
                      <div className="tabular-nums text-[10.5px] text-[var(--muted)]">
                        {e.forecast && <>Prev. {e.forecast}</>}{e.forecast && e.previous && ' · '}{e.previous && <>Ant. {e.previous}</>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="border-t border-[var(--border)] px-3 py-1.5 text-[10px] text-[var(--muted)]">Fuente: Forex Factory · hora en {tz}</p>
    </div>
  );
}
