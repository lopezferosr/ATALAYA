import type { IPrimitivePaneRenderer } from 'lightweight-charts';
import type { Candle } from '@/types';

export type DrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

/** Funciones de conversión de coordenadas que comparten primitivas e interacción */
export interface CoordConverter {
  /** En los dibujos: x de la vela que contiene ese tiempo (ver TimeMapper.timeToLogicalSnapped) */
  timeToX(t: number): number | null;
  /** x interpolada sin ajustar a la vela (trazos continuos como el pincel); por defecto = timeToX */
  timeToXRaw?(t: number): number | null;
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
