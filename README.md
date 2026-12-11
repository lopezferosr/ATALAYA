# Atalaya · Plataforma personal de análisis técnico

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Lucide · **lightweight-charts v5.4**

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # compilación de producción (sin errores de tipos ni lint)
```

## App en el móvil (PWA)

Atalaya se instala como app desde el navegador, sin tiendas:

- **Android (Chrome, Edge, Samsung Internet)**: aparece un aviso «Instala Atalaya» con el botón **Instalar** (o menú ⋮ → *Instalar aplicación*). Queda con su icono en el cajón de apps y se abre a pantalla completa.
- **iPhone / iPad (Safari)**: botón **Compartir** → **Añadir a pantalla de inicio**. El aviso lo explica.
- **Escritorio (Chrome / Edge)**: icono de descarga en la barra superior o el icono de instalar de la barra de direcciones; se abre en su propia ventana.

### Interfaz móvil

En pantallas estrechas (< 640 px) o bajas (< 500 px, móvil en horizontal) la interfaz cambia sola:

- **Sin zoom de página**: el pellizco y el doble toque no amplían la web (viewport `maximum-scale=1`, `touch-action` y `gesturestart` bloqueado en iOS); con dos dedos sobre el gráfico se hace zoom **del gráfico**. Los campos usan letra de 16 px para que iOS no haga zoom al escribir.
- **Barra superior compacta**: símbolo, temporalidad, indicadores, cuenta y **⋯ Más** (tipo de gráfico, replay, probador, diario, editor, plantillas, diseño, ajustes, instalar; en horizontal también los paneles).
- **Barra inferior** (vertical): Gráfico · Lista · Alertas · Agenda · Riesgo; cada panel ocupa toda la pantalla y al elegir un símbolo de la lista se vuelve al gráfico.
- **Dibujo plegado** en un botón flotante; la hoja de herramientas se cierra al elegir una.
- Menús como **hojas inferiores**, ventanas y editor **a pantalla completa**, botones de **44 px**, zonas seguras (muesca y barra de gestos) respetadas.
- El estado de paneles y editor no se sincroniza con la nube: cada dispositivo abre a su manera.

Variantes de Tailwind `phone:` y `compact:` en `app/globals.css`; hooks `usePhone` / `useCompact` en `hooks/useMedia.ts`.

Detalles: `app/manifest.ts` (nombre, iconos normales y *maskable*, capturas para el diálogo de instalación), `public/sw.js` (service worker: la app abre sin conexión; los datos de mercado y `/api/*` nunca se cachean), `components/pwa/` (registro, aviso de instalación y color de la barra de estado según el tema). El service worker sólo se registra en producción. Los iconos salen de `app/icon.svg`.

## Qué incluye

| Módulo | Dónde |
| --- | --- |
| Gráfico (velas, velas huecas, barras OHLC, línea, área), paneles inferiores, cuenta atrás de cierre | `components/chart/ChartPane.tsx`, `components/chart/primitives/` |
| Ajustes visuales con pestañas + 5 temas rápidos (Minimal por defecto, Dark, AMOLED, Light, Midnight Blue) | `components/settings/SettingsModal.tsx` |
| Pine Editor con CodeMirror 6 (resaltado, autocompletado de la API y `ta.*`), JS en Web Worker aislado, timeout 2,5 s, 3 plantillas | `components/pine/`, `services/scriptRunner.ts`, `services/scriptWorkerSource.ts`, `utils/scriptTemplates.ts` |
| Leyenda de indicadores (ojo / engranaje / papelera) | `components/chart/ChartLegend.tsx` |
| Dibujo con ratón o táctil (móvil/tablet), agrupado como en TradingView: tendencia, flecha, rayo, horizontal, canal paralelo, rectángulo, pincel, texto, Fibonacci (retroceso y extensión de 3 puntos), largo/corto con R:R, regla, VWAP anclado, perfil de volumen de rango fijo, imán, candado, limpiar | `components/layout/DrawingToolbar.tsx`, `hooks/useDrawingInteraction.ts`, `components/chart/primitives/drawingGeometry.ts` |
| Multigráfico 1 / 2V / 2H / 4 con sincronización de crosshair y símbolo | `components/chart/ChartGrid.tsx`, `utils/crosshairBus.ts` |
| Replay de barras | `components/chart/ReplayBar.tsx` |
| Datos: Binance REST+WS (cripto) · `/api/market` con Twelve Data o Yahoo (Forex/metales) · generador de respaldo | `config/symbols.ts`, `services/marketData.ts`, `app/api/market/route.ts`, `services/marketServer.ts` |
| Watchlist y simulador de riesgo con registro de operaciones | `components/panels/` |
| Alertas de precio y de indicador (cruces de series, de un valor o señales BUY/SELL del script), con aviso, sonido y notificación del navegador | `hooks/alerts.ts`, `components/alerts/`, `components/panels/AlertsPanel.tsx` |
| Cuenta opcional con sincronización en la nube (Supabase): inicio de sesión por email, datos en todos tus dispositivos | `services/cloudSync.ts`, `components/account/`, guía en [`docs/cuenta-y-nube.md`](docs/cuenta-y-nube.md) |

Todo se guarda en `localStorage` (claves `atalaya:*`): ajustes, layout, indicadores por gráfico, scripts, dibujos (por símbolo), símbolos personalizados, watchlist y simulador.

## Indicadores integrados

Botón **Indicadores** de la barra superior (con buscador): SMA, EMA, VWAP de sesión con bandas, Supertrend, Bandas de Bollinger, Canal de Donchian, ATR, MACD, RSI, Estocástico, Volumen y Perfil de volumen (POC y área de valor, anclado a la derecha). Se añaden con un clic y sus parámetros se cambian con el engranaje de la leyenda.

Son scripts normales del mismo motor (`utils/builtinIndicators.ts`), de sólo lectura y siempre en su última versión; el icono de copiar los duplica como script propio y los abre en el Pine Editor.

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

## Temporalidades

Integradas: 1m 3m 5m 15m 30m · 1h 2h 4h 6h 12h · 1D 1W 1M. En el desplegable de temporalidades, **Crear temporalidad personalizada** admite cualquier «N + unidad» (minutos hasta 1440, horas hasta 168, días hasta 365, semanas hasta 52, meses hasta 12): 2m, 7m, 45m, 8h, 3D, 2W, 3M… Se guardan en `localStorage` (`atalaya:ui`), se pueden fijar con la estrella o borrar con la ✕. 60m se guarda como 1h, 24h como 1D y 7D como 1W.

Si el proveedor no tiene ese intervalo, se construye agregando la mayor temporalidad nativa que lo divida (`pickBase` en `utils/timeframes.ts`):

- Binance (nativos 1m 3m 5m 15m 30m 1h 2h 4h 6h 8h 12h 1d 3d 1w 1M): pagina hasta 6 000 velas base hacia atrás y agrega; en vivo se suscribe al kline de la base y recompone la vela del bloque actual.
- Twelve Data (1min 5min 15min 30min 1h 2h 4h 1day 1week 1month) y Yahoo (1m 5m 15m 30m 60m 1d 1wk 1mo): agregación en el servidor.
- Generador sintético: genera directamente en la temporalidad pedida.

Alineación: intradía anclado al inicio del día UTC (como TradingView, la última vela del día puede ser más corta en 7m o 5h), días desde el epoch, semanas desde el lunes y meses por calendario.

## Datos de mercado

Registro de símbolos en `config/symbols.ts`:

- **CRYPTO** (BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT, XRPUSDT) → Binance directo desde el navegador: 1000 velas por `GET /api/v3/klines` y WebSocket público `wss://stream.binance.com:9443/ws/<symbol>@kline_<interval>` (6h → `6h` nativo). Watchlist con `@miniTicker`.
- **FOREX & METALS** (XAUUSD, XAGUSD, EURUSD, GBPUSD, USDJPY, NAS100) → `GET /api/market` (`app/api/market/route.ts` + `services/marketServer.ts`):
  - **Con API key de Twelve Data** (Configuración → Proveedores de Datos, enviada en el header `x-twelvedata-key`; o `TWELVEDATA_API_KEY` en `.env.local`): `time_series` con XAU/USD, EUR/USD… 3m, 6h y 12h se construyen agregando 1m, 1h y 4h por tiempo UTC (6h = 00-06, 06-12, 12-18, 18-24). Precio en vivo por sondeo de `/price` (intervalo configurable, 10 s por defecto) con caché compartida en el servidor.
  - **Sin API key, oro y plata spot**: precio spot real del feed público de Swissquote (`forex-data-feed.swissquote.com`, media de bid/ask), con respaldo en `api.gold-api.com`. El historial son las velas de los futuros (`GC=F`, `SI=F`) desplazadas por la base spot − futuro, para que gráfico y precio vivo cuadren. El indicador muestra «XAUUSD Live · Spot».
  - **Sin API key, resto** (o si Twelve Data falla o se agotan los créditos): Yahoo Finance chart v8 (XAUUSD → `GC=F`, XAGUSD → `SI=F`, EURUSD → `EURUSD=X`, USDJPY → `JPY=X`, NAS100 → `^NDX`) más un simulador ligero de ticks (1/s) que oscila alrededor del último precio real y converge a él. Con el mercado cerrado no se simula nada.
  - Si todo falla, el gráfico usa el generador sintético y lo avisa.
- Indicador de conexión en la barra superior: «Binance Live», «XAUUSD Live · Twelve Data», «XAUUSD Live · Yahoo Feed», «mercado cerrado» o «Datos sintéticos».
- La watchlist de Forex usa Yahoo por defecto aunque haya API key, para no gastar créditos de Twelve Data (desactivable en Ajustes).

Nota: las velas históricas del oro sin key son las del futuro ajustadas por la base actual, así que su forma es la del futuro; el último precio sí es spot. Para historial spot exacto usa Twelve Data.

Para pruebas sin red, `YAHOO_CHART_BASE_URL`, `TWELVEDATA_BASE_URL`, `SWISSQUOTE_BASE_URL` y `GOLDAPI_BASE_URL` permiten apuntar el endpoint a un servidor simulado.

## Probador de estrategias y diario

- **Probador de estrategias** (icono de matraz): ejecuta un script que use `buy(i)` / `sell(i)` sobre las velas del gráfico activo. Compra abre largo o cierra corto y venta cierra largo o abre corto. Opciones: capital, tamaño %, comisión, dirección, stop/objetivo % y ejecución en la apertura siguiente o en el cierre. Resultados: beneficio, % acierto, profit factor, drawdown máximo, curva de capital frente a comprar y mantener y lista de operaciones (`services/backtest.ts`).
- **Diario de operaciones** (icono de libreta, o «Diario» en Riesgo): cada operación cerrada del simulador entra sola con captura del gráfico. Se pueden añadir entradas a mano, con setup, notas, etiquetas y valoración, y ver estadísticas (% acierto, R medio, profit factor, rachas). Las capturas se guardan en IndexedDB y el resto en `localStorage` (`atalaya:journal`).

## Atajos

- **Clic en la escala de precios** (o toque en móvil) o `Alt + R`: restablecer el gráfico (autoescala + vista por defecto de las últimas velas)
- `Alt + A` sobre el gráfico: crear alerta al precio del cursor
- `Esc`: cancelar dibujo / volver al cursor · `Supr`/`Retroceso`: borrar dibujo seleccionado
- `Ctrl/Cmd + S` en el editor: guardar
- Arrastra el borde superior del Pine Editor para cambiar su altura

## Plantillas, copia de seguridad y agenda

- **Plantillas**: botón de plantillas en la barra superior. Guarda los indicadores del gráfico activo (y, si quieres, el estilo de velas) y aplícalos a cualquier otro gráfico con un clic.
- **Copia de seguridad**: Ajustes → Copia de seguridad. Exporta todo (dibujos, indicadores, scripts, alertas, diario, plantillas, ajustes) a un `.json` y vuelve a importarlo en otro navegador. La API key de Twelve Data no se incluye salvo que lo marques.
- **Agenda económica**: pestaña «Agenda» del panel derecho, con las noticias de esta semana y la siguiente (Forex Factory vía `nfs.faireconomy.media`, caché de 30 min en `/api/calendar`). Puedes filtrar por impacto y por las divisas del símbolo, y ver las noticias como líneas verticales en el gráfico. `CALENDAR_BASE_URL` permite apuntar a otra fuente con el mismo formato.
