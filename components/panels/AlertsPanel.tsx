'use client';
import { useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { Bell, BellOff, Trash2, Plus } from 'lucide-react';
import type { CrossCondition, IndicatorAlert, PriceAlert } from '@/types';
import { alertsStore, alertLogStore, CONDITION_LABEL, requestNotificationPermission } from '@/hooks/alerts';
import { layoutStore, useAllScripts } from '@/hooks/stores';
import { indicatorResultsStore, lastPriceStore } from '@/hooks/ephemeral';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { formatPrice } from '@/utils/format';
import { uid } from '@/utils/id';
import Button from '@/components/ui/Button';

const field = 'w-full rounded-md border border-[var(--border)] bg-transparent px-2 py-1.5 text-[12px] focus:border-[var(--accent)]';
const label = 'mb-1 block text-[10px] uppercase tracking-wider text-[var(--muted)]';

function timeAgo(ms: number) {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return new Date(ms).toLocaleDateString('es-ES');
}

export default function AlertsPanel() {
  const alerts = alertsStore.use();
  const log = alertLogStore.use();
  const layout = layoutStore.use();
  const scripts = useAllScripts();
  const results = indicatorResultsStore.use();
  const prices = lastPriceStore.use();
  const symbols = useSymbols();
  const pane = layout.panes[layout.activePane];
  const [mode, setMode] = useState<'price' | 'indicator'>('price');

  // ── formulario de precio ──
  const [pSymbol, setPSymbol] = useState(pane.symbol);
  const [pCond, setPCond] = useState<CrossCondition>('cross');
  const [pPrice, setPPrice] = useState('');
  const [once, setOnce] = useState(true);
  const [note, setNote] = useState('');

  // ── formulario de indicador ──
  const [instId, setInstId] = useState<string>('');
  const [iCond, setICond] = useState<IndicatorAlert['condition']>('crossUp');
  const [plotA, setPlotA] = useState('');
  const [targetType, setTargetType] = useState<'plot' | 'value'>('plot');
  const [plotB, setPlotB] = useState('');
  const [value, setValue] = useState('');

  const inst = pane.indicators.find((i) => i.id === instId) ?? pane.indicators[0];
  const instResult = inst ? results[inst.id] : undefined;
  const plotTitles = [...new Set((instResult?.plots ?? []).map((p) => p.title))];
  const scriptName = (id?: string) => scripts.find((s) => s.id === id)?.name ?? 'Indicador';
  const isSignal = iCond === 'buy' || iCond === 'sell' || iCond === 'signal' || iCond === 'alert' || iCond === 'alertcondition';
  const condTitles = [...new Set((instResult?.alertConditions ?? []).map((c) => c.title))];
  const usesAlertCalls = (instResult?.alerts?.length ?? 0) > 0 || /\balert\(/.test(scripts.find((s) => s.id === inst?.scriptId)?.code ?? '');
  const [alertName, setAlertName] = useState('');

  const createPrice = () => {
    const price = Number(pPrice || prices[pSymbol]);
    if (!Number.isFinite(price) || price <= 0) return;
    requestNotificationPermission();
    const a: PriceAlert = { id: uid('al_'), kind: 'price', symbol: pSymbol, condition: pCond, price, once, active: true, note: note.trim(), createdAt: Date.now() };
    alertsStore.set((l) => [a, ...l]);
    setPPrice('');
    setNote('');
  };

  const createIndicator = () => {
    if (!inst) return;
    const a0 = plotA || plotTitles[0];
    if (!isSignal && !a0) return;
    const target: IndicatorAlert['target'] =
      targetType === 'value' ? { type: 'value', value: Number(value) || 0 } : { type: 'plot', plot: plotB || plotTitles.find((t) => t !== a0) || a0 };
    requestNotificationPermission();
    const a: IndicatorAlert = {
      id: uid('al_'), kind: 'indicator', paneId: pane.id, symbol: pane.symbol, timeframe: pane.timeframe, instanceId: inst.id,
      scriptName: scriptName(inst.scriptId), condition: iCond, plotA: a0 ?? '', target, once, active: true, note: note.trim(), createdAt: Date.now(),
      ...(iCond === 'alertcondition' ? { alertName: alertName || condTitles[0] || '' } : {}),
    };
    alertsStore.set((l) => [a, ...l]);
    setNote('');
  };

  const describe = (a: (typeof alerts)[number]) => {
    if (a.kind === 'price') return `${a.symbol} ${CONDITION_LABEL[a.condition]} ${formatPrice(a.price, findSymbol(symbols, a.symbol).precision)}`;
    if (a.condition === 'alertcondition') return `${a.scriptName}: ${a.alertName ?? ''} · ${a.symbol} ${a.timeframe}`;
    if (a.condition === 'buy' || a.condition === 'sell' || a.condition === 'signal' || a.condition === 'alert') return `${a.scriptName}: ${CONDITION_LABEL[a.condition]} · ${a.symbol} ${a.timeframe}`;
    const t = a.target.type === 'value' ? a.target.value : a.target.plot;
    return `${a.scriptName}: ${a.plotA} ${CONDITION_LABEL[a.condition]} ${t} · ${a.symbol} ${a.timeframe}`;
  };

  // Una alerta de indicador sólo se evalúa si su gráfico sigue mostrando ese símbolo/temporalidad/indicador
  const paused = (a: (typeof alerts)[number]) => {
    if (a.kind !== 'indicator') return false;
    const p = layout.panes.find((x) => x.id === a.paneId);
    return !p || p.symbol !== a.symbol || p.timeframe !== a.timeframe || !p.indicators.some((i) => i.id === a.instanceId);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto text-[12px]">
      <div className="space-y-2.5 border-b border-[var(--border)] p-3">
        <div className="grid grid-cols-2 gap-1 rounded-md bg-[var(--hover)] p-0.5">
          {(['price', 'indicator'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded py-1 ${mode === m ? 'bg-[var(--elev)] font-medium shadow-sm' : 'text-[var(--muted)]'}`}>
              {m === 'price' ? 'Precio' : 'Indicador'}
            </button>
          ))}
        </div>

        {mode === 'price' ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className={label}>Símbolo</span>
                <select className={field} value={pSymbol} onChange={(e) => setPSymbol(e.target.value)}>
                  {symbols.map((s) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
                </select>
              </label>
              <label>
                <span className={label}>Condición</span>
                <select className={field} value={pCond} onChange={(e) => setPCond(e.target.value as CrossCondition)}>
                  <option value="cross">Cruza</option>
                  <option value="crossUp">Cruza al alza</option>
                  <option value="crossDown">Cruza a la baja</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className={label}>Precio</span>
              <input className={`${field} tabular-nums`} value={pPrice} placeholder={prices[pSymbol] ? String(Number(prices[pSymbol].toFixed(symbols.find((x) => x.symbol === pSymbol)?.precision ?? 2))) : 'p. ej. 2700'} onChange={(e) => setPPrice(e.target.value)} />
            </label>
            <p className="text-[11px] text-[var(--muted)] [@media(pointer:coarse)]:hidden">Atajo: <kbd className="rounded bg-[var(--hover)] px-1">Alt</kbd>+<kbd className="rounded bg-[var(--hover)] px-1">A</kbd> sobre el gráfico crea una alerta al precio del cursor.</p>
          </>
        ) : pane.indicators.length === 0 ? (
          <p className="text-[var(--muted)]">Añade un indicador al gráfico activo ({pane.symbol} {pane.timeframe}) para crear alertas sobre él.</p>
        ) : (
          <>
            <label className="block">
              <span className={label}>Indicador ({pane.symbol} {pane.timeframe})</span>
              <select className={field} value={inst?.id} onChange={(e) => { setInstId(e.target.value); setPlotA(''); setPlotB(''); }}>
                {pane.indicators.map((i) => <option key={i.id} value={i.id}>{scriptName(i.scriptId)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={label}>Condición</span>
              <select className={field} value={iCond} onChange={(e) => { const v = e.target.value as IndicatorAlert['condition']; setICond(v); if (v === 'alert') setOnce(false); }}>
                <option value="crossUp">Cruce al alza</option>
                <option value="crossDown">Cruce a la baja</option>
                <option value="cross">Cualquier cruce</option>
                <option value="buy">Señal BUY del script</option>
                <option value="sell">Señal SELL del script</option>
                <option value="signal">Cualquier señal del script</option>
                {usesAlertCalls && <option value="alert">Cualquier llamada a alert() (avisos del script)</option>}
                {condTitles.length > 0 && <option value="alertcondition">Condición del script…</option>}
              </select>
            </label>
            {iCond === 'alertcondition' && (
              <select className={field} value={alertName || condTitles[0]} onChange={(e) => setAlertName(e.target.value)}>
                {condTitles.map((t) => <option key={t}>{t}</option>)}
              </select>
            )}
            {!isSignal && (
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className={label}>Serie</span>
                  <select className={field} value={plotA || plotTitles[0]} onChange={(e) => setPlotA(e.target.value)}>
                    {plotTitles.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label>
                  <span className={label}>Con</span>
                  <select className={field} value={targetType} onChange={(e) => setTargetType(e.target.value as 'plot' | 'value')}>
                    <option value="plot">Otra serie</option>
                    <option value="value">Un valor</option>
                  </select>
                </label>
                <label className="col-span-2">
                  {targetType === 'plot' ? (
                    <select className={field} value={plotB || plotTitles.find((t) => t !== (plotA || plotTitles[0])) || ''} onChange={(e) => setPlotB(e.target.value)}>
                      {plotTitles.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  ) : (
                    <input className={`${field} tabular-nums`} value={value} placeholder="p. ej. 70" onChange={(e) => setValue(e.target.value)} />
                  )}
                </label>
              </div>
            )}
            <p className="text-[11px] text-[var(--muted)]">
              {iCond === 'alert'
                ? 'Avisa con el texto que genera el script: al cierre de la vela o en cuanto ocurre, según cada aviso. Desmarca «Sólo una vez» para recibirlos todos.'
                : 'Se evalúa al cierre de cada vela (sin repintado).'}
            </p>
          </>
        )}

        <input className={field} value={note} placeholder="Nota (opcional)" onChange={(e) => setNote(e.target.value)} />
        <label className="flex items-center gap-2 text-[var(--muted)]">
          <input type="checkbox" checked={once} onChange={(e) => setOnce(e.target.checked)} className="accent-[var(--accent)]" />
          Sólo una vez (si no, cada vez que se cumpla)
        </label>
        <Button variant="primary" className="w-full" onClick={mode === 'price' ? createPrice : createIndicator} disabled={mode === 'indicator' && pane.indicators.length === 0}>
          <Plus className="h-3.5 w-3.5" /> Crear alerta
        </Button>
      </div>

      <div className="border-b border-[var(--border)] p-3">
        <div className={label}>Alertas ({alerts.length})</div>
        <div className="space-y-1">
          {alerts.map((a) => (
            <div key={a.id} className="group flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-[var(--hover)]">
              <button
                title={a.active ? 'Desactivar' : 'Activar'}
                onClick={() => alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, active: !x.active, lastBarTime: undefined } : x)))}
                className={a.active ? 'text-[var(--warn)]' : 'text-[var(--muted)]'}
              >
                {a.active ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={`truncate ${a.active ? '' : 'text-[var(--muted)]'}`}>{describe(a)}</div>
                <div className="text-[10px] text-[var(--muted)]">
                  {a.once ? 'Una vez' : 'Cada vez'}
                  {paused(a) && ' · en pausa (el gráfico ya no muestra este indicador)'}
                  {a.triggeredAt && ` · disparada ${timeAgo(a.triggeredAt)}`}
                  {a.note && ` · ${a.note}`}
                </div>
              </div>
              <button onClick={() => alertsStore.set((l) => l.filter((x) => x.id !== a.id))} className="text-[var(--muted)] opacity-0 hover:text-[var(--down)] group-hover:opacity-100" title="Eliminar">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {alerts.length === 0 && <EmptyState icon={BellOff} title="Sin alertas activas" hint="Crea una arriba y te avisaremos cuando el precio o tu indicador la cumplan." />}
        </div>
      </div>

      <div className="p-3">
        <div className="mb-1 flex items-center justify-between">
          <span className={label}>Registro</span>
          {log.length > 0 && <button onClick={() => alertLogStore.set([])} className="text-[10px] text-[var(--muted)] hover:text-[var(--text)]">Limpiar</button>}
        </div>
        <div className="space-y-1.5">
          {log.slice(0, 30).map((l) => (
            <div key={l.id} className="whitespace-pre-line text-[11px]">
              <span className="text-[var(--muted)]">{new Date(l.time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span> {l.message}
            </div>
          ))}
          {log.length === 0 && <p className="text-[var(--muted)]">Aún no se ha disparado ninguna alerta.</p>}
        </div>
      </div>
    </div>
  );
}
