import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import type { Candle } from '@/types';

export type DrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

/** Funciones de conversión de coordenadas que comparten primitivas e interacción */
export interface CoordConverter {
  timeToX(t: number): number | null;
  priceToY(p: number): number | null;
  xToTime(x: number): number | null;
  yToPrice(y: number): number | null;
  width(): number;
  height(): number;
  precision: number;
  interval: number;
  /** índice lógico ⇄ tiempo para contar velas */
  timeToLogical(t: number): number | null;
  /** índice lógico → x */
  logicalToX(l: number): number | null;
  /** velas cargadas (para VWAP anclado y perfil de volumen) */
  candles(): Candle[];
}
