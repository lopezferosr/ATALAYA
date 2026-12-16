'use client';
import { useEffect, useState } from 'react';
import { friendlyError } from '@/utils/friendlyError';
import type { ReactNode } from 'react';
import type { ChartSettings, ChartType, LineStyleName, TimezoneId } from '@/types';
import { settingsStore } from '@/hooks/stores';
import { feedHeaders } from '@/services/marketData';
import { DEFAULT_SETTINGS, THEME_PRESETS } from '@/utils/defaults';
import { ATALAYA_DARK, ATALAYA_LIGHT, LOOK_KEYS, systemPrefersDark } from '@/utils/theme';
import BackupTab from './BackupTab';
import Modal from '@/components/ui/Modal';
import ColorField from '@/components/ui/ColorField';
import Button from '@/components/ui/Button';

type Tab = 'candles' | 'canvas' | 'scale' | 'themes' | 'data' | 'backup';
const TABS: { id: Tab; label: string }[] = [
  { id: 'themes', label: 'Apariencia' },
  { id: 'candles', label: 'Velas' },
  { id: 'canvas', label: 'Lienzo / Fondo' },
  { id: 'scale', label: 'Crosshair y Escala' },
  { id: 'data', label: 'Proveedores de Datos' },
  { id: 'backup', label: 'Copia de seguridad' },
];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="text-[var(--muted)]">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}

const selectCls = 'rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs';

export default function SettingsModal({ onClose }: { onClose: () => void }) {
  const s = settingsStore.use();
  const [tab, setTab] = useState<Tab>('themes');
  // Cambios en tiempo real: cada cambio se aplica y se guarda al instante
  // Tocar un color o un fondo a mano fija la apariencia (deja de seguir al sistema)
  const set = (patch: Partial<ChartSettings>) => {
    const manual = !('autoAppearance' in patch) && LOOK_KEYS.some((k) => k in patch && k !== 'crosshairStyle');
    settingsStore.set({ ...settingsStore.get(), ...patch, ...(manual ? { autoAppearance: false } : {}) });
  };
  const mode = s.autoAppearance ? 'auto' : s.bgColor === ATALAYA_LIGHT.bgColor && s.upColor === ATALAYA_LIGHT.upColor ? 'light' : s.bgColor === ATALAYA_DARK.bgColor && s.upColor === ATALAYA_DARK.upColor ? 'dark' : null;

  return (
    <Modal
      title="Configuración del gráfico"
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => settingsStore.set({ ...DEFAULT_SETTINGS, twelveDataApiKey: s.twelveDataApiKey, oandaToken: s.oandaToken, oandaEnv: s.oandaEnv, capitalKey: s.capitalKey, capitalLogin: s.capitalLogin, capitalPassword: s.capitalPassword, capitalEnv: s.capitalEnv })}>
            Restablecer valores
          </Button>
          <Button variant="primary" onClick={onClose}>Listo</Button>
        </>
      }
    >
      <div className="flex min-h-[420px] compact:min-h-0 compact:flex-col">
        <nav className="w-44 shrink-0 border-r border-[var(--border)] p-2 compact:no-scrollbar compact:flex compact:w-full compact:gap-1 compact:overflow-x-auto compact:border-b compact:border-r-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`block w-full rounded px-3 py-2 text-left text-xs compact:w-auto compact:shrink-0 compact:whitespace-nowrap compact:py-3 ${tab === t.id ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'hover:bg-[var(--hover)]'}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="flex-1 overflow-y-auto p-4 compact:overflow-visible">
          {tab === 'candles' && (
            <div>
              <Row label="Tipo de gráfico">
                <select className={selectCls} value={s.chartType} onChange={(e) => set({ chartType: e.target.value as ChartType })}>
                  <option value="candles">Velas japonesas</option>
                  <option value="hollow">Velas huecas</option>
                  <option value="bars">Barras OHLC</option>
                  <option value="line">Línea</option>
                  <option value="area">Área</option>
                </select>
              </Row>
              <ColorField label="Cuerpo alcista" value={s.upColor} onChange={(v) => set({ upColor: v })} />
              <ColorField label="Cuerpo bajista" value={s.downColor} onChange={(v) => set({ downColor: v })} />
              <ColorField label="Mecha alcista" value={s.wickUpColor} onChange={(v) => set({ wickUpColor: v })} />
              <ColorField label="Mecha bajista" value={s.wickDownColor} onChange={(v) => set({ wickDownColor: v })} />
              <ColorField label="Borde alcista" value={s.borderUpColor} onChange={(v) => set({ borderUpColor: v })} />
              <ColorField label="Borde bajista" value={s.borderDownColor} onChange={(v) => set({ borderDownColor: v })} />
              <ColorField label="Color línea / área" value={s.lineColor} onChange={(v) => set({ lineColor: v })} />
            </div>
          )}
          {tab === 'canvas' && (
            <div>
              <Row label="Fondo">
                <select className={selectCls} value={s.bgMode} onChange={(e) => set({ bgMode: e.target.value as 'solid' | 'gradient' })}>
                  <option value="solid">Sólido</option>
                  <option value="gradient">Degradado vertical</option>
                </select>
              </Row>
              {s.bgMode === 'solid' ? (
                <ColorField label="Color de fondo" value={s.bgColor} onChange={(v) => set({ bgColor: v })} />
              ) : (
                <>
                  <ColorField label="Color superior" value={s.bgTopColor} onChange={(v) => set({ bgTopColor: v })} />
                  <ColorField label="Color inferior" value={s.bgBottomColor} onChange={(v) => set({ bgBottomColor: v })} />
                </>
              )}
              <Row label="Cuadrícula vertical"><Toggle checked={s.vertGridVisible} onChange={(v) => set({ vertGridVisible: v })} /></Row>
              {s.vertGridVisible && <ColorField label="Color cuadrícula vertical" value={s.vertGridColor} onChange={(v) => set({ vertGridColor: v })} />}
              <Row label="Cuadrícula horizontal"><Toggle checked={s.horzGridVisible} onChange={(v) => set({ horzGridVisible: v })} /></Row>
              {s.horzGridVisible && <ColorField label="Color cuadrícula horizontal" value={s.horzGridColor} onChange={(v) => set({ horzGridColor: v })} />}
              <ColorField label="Texto de los ejes" value={s.textColor} onChange={(v) => set({ textColor: v })} />
              <ColorField label="Bordes de los ejes" value={s.scaleBorderColor} onChange={(v) => set({ scaleBorderColor: v })} />
            </div>
          )}
          {tab === 'scale' && (
            <div>
              <Row label="Estilo de línea del cursor">
                <select className={selectCls} value={s.crosshairStyle} onChange={(e) => set({ crosshairStyle: e.target.value as LineStyleName })}>
                  <option value="dotted">Punteada</option>
                  <option value="solid">Continua</option>
                  <option value="dashed">Discontinua</option>
                </select>
              </Row>
              <ColorField label="Color del crosshair" value={s.crosshairColor} onChange={(v) => set({ crosshairColor: v })} />
              <Row label="Zona horaria">
                <select className={selectCls} value={s.timezone} onChange={(e) => set({ timezone: e.target.value as TimezoneId })}>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/Madrid">Europe/Madrid</option>
                  <option value="Asia/Tokyo">Asia/Tokyo</option>
                </select>
              </Row>
              <Row label="Cuenta regresiva de cierre de vela"><Toggle checked={s.showCountdown} onChange={(v) => set({ showCountdown: v })} /></Row>
            </div>
          )}
          {tab === 'themes' && (
            <div className="space-y-5">
              <section>
                <h3 className="mb-1 text-[13px] font-semibold">Apariencia</h3>
                <p className="mb-3 text-xs text-[var(--muted)]">El tema Atalaya en claro u oscuro. «Automática» sigue al modo de tu móvil u ordenador.</p>
                <div className="seg w-full max-w-sm">
                  {([
                    ['auto', 'Automática'],
                    ['light', 'Clara'],
                    ['dark', 'Oscura'],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      aria-pressed={mode === id}
                      className="seg-item flex-1"
                      onClick={() =>
                        set(
                          id === 'auto'
                            ? { ...(systemPrefersDark() ? ATALAYA_DARK : ATALAYA_LIGHT), autoAppearance: true }
                            : { ...(id === 'dark' ? ATALAYA_DARK : ATALAYA_LIGHT), autoAppearance: false },
                        )
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h3 className="mb-3 text-[13px] font-semibold">Otros temas</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(THEME_PRESETS).map(([id, t]) => {
                    const v = { ...s, ...t.values };
                    const bg = v.bgMode === 'gradient' ? `linear-gradient(${v.bgTopColor}, ${v.bgBottomColor})` : v.bgColor;
                    const on = !s.autoAppearance && s.bgColor === v.bgColor && s.upColor === v.upColor && s.textColor === v.textColor;
                    return (
                      <button
                        key={id}
                        onClick={() => set({ ...t.values, autoAppearance: false })}
                        className={`overflow-hidden rounded-xl border text-left transition-shadow hover:shadow-md ${on ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25' : 'border-[var(--border)]'}`}
                      >
                        <div className="relative h-16" style={{ background: bg }}>
                          <svg viewBox="0 0 100 40" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                            {[10, 22, 34, 46, 58, 70, 82].map((x, i) => {
                              const up = i % 3 !== 1;
                              const y = 12 + ((i * 7) % 14);
                              return (
                                <g key={x}>
                                  <line x1={x + 3} x2={x + 3} y1={y - 5} y2={y + 15} stroke={up ? v.upColor : v.downColor} strokeWidth="0.8" />
                                  <rect x={x} y={y} width="6" height="10" rx="0.8" fill={up ? v.upColor : v.downColor} />
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                        <div className="px-3 py-2 text-xs font-medium">{t.label}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
          {tab === 'data' && <DataProvidersTab s={s} set={set} />}
          {tab === 'backup' && <BackupTab />}
        </div>
      </div>
    </Modal>
  );
}

function DataProvidersTab({ s, set }: { s: ChartSettings; set: (p: Partial<ChartSettings>) => void }) {
  const [envKey, setEnvKey] = useState<boolean | null>(null);
  const [test, setTest] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/market?action=status')
      .then((r) => r.json())
      .then((d: { envKey: boolean }) => setEnvKey(d.envKey))
      .catch(() => setEnvKey(null));
  }, []);

  const runTest = async () => {
    setTest('Probando…');
    try {
      const res = await fetch('/api/market?action=price&symbol=XAUUSD&td=XAU%2FUSD&yf=GC%3DF&oa=XAU_USD&cc=GOLD&sq=XAU%2FUSD&ga=XAU', {
        headers: feedHeaders(s),
        cache: 'no-store',
      });
      const j = (await res.json()) as { provider?: string; price?: number; warning?: string; error?: string };
      if (j.error) setTest(`Error: ${friendlyError(j.error, j.error)}`);
      else setTest(`XAUUSD ${j.price} vía ${j.provider === 'twelvedata' ? 'Twelve Data' : j.provider === 'oanda' ? `OANDA (${s.oandaEnv === 'live' ? 'cuenta real' : 'cuenta demo'})` : j.provider === 'capital' ? `Capital.com (${s.capitalEnv === 'live' ? 'cuenta real' : 'cuenta demo'})` : j.provider === 'spot' ? 'spot en vivo (Swissquote)' : 'Yahoo Finance'}${j.warning ? ` (aviso: ${j.warning})` : ''}`);
    } catch (e) {
      setTest(`Error: ${friendlyError(e)}`);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <section className="space-y-1">
        <h3 className="font-semibold">Cripto · Binance</h3>
        <p className="text-[var(--muted)]">
          BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT, XRPUSDT: 1000 velas por REST y WebSocket público kline para la vela
          viva, sin API key. Si Binance no responde, se usa el generador sintético y se avisa en el gráfico.
        </p>
      </section>
      <section className="space-y-2 rounded-lg border border-[var(--accent)]/40 p-3">
        <h3 className="font-semibold">Oro, Forex e índices · Capital.com (gratis con cuenta demo) — recomendado en España</h3>
        <p className="text-[var(--muted)]">
          Precio y velas reales de bróker (oro, plata, divisas, NAS100), de M1 a semanal, sin el ajuste de futuros de Yahoo.
          Gratis: abre una cuenta en capital.com (con la demo basta), activa la verificación en dos pasos y en
          «Ajustes → Integraciones API» genera una clave con su propia contraseña. Pega aquí la clave, tu email de Capital.com
          y esa contraseña. Si Capital.com falla, Atalaya usa automáticamente las otras fuentes.
        </p>
        <label className="block">
          <span className="mb-1 block text-[var(--muted)]">Clave de API</span>
          <input
            type="password"
            value={s.capitalKey}
            onChange={(e) => set({ capitalKey: e.target.value.trim() })}
            placeholder="Pega aquí la clave"
            autoComplete="off"
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[var(--muted)]">Email de tu cuenta de Capital.com</span>
          <input
            type="email"
            value={s.capitalLogin}
            onChange={(e) => set({ capitalLogin: e.target.value.trim() })}
            placeholder="tu@email.com"
            autoComplete="off"
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[var(--muted)]">Contraseña de la clave de API (la que pusiste al crearla)</span>
          <input
            type="password"
            value={s.capitalPassword}
            onChange={(e) => set({ capitalPassword: e.target.value })}
            autoComplete="new-password"
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
          />
          <span className="mt-1 block text-[var(--muted)]">
            Se guardan solo en este dispositivo (no se suben a la nube ni a las copias) y viajan únicamente a tu servidor de Atalaya.
            Atalaya solo lee precios: no abre ni cierra operaciones.
          </span>
        </label>
        <Row label="Tipo de cuenta">
          <select className={selectCls} value={s.capitalEnv} onChange={(e) => set({ capitalEnv: e.target.value === 'live' ? 'live' : 'demo' })}>
            <option value="demo">Demo</option>
            <option value="live">Real</option>
          </select>
        </Row>
      </section>
      <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
        <h3 className="font-semibold">Oro, Forex e índices · OANDA (cuenta demo gratis, no disponible en España)</h3>
        <p className="text-[var(--muted)]">
          Precio y velas reales de bróker (XAU/USD spot, divisas, NAS100), de M1 a D1, sin el ajuste de futuros de Yahoo.
          Gratis: abre una cuenta demo en oanda.com y, en tu área de cliente, «Gestionar acceso a la API» → genera un token y pégalo aquí.
          Si OANDA falla, Atalaya usa automáticamente las otras fuentes.
        </p>
        <label className="block">
          <span className="mb-1 block text-[var(--muted)]">Token de API de OANDA</span>
          <input
            type="password"
            value={s.oandaToken}
            onChange={(e) => set({ oandaToken: e.target.value.trim() })}
            placeholder="Pega aquí tu token"
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
          />
          <span className="mt-1 block text-[var(--muted)]">
            Se guarda solo en este dispositivo (no se sube a la nube) y viaja únicamente a tu servidor de Atalaya en la cabecera <code>x-oanda-token</code>.
            Atalaya solo lee precios: no puede operar con tu cuenta.
          </span>
        </label>
        <Row label="Tipo de cuenta">
          <select className={selectCls} value={s.oandaEnv} onChange={(e) => set({ oandaEnv: e.target.value === 'live' ? 'live' : 'practice' })}>
            <option value="practice">Demo (práctica)</option>
            <option value="live">Real</option>
          </select>
        </Row>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Forex y metales · Twelve Data / Yahoo Finance</h3>
        <p className="text-[var(--muted)]">
          Las peticiones pasan por el endpoint <code className="text-[var(--text)]">/api/market</code> de Next.js (sin CORS).
          Con API key se usa Twelve Data. Sin ella: oro y plata con precio <b>spot real</b> del feed público de Swissquote
          (respaldo gold-api.com) e historial de los futuros GC=F/SI=F ajustado a la base spot; divisas e índices con
          Yahoo Finance (EURUSD=X, ^NDX…). En modo gratuito se animan ticks ligeros sobre el último precio real.
        </p>
        <label className="block">
          <span className="mb-1 block text-[var(--muted)]">Twelve Data API Key</span>
          <input
            type="password"
            value={s.twelveDataApiKey}
            onChange={(e) => set({ twelveDataApiKey: e.target.value })}
            placeholder={envKey ? 'Usando TWELVEDATA_API_KEY del servidor' : 'Pega aquí tu API Key'}
            className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
          />
          <span className="mt-1 block text-[var(--muted)]">
            Se guarda en localStorage y viaja sólo a tu servidor Next.js en el header <code>x-twelvedata-key</code>.
            {envKey === true && ' El servidor también tiene TWELVEDATA_API_KEY configurada (se usa si este campo está vacío).'}
          </span>
        </label>
        <Row label="Sondeo del precio en vivo">
          <select className={selectCls} value={s.marketPollMs} onChange={(e) => set({ marketPollMs: Number(e.target.value) })}>
            <option value={5000}>cada 5 s</option>
            <option value={10000}>cada 10 s</option>
            <option value={15000}>cada 15 s (recomendado plan gratuito)</option>
            <option value={30000}>cada 30 s</option>
            <option value={60000}>cada 60 s</option>
          </select>
        </Row>
        <Row label="Watchlist de Forex vía Yahoo (ahorra créditos de Twelve Data)">
          <Toggle checked={s.watchlistViaYahoo} onChange={(v) => set({ watchlistViaYahoo: v })} />
        </Row>
        <p className="text-[var(--muted)]">
          Plan gratuito de Twelve Data: ~8 créditos/minuto y ~800/día. Cada consulta de precio de un símbolo gasta 1
          crédito (el servidor cachea y comparte las respuestas). Si se agotan, el endpoint cae automáticamente a Yahoo.
        </p>
        <div className="flex items-center gap-2">
          <Button onClick={runTest}>Probar conexión (XAUUSD)</Button>
          {test && <span className="text-[var(--muted)]">{test}</span>}
        </div>
      </section>
    </div>
  );
}
