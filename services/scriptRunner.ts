import type { Candle, ScriptResult } from '@/types';
import { SCRIPT_WORKER_SOURCE } from './scriptWorkerSource';

const TIMEOUT_MS = 2500;

interface Job {
  jobId: number;
  code: string;
  candles: Candle[];
  params: Record<string, number | string | boolean>;
  resolve: (r: ScriptResult) => void;
}

const emptyResult = (error: string | null): ScriptResult => ({
  plots: [], markers: [], hlines: [], boxes: [], inputs: [], logs: [], error, durationMs: 0,
});

/**
 * Ejecuta scripts de usuario en un Web Worker aislado, en cola y con timeout.
 * Si un script se cuelga (bucle infinito), el worker se termina y se recrea.
 */
class ScriptRunner {
  private worker: Worker | null = null;
  private url: string | null = null;
  private queue: Job[] = [];
  private current: Job | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 1;

  run(code: string, candles: Candle[], params: Record<string, number | string | boolean>): Promise<ScriptResult> {
    if (typeof window === 'undefined') return Promise.resolve(emptyResult('Sin entorno de navegador'));
    return new Promise((resolve) => {
      this.queue.push({ jobId: this.nextId++, code, candles, params, resolve });
      this.pump();
    });
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    if (!this.url) {
      this.url = URL.createObjectURL(new Blob([SCRIPT_WORKER_SOURCE], { type: 'text/javascript' }));
    }
    const w = new Worker(this.url);
    w.onmessage = (ev: MessageEvent<{ jobId: number; result: ScriptResult }>) => {
      if (!this.current || ev.data.jobId !== this.current.jobId) return;
      this.finish(ev.data.result);
    };
    w.onerror = (ev) => {
      ev.preventDefault();
      if (this.current) this.finish(emptyResult(ev.message || 'Error en el worker'));
    };
    this.worker = w;
    return w;
  }

  private pump() {
    if (this.current || this.queue.length === 0) return;
    const job = this.queue.shift()!;
    this.current = job;
    const c = job.candles;
    const data = {
      time: c.map((x) => x.time),
      open: c.map((x) => x.open),
      high: c.map((x) => x.high),
      low: c.map((x) => x.low),
      close: c.map((x) => x.close),
      volume: c.map((x) => x.volume),
    };
    this.ensureWorker().postMessage({ jobId: job.jobId, code: job.code, data, params: job.params });
    this.timer = setTimeout(() => {
      // Script colgado: matamos el worker
      this.worker?.terminate();
      this.worker = null;
      this.finish(emptyResult(`Tiempo de ejecución excedido (${TIMEOUT_MS} ms). ¿Bucle infinito?`));
    }, TIMEOUT_MS);
  }

  private finish(result: ScriptResult) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const job = this.current;
    this.current = null;
    job?.resolve(result);
    this.pump();
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.queue.forEach((j) => j.resolve(emptyResult('Cancelado')));
    this.queue = [];
  }
}

export const scriptRunner = new ScriptRunner();
