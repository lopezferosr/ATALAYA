'use client';
import { createPersistentStore } from '@/utils/persistentStore';
import { createStore } from '@/utils/store';
import { uid } from '@/utils/id';
import type { Alert, AlertLogEntry, IndicatorAlert, ScriptResult } from '@/types';

export const alertsStore = createPersistentStore<Alert[]>('atalaya:alerts', [], (s, d) => (Array.isArray(s) ? (s as Alert[]) : d));
export const alertLogStore = createPersistentStore<AlertLogEntry[]>('atalaya:alertLog', [], (s, d) => (Array.isArray(s) ? (s as AlertLogEntry[]) : d));

export interface Toast {
  id: string;
  title: string;
  body: string;
}
export const toastStore = createStore<Toast[]>([]);

export function pushToast(title: string, body: string) {
  const t = { id: uid('toast_'), title, body };
  toastStore.set((l) => [...l.slice(-4), t]);
  setTimeout(() => toastStore.set((l) => l.filter((x) => x.id !== t.id)), 9000);
}

let audioCtx: AudioContext | null = null;
function beep() {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    [0, 0.18].forEach((delay, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = i === 0 ? 880 : 1175;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + delay);
      o.stop(ctx.currentTime + delay + 0.18);
    });
  } catch {
    /* audio no disponible */
  }
}

/** Pide permiso de notificaciones del navegador (llamar desde un gesto del usuario) */
export function requestNotificationPermission() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

/** Dispara una alerta: toast + sonido + notificación del sistema + registro */
export function fireAlert(alert: Alert, message: string, barTime?: number) {
  const title = `🔔 ${alert.symbol}`;
  pushToast(title, message);
  beep();
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    try {
      new Notification(title, { body: message, tag: alert.id });
    } catch {
      /* algunos navegadores móviles no permiten new Notification */
    }
  }
  alertLogStore.set((l) => [{ id: uid('log_'), alertId: alert.id, message, time: Date.now() }, ...l].slice(0, 100));
  alertsStore.set((list) =>
    list.map((a) =>
      a.id === alert.id
        ? { ...a, triggeredAt: Date.now(), active: a.once ? false : a.active, ...(barTime !== undefined ? { lastBarTime: barTime } : {}) }
        : a,
    ),
  );
}

export const CONDITION_LABEL: Record<string, string> = {
  crossUp: 'cruza al alza',
  crossDown: 'cruza a la baja',
  cross: 'cruza',
  buy: 'señal BUY',
  sell: 'señal SELL',
  signal: 'cualquier señal',
  alert: 'cualquier llamada a alert()',
  alertcondition: 'condición',
};

export function crossed(cond: 'crossUp' | 'crossDown' | 'cross', a0: number, a1: number, b0: number, b1: number): boolean {
  const up = a1 <= b1 && a0 > b0;
  const down = a1 >= b1 && a0 < b0;
  return cond === 'crossUp' ? up : cond === 'crossDown' ? down : up || down;
}

/**
 * Evalúa alertas de indicador sobre la última vela CERRADA (como «una vez por
 * cierre de vela» en TradingView), evitando señales que repintan en la vela viva.
 */
export function evaluateIndicatorAlerts(paneId: string, symbol: string, timeframe: string, results: Record<string, { result: ScriptResult; times: number[] }>) {
  const alerts = alertsStore.get().filter(
    (a): a is IndicatorAlert => a.kind === 'indicator' && a.active && a.paneId === paneId && a.symbol === symbol && a.timeframe === timeframe,
  );
  for (const a of alerts) {
    const r = results[a.instanceId];
    if (!r || r.result.error) continue;
    const n = r.times.length;
    const i = n - 2;
    if (i < 1) continue;
    const barTime = r.times[i];
    if (a.condition === 'alert') {
      if (a.lastBarTime === undefined) {
        alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: barTime, lastLiveBarTime: barTime } : x)));
      } else {
        evaluateAlertCalls(a, r.result, r.times, symbol, timeframe);
      }
      continue;
    }
    if (a.lastBarTime === barTime) continue;
    if (a.lastBarTime === undefined) {
      // primera evaluación: memorizamos la vela para no disparar con datos antiguos
      alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: barTime } : x)));
      continue;
    }
    if (a.condition === 'alertcondition') {
      const c = r.result.alertConditions?.find((x) => x.title === a.alertName);
      if (c?.hits.includes(barTime)) fireAlert(a, `${a.scriptName}: ${c.message || c.title} (${symbol} ${timeframe})${a.note ? ` · ${a.note}` : ''}`, barTime);
      else alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: barTime } : x)));
      continue;
    }
    if (a.condition === 'buy' || a.condition === 'sell' || a.condition === 'signal') {
      const m = r.result.markers.find(
        (mk) => mk.index === i && (a.condition === 'signal' || (a.condition === 'buy' ? mk.position === 'below' : mk.position === 'above')),
      );
      if (m) fireAlert(a, `${a.scriptName}: ${m.text || (m.position === 'below' ? 'BUY' : 'SELL')} en ${symbol} ${timeframe}${a.note ? ` · ${a.note}` : ''}`, barTime);
      else alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: barTime } : x)));
      continue;
    }
    const pa = r.result.plots.find((p) => p.title === a.plotA);
    if (!pa) continue;
    const a0 = pa.data[i];
    const a1 = pa.data[i - 1];
    let b0: number | null;
    let b1: number | null;
    let targetLabel: string;
    if (a.target.type === 'value') {
      b0 = b1 = a.target.value;
      targetLabel = String(a.target.value);
    } else {
      const title = a.target.plot;
      const pb = r.result.plots.find((p) => p.title === title);
      b0 = pb?.data[i] ?? null;
      b1 = pb?.data[i - 1] ?? null;
      targetLabel = title;
    }
    if (a0 == null || a1 == null || b0 == null || b1 == null) continue;
    if (crossed(a.condition, a0, a1, b0, b1)) {
      fireAlert(a, `${a.scriptName}: ${a.plotA} ${CONDITION_LABEL[a.condition]} ${targetLabel} (${symbol} ${timeframe})${a.note ? ` · ${a.note}` : ''}`, barTime);
    } else {
      alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: barTime } : x)));
    }
  }
}

/**
 * «Cualquier llamada a alert()», como en TradingView:
 * - freq 'close': se avisa una vez cuando cierra la vela en la que se llamó.
 * - freq 'bar': se avisa en cuanto ocurre (vela viva), una vez por vela.
 */
function evaluateAlertCalls(a: IndicatorAlert, result: ScriptResult, times: number[], symbol: string, timeframe: string) {
  const n = times.length;
  const closedTime = times[n - 2];
  const liveTime = times[n - 1];
  const calls = result.alerts ?? [];
  const lastClose = a.lastBarTime ?? 0;
  const lastLive = a.lastLiveBarTime ?? 0;
  const msgs: string[] = [];
  let newClose = lastClose;
  let newLive = lastLive;
  // al cierre: llamadas 'close' de la última vela cerrada
  if (closedTime > lastClose) {
    calls.filter((c) => c.freq === 'close' && c.time === closedTime).forEach((c) => msgs.push(c.message));
    newClose = closedTime;
  }
  // en cuanto ocurre: la primera llamada 'bar' de una vela que aún no avisó
  const live = calls.filter((c) => c.freq === 'bar' && c.time > lastLive && (c.time === liveTime || c.time === closedTime));
  if (live.length > 0) {
    const t = Math.max(...live.map((c) => c.time));
    live.filter((c) => c.time === t).forEach((c) => msgs.push(c.message));
    newLive = t;
  }
  if (msgs.length > 0) {
    const text = [...new Set(msgs)].join('\n');
    fireAlert(a, `${a.scriptName} · ${symbol} ${timeframe}\n${text}${a.note ? `\n${a.note}` : ''}`);
  }
  if (newClose !== lastClose || newLive !== lastLive) {
    alertsStore.set((l) => l.map((x) => (x.id === a.id ? { ...x, lastBarTime: newClose, lastLiveBarTime: newLive } : x)));
  }
}
