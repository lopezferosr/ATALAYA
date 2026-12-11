# Atalaya · Plataforma personal de análisis técnico

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Lucide · **lightweight-charts v5.4**

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # compilación de producción (sin errores de tipos ni lint)
```

## Qué incluye

| Módulo | Dónde |
| --- | --- |
| Gráfico (velas, velas huecas, barras OHLC, línea, área), paneles inferiores, cuenta atrás de cierre | `components/chart/ChartPane.tsx`, `components/chart/primitives/` |
| Ajustes visuales con pestañas + 4 temas rápidos (Dark, AMOLED, Light, Midnight Blue) | `components/settings/SettingsModal.tsx` |
| Pine Editor (JS en Web Worker aislado, timeout 2,5 s, 3 plantillas) | `components/pine/`, `services/scriptRunner.ts`, `services/scriptWorkerSource.ts`, `utils/scriptTemplates.ts` |
| Leyenda de indicadores (ojo / engranaje / papelera) | `components/chart/ChartLegend.tsx` |
| Dibujo: tendencia, rayo, horizontal, rectángulo, Fibonacci, largo/corto con R:R, regla, imán, candado, limpiar | `components/layout/DrawingToolbar.tsx`, `hooks/useDrawingInteraction.ts`, `components/chart/primitives/drawingGeometry.ts` |
| Multigráfico 1 / 2V / 2H / 4 con sincronización de crosshair y símbolo | `components/chart/ChartGrid.tsx`, `utils/crosshairBus.ts` |
| Replay de barras | `components/chart/ReplayBar.tsx` |
| Datos: Binance REST+WS, Twelve Data (API key), generador realista | `services/marketData.ts` |
| Watchlist y simulador de riesgo con registro de operaciones | `components/panels/` |

Todo se guarda en `localStorage` (claves `atalaya:*`): ajustes, layout, indicadores por gráfico, scripts, dibujos (por símbolo), símbolos personalizados, watchlist y simulador.

## API de scripts

```js
const len = input('Periodo', 20);           // editable desde el engranaje
const ma = ta.ema(close, len);
plot(ma, { title: 'EMA', color: '#2962ff' });                 // gráfico principal
plot(ta.rsi(close, 14), { title: 'RSI', pane: 'osc' });       // panel inferior
hline(70, { pane: 'osc', color: '#ef5350', style: 'dashed' });
buy(i, 'BUY'); sell(i, 'SELL');                               // flechas sobre las velas
marker(i, { position: 'above', shape: 'circle', color: '#ff9800', text: 'X' });
box({ from: i0, to: i1, top, bottom, color, fill, label, extend: true });
```

Datos: `candles, time, open, high, low, close, volume, hl2, hlc3, bar_count`.
TA: `sma ema rma wma stdev highest lowest change rsi atr tr macd bb vwap crossover crossunder`.
Pulsa **API** en el editor para ver la referencia completa.

**Aislamiento:** el código se ejecuta en un Web Worker creado desde un Blob (sin DOM, `localStorage` ni cookies de la página), con `fetch`, `WebSocket`, `importScripts`, `postMessage`, etc. sombreados, y el hilo principal mata el worker si tarda más de 2,5 s. Un script que excede el tiempo no se vuelve a ejecutar en cada tick hasta que cambies su código o parámetros.

## Datos de mercado

- **Cripto (Binance):** 1000 velas por REST + WebSocket `kline` en vivo y `miniTicker` para la watchlist. Si Binance no responde (por ejemplo, bloqueo geográfico), el gráfico cae al generador sintético y muestra un aviso.
- **XAUUSD / EURUSD / NAS100:** sin API key, generador OHLCV realista (random walk con clustering de volatilidad, estacionalidad intradía y precio vivo compartido entre gráficos). Con API key de Twelve Data (Ajustes → Datos) usa `time_series` y sondea `/price` cada 15 s (3m, 6h y 12h se agregan desde 1m/1h/4h).

## Atajos

- `Esc`: cancelar dibujo / volver al cursor · `Supr`/`Retroceso`: borrar dibujo seleccionado
- `Ctrl/Cmd + S` en el editor: guardar
- Arrastra el borde superior del Pine Editor para cambiar su altura
